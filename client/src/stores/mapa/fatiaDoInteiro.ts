/** Fatia da store do mapa: o lugar, a cena, a base ou a megaestrutura inteiros na mão do mestre, cada gesto num passo só do desfazer. A conta mora em `regras/lugares/levar.ts`. */
import { isLayerLocked } from '../../lib/layers'
import { camadasPresas } from '../../regras/lugares/cadeado'
import { acharInteiro, type Inteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import { copiado, type InteiroCopiado } from '../../regras/lugares/copiar'
import { levado, type PassoDoLugar } from '../../regras/lugares/levar'
import { comTranca, estaTrancado, semRegistro } from '../../regras/lugares/trancar'
import type { MapData } from '../../types/map'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** As da base e as da megaestrutura, além do Chão, que a store confere com o terreno. */
const CAMADAS_DELAS = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

/** `presa` = o cadeado de uma camada segurou, e o aviso já disse qual. `trancado` = o do lugar inteiro. `naoCabe` = passaria do maior mapa que existe. */
export type VoltaDoInteiro = 'foi' | 'presa' | 'trancado' | 'sumiu' | 'naoCabe'

export interface AcoesDoInteiro {
  /** Faz já a conta de um `levarInteiro` igual a este, para ele só gravar (`contaAdiantada.ts`). */
  adiantarLevar: (ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean) => void
  /** Leva o lugar inteiro, com o que o mestre mexeu nele. `comAsSoltas` = a ficha, o pino e o que está no terreno fora das salas vão junto. */
  levarInteiro: (ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean) => VoltaDoInteiro
  adiantarCopia: (ref: RefDoInteiro, passo: PassoDoLugar) => void
  /** Põe outro igual, com o que o mestre mexeu no primeiro. Devolve o novo. */
  copiarInteiro: (ref: RefDoInteiro, passo: PassoDoLugar) => RefDoInteiro | Exclude<VoltaDoInteiro, 'foi' | 'trancado'>
  trancarInteiro: (ref: RefDoInteiro, trancar: boolean) => VoltaDoInteiro
  /** O lugar sai da lista e as peças ficam: vira mapa comum. */
  soltarInteiro: (ref: RefDoInteiro) => VoltaDoInteiro
}

export function criarFatiaDoInteiro({ get, withHistory, terrenoBarrado, aguaBarrada, barradoPelaCamada, acabarAsLevas }: ContextoDaStore) {
  /** O lugar mexe em várias camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (inteiro: Inteiro): boolean => {
    if (terrenoBarrado()) return true
    const { map } = get()
    if (inteiro.qual !== 'lugar') return barradoPelaCamada(CAMADAS_DELAS.filter((c) => isLayerLocked(map.lockedLayers, c)))
    const { tipo } = inteiro.registro
    return (tipo === 'baseDeTransmissao' && aguaBarrada()) || barradoPelaCamada(camadasPresas(map, tipo))
  }
  const novoId = (): string => crypto.randomUUID()
  const adiantado = criarContaAdiantada<MapData | null>()
  const copiaAdiantada = criarContaAdiantada<InteiroCopiado | null>()
  return {
    adiantarLevar: (ref, passo, comAsSoltas) => {
      acabarAsLevas()
      adiantado.adiantar(get().map, [ref, passo, comAsSoltas], () => levado(get().map, ref, passo, comAsSoltas))
    },
    levarInteiro: (ref, passo, comAsSoltas) => {
      acabarAsLevas()
      const { map } = get()
      const inteiro = acharInteiro(map, ref)
      if (inteiro === null) return 'sumiu'
      if (barrado(inteiro)) return 'presa'
      if (estaTrancado(map, inteiro)) return 'trancado'
      const feito = adiantado.usar(map, [ref, passo, comAsSoltas], () => levado(map, ref, passo, comAsSoltas))
      if (feito === null) return 'naoCabe'
      if (feito !== map) withHistory(() => feito, undefined, 'cadaUmNoSeu')
      return 'foi'
    },
    adiantarCopia: (ref, passo) => {
      acabarAsLevas()
      copiaAdiantada.adiantar(get().map, [ref, passo], () => copiado(get().map, ref, passo, novoId))
    },
    copiarInteiro: (ref, passo) => {
      acabarAsLevas()
      const { map } = get()
      const inteiro = acharInteiro(map, ref)
      if (inteiro === null) return 'sumiu'
      if (barrado(inteiro)) return 'presa'
      const feito = copiaAdiantada.usar(map, [ref, passo], () => copiado(map, ref, passo, novoId))
      if (feito === null) return 'naoCabe'
      withHistory(() => feito.map, undefined, 'cadaUmNoSeu')
      return feito.ref
    },
    trancarInteiro: (ref, trancar) => {
      acabarAsLevas()
      const inteiro = acharInteiro(get().map, ref)
      if (inteiro === null) return 'sumiu'
      if (barrado(inteiro)) return 'presa'
      withHistory((map) => comTranca(map, inteiro, trancar))
      return 'foi'
    },
    soltarInteiro: (ref) => {
      acabarAsLevas()
      const inteiro = acharInteiro(get().map, ref)
      if (inteiro === null) return 'sumiu'
      withHistory((map) => semRegistro(map, inteiro))
      return 'foi'
    },
  } satisfies Partial<MapStoreState>
}
