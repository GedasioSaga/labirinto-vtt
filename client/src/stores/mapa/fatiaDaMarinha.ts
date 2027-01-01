/** Fatia da store do mapa: as bases da Marinha, cada uma inteira num passo só do desfazer. A conta mora em `regras/marinha/`. */
import { isLayerLocked } from '../../lib/layers'
import { TETO_DO_NOME_DA_BASE } from '../../lib/doMapFile/marinhaDoArquivo'
import { baseMexida } from '../../regras/marinha/marca'
import { comABase, comABaseRefeita, comONome } from '../../regras/marinha/montar'
import type { PlantaDaBase } from '../../regras/marinha/obra'
import type { OndeCai } from '../../regras/lugares/terrenoLivre'
import { semABase } from '../../regras/marinha/tirar'
import type { BaseNoMapa, EscolhasDaBase } from '../../types/mapa/marinha'
import type { ContextoDaStore } from './contexto'
import type { MapStoreState } from './estado'
import { seguraOTrancado } from './lugarTrancado'

const CAMADAS_DA_BASE = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export interface BaseFeita {
  readonly base: BaseNoMapa
  readonly avisos: readonly string[]
}
/** `presa` = o cadeado de uma camada, ou o dela inteira, segurou. */
export type RecusaDaBase = 'semEspaco' | 'presa' | 'sumiu'

export interface AcoesDaMarinha {
  /** Põe a base no terreno livre mais perto do ponto, ou no canto apontado, no andar em edição. */
  porBase: (escolhas: EscolhasDaBase, planta: PlantaDaBase, onde: OndeCai, nome: string, emPedacos?: boolean) => BaseFeita | RecusaDaBase
  refazerBase: (id: string, escolhas: EscolhasDaBase, planta: PlantaDaBase, nome?: string, emPedacos?: boolean) => BaseFeita | RecusaDaBase
  /** O mestre mudou ou apagou algo do que esta base pôs? Refazer apagaria essas mudanças. */
  baseMexida: (id: string) => boolean
  tirarBase: (id: string) => boolean
  renomearBase: (id: string, nome: string) => void
}

export function criarFatiaDaMarinha({ get, withHistory, terrenoBarrado, barradoPelaCamada, acabarAsLevas }: ContextoDaStore) {
  /** A base mexe em quatro camadas: o cadeado de qualquer uma segura o gesto inteiro. */
  const barrado = (): boolean => terrenoBarrado() || barradoPelaCamada(CAMADAS_DA_BASE.filter((c) => isLayerLocked(get().map.lockedLayers, c)))
  const novoId = (): string => crypto.randomUUID()
  const achar = (id: string): BaseNoMapa | undefined => get().map.basesDaMarinha?.find((b) => b.id === id)
  return {
    porBase: (escolhas, planta, onde, nome, emPedacos) => {
      if (barrado()) return 'presa'
      acabarAsLevas()
      const { map, pisoAtivo } = get()
      const posta = comABase(map, pisoAtivo, escolhas, planta, onde, novoId, nome.slice(0, TETO_DO_NOME_DA_BASE))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { base: posta.base, avisos: posta.avisos }
    },
    refazerBase: (id, escolhas, planta, nome, emPedacos) => {
      acabarAsLevas()
      const base = achar(id)
      if (base === undefined) return 'sumiu'
      if (barrado() || seguraOTrancado(get().map, { qual: 'base', id })) return 'presa'
      const posta = comABaseRefeita(get().map, base, escolhas, planta, novoId, nome?.slice(0, TETO_DO_NOME_DA_BASE))
      if (posta === null) return 'semEspaco'
      withHistory(() => posta.map, undefined, 'cadaUmNoSeu', emPedacos)
      return { base: posta.base, avisos: posta.avisos }
    },
    baseMexida: (id) => {
      const base = achar(id)
      return base !== undefined && baseMexida(get().map, base)
    },
    tirarBase: (id) => {
      const base = achar(id)
      if (base === undefined || barrado() || seguraOTrancado(get().map, { qual: 'base', id })) return false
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
