/** Fatia da store do mapa: as megaestruturas, cada uma inteira num passo só do desfazer. A conta mora em `regras/megaestruturas/`. */
import { isLayerLocked } from '../../lib/layers'
import { TETO_DO_NOME_DA_MEGA } from '../../lib/doMapFile/megaestruturasDoArquivo'
import { cidadeNoMapa, comASaidaNaRua, type CidadeNoMapa } from '../../regras/megaestruturas/cidadeNoMapa'
import { megaMexida } from '../../regras/megaestruturas/marca'
import { comAMega, comAMegaRefeita, comONome, comOMovimento } from '../../regras/megaestruturas/montar'
import type { PlantaDaMega } from '../../regras/megaestruturas/obra'
import { semAMega } from '../../regras/megaestruturas/tirar'
import type { EscolhasDaMega, MegaNoMapa, MudancaNaMega } from '../../types/mapa/megaestruturas'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

const CAMADAS_DA_MEGA = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export interface MegaFeita {
  readonly mega: MegaNoMapa
  readonly avisos: readonly string[]
}
/** `presa` = o cadeado de uma camada segurou. */
export type RecusaDaMega = 'semEspaco' | 'presa' | 'sumiu'

export interface AcoesDasMegas {
  /** Põe a megaestrutura no terreno livre mais perto de `alvo` (px de mundo), no andar em edição. Com `emPedacos`, em levas (`proximaLevaDaMega`). */
  porMega: (escolhas: EscolhasDaMega, planta: PlantaDaMega, alvo: { readonly x: number; readonly y: number }, nome: string, emPedacos?: boolean) => MegaFeita | RecusaDaMega
  /** Põe a cidade que anda: só o veículo. O convés é a cena de dentro dele (`criarMapaDeDentro`). */
  porCidadeQueAnda: (escolhas: EscolhasDaMega, alvo: { readonly x: number; readonly y: number }, nome: string) => Omit<CidadeNoMapa, 'map'> | RecusaDaMega
  refazerMega: (id: string, escolhas: EscolhasDaMega, planta: PlantaDaMega, nome?: string, emPedacos?: boolean) => MegaFeita | RecusaDaMega
  /** Põe mais uma leva, no mesmo passo do desfazer. `false` = ela está inteira. */
  proximaLevaDaMega: () => boolean
  acabarAMega: () => void
  /** O mestre mudou ou apagou algo do que ela pôs? Refazer apagaria essas mudanças. */
  megaMexida: (id: string) => boolean
  tirarMega: (id: string) => boolean
  renomearMega: (id: string, nome: string) => void
  /** O que se mexe nela, de uma vez. `juntar` = o arrasto da régua é um passo só. */
  mexerMega: (id: string, muda: MudancaNaMega, juntar?: string) => void
}

export function criarFatiaDasMegas({ get, withHistory, terrenoBarrado, barradoPelaCamada, proximaLeva, acabarAsLevas }: ContextoDaStore) {
  /** Ela mexe em quatro camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (): boolean => terrenoBarrado() || barradoPelaCamada(CAMADAS_DA_MEGA.filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): MegaNoMapa | undefined => get().map.megaestruturas?.find((m) => m.id === id)
  return {
    porMega: (escolhas, planta, alvo, nome, emPedacos) => {
      if (barrado()) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = comAMega(map, pisoAtivo, escolhas, planta, alvo, novoId, nome.slice(0, TETO_DO_NOME_DA_MEGA))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { mega: posta.mega, avisos: posta.avisos }
    },
    porCidadeQueAnda: (escolhas, alvo, nome) => {
      if (barradoPelaCamada(isLayerLocked(get().map.lockedLayers, 'tokens') ? ['tokens'] : [])) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = cidadeNoMapa(map, pisoAtivo, escolhas, alvo, nome.slice(0, TETO_DO_NOME_DA_MEGA), novoId)
      if (posta === null) return 'semEspaco'
      const { map: feito, ...volta } = posta
      withHistory(() => feito, undefined, pisoAtivo)
      return volta
    },
    refazerMega: (id, escolhas, planta, nome, emPedacos) => {
      acabarAsLevas()
      const mega = achar(id)
      if (mega === undefined) return 'sumiu'
      if (barrado()) return 'presa'
      const posta = comAMegaRefeita(get().map, mega, escolhas, planta, novoId, nome?.slice(0, TETO_DO_NOME_DA_MEGA))
      if (posta === null) return 'semEspaco'
      const feito = comASaidaNaRua(posta.map, mega, posta.mega)
      withHistory(() => feito, undefined, 'cadaUmNoSeu', emPedacos)
      return { mega: posta.mega, avisos: posta.avisos }
    },
    proximaLevaDaMega: proximaLeva,
    acabarAMega: acabarAsLevas,
    megaMexida: (id) => {
      const mega = achar(id)
      return mega !== undefined && megaMexida(get().map, mega)
    },
    tirarMega: (id) => {
      const mega = achar(id)
      if (mega === undefined || barrado()) return false
      withHistory((map) => semAMega(map, mega))
      return true
    },
    renomearMega: (id, nome) => {
      const mega = achar(id)
      if (mega === undefined || mega.nome === nome || barrado()) return
      withHistory((map) => comONome(map, id, nome.slice(0, TETO_DO_NOME_DA_MEGA)), `mega-nome-${id}`)
    },
    mexerMega: (id, muda, juntar) => {
      if (achar(id) === undefined || barrado()) return
      withHistory((map) => comOMovimento(map, id, muda), juntar)
    },
  } satisfies Partial<MapStoreState>
}
