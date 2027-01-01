/** Fatia da store do mapa: o lugar, a cena, a base ou a megaestrutura inteiros na mão do mestre, cada gesto num passo só do desfazer. A conta mora em `regras/lugares/levar.ts`. */
import { isLayerLocked } from '../../lib/layers'
import { camadasPresas } from '../../regras/lugares/cadeado'
import { acharInteiro, type Inteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import { levado, type PassoDoLugar } from '../../regras/lugares/levar'
import type { MapData } from '../../types/map'
import { criarContaAdiantada } from './contaAdiantada'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

/** As da base e as da megaestrutura, além do Chão, que a store confere com o terreno. */
const CAMADAS_DELAS = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

/** `presa` = o cadeado de uma camada segurou, e o aviso já disse qual. `naoCabe` = passaria do maior mapa que existe. */
export type VoltaDoInteiro = 'foi' | 'presa' | 'sumiu' | 'naoCabe'

export interface AcoesDoInteiro {
  /** Faz já a conta de um `levarInteiro` igual a este, para ele só gravar (`contaAdiantada.ts`). */
  adiantarLevar: (ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean) => void
  /** Leva o lugar inteiro, com o que o mestre mexeu nele. `comAsSoltas` = a ficha, o pino e o que está no terreno fora das salas vão junto. */
  levarInteiro: (ref: RefDoInteiro, passo: PassoDoLugar, comAsSoltas: boolean) => VoltaDoInteiro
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
  const adiantado = criarContaAdiantada<MapData | null>()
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
      const feito = adiantado.usar(map, [ref, passo, comAsSoltas], () => levado(map, ref, passo, comAsSoltas))
      if (feito === null) return 'naoCabe'
      if (feito !== map) withHistory(() => feito, undefined, 'cadaUmNoSeu')
      return 'foi'
    },
  } satisfies Partial<MapStoreState>
}
