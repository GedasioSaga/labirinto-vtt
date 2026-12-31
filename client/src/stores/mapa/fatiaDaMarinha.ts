/** Fatia da store do mapa: as bases da Marinha, cada uma inteira num passo só do desfazer. A conta mora em `regras/marinha/`. */
import { isLayerLocked } from '../../lib/layers'
import { TETO_DO_NOME_DA_BASE } from '../../lib/doMapFile/marinhaDoArquivo'
import { baseMexida } from '../../regras/marinha/marca'
import { comABase, comABaseRefeita, comONome } from '../../regras/marinha/montar'
import type { PlantaDaBase } from '../../regras/marinha/obra'
import { semABase } from '../../regras/marinha/tirar'
import type { BaseNoMapa, EscolhasDaBase } from '../../types/mapa/marinha'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'

const CAMADAS_DA_BASE = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export interface BaseFeita {
  readonly base: BaseNoMapa
  readonly avisos: readonly string[]
}
/** `presa` = o cadeado de uma camada segurou. */
export type RecusaDaBase = 'semEspaco' | 'presa' | 'sumiu'

export interface AcoesDaMarinha {
  /** Põe a base no terreno livre mais perto de `alvo` (px de mundo), no andar em edição. */
  porBase: (escolhas: EscolhasDaBase, planta: PlantaDaBase, alvo: { readonly x: number; readonly y: number }, nome: string, emPedacos?: boolean) => BaseFeita | RecusaDaBase
  refazerBase: (id: string, escolhas: EscolhasDaBase, planta: PlantaDaBase, nome?: string, emPedacos?: boolean) => BaseFeita | RecusaDaBase
  /** Com `emPedacos`, só o terreno entrou: cada chamada põe mais uma leva, no mesmo passo do desfazer. `false` = a base está inteira. */
  proximaLevaDaBase: () => boolean
  /** Põe de uma vez o que falta da base que entra em levas. */
  acabarABase: () => void
  /** O mestre mudou ou apagou algo do que esta base pôs? Refazer apagaria essas mudanças. */
  baseMexida: (id: string) => boolean
  tirarBase: (id: string) => boolean
  renomearBase: (id: string, nome: string) => void
}

export function criarFatiaDaMarinha({ get, withHistory, terrenoBarrado, barradoPelaCamada, proximaLeva, acabarAsLevas }: ContextoDaStore) {
  /** A base mexe em quatro camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (): boolean => terrenoBarrado() || barradoPelaCamada(CAMADAS_DA_BASE.filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): BaseNoMapa | undefined => get().map.basesDaMarinha?.find((b) => b.id === id)
  return {
    porBase: (escolhas, planta, alvo, nome, emPedacos) => {
      if (barrado()) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = comABase(map, pisoAtivo, escolhas, planta, alvo, novoId, nome.slice(0, TETO_DO_NOME_DA_BASE))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { base: posta.base, avisos: posta.avisos }
    },
    refazerBase: (id, escolhas, planta, nome, emPedacos) => {
      acabarAsLevas()
      const base = achar(id)
      if (base === undefined) return 'sumiu'
      if (barrado()) return 'presa'
      const posta = comABaseRefeita(get().map, base, escolhas, planta, novoId, nome?.slice(0, TETO_DO_NOME_DA_BASE))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { base: posta.base, avisos: posta.avisos }
    },
    proximaLevaDaBase: proximaLeva,
    acabarABase: acabarAsLevas,
    baseMexida: (id) => {
      const base = achar(id)
      return base !== undefined && baseMexida(get().map, base)
    },
    tirarBase: (id) => {
      const base = achar(id)
      if (base === undefined || barrado()) return false
      withHistory((map) => semABase(map, base))
      return true
    },
    renomearBase: (id, nome) => {
      const base = achar(id)
      if (base === undefined || base.nome === nome || barrado()) return
      withHistory((map) => comONome(map, id, nome.slice(0, TETO_DO_NOME_DA_BASE)), `base-nome-${id}`)
    },
  } satisfies Partial<MapStoreState>
}
