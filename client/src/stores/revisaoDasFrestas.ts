import { create } from 'zustand'
import { procurarFrestas, type Fresta, type FrestasDoMapa } from '../lib/frestasDoMapa'
import type { MapData } from '../types/map'
import { useAdventureStore } from './adventureStore'
import { useFollowStore } from './followStore'
import { useMapStore } from './mapStore'

/**
 * A REVISÃO DAS FRESTAS (28/12/2026): o que o botão "Fechar as frestas deste mapa" achou, a fresta em que o mestre está e as
 * que ele pulou. É do editor e de sessão: não vai ao arquivo do mapa nem ao jogador. A tela é `components/livro/FrestasDoMapa.tsx`;
 * as marcas, `pixi/frestasNoEditor.ts`.
 */
interface RevisaoDasFrestas {
  /** `null` = a revisão está fechada. */
  achado: FrestasDoMapa | null
  /** As paredes de que `achado` e `fechadas` falam: mudou a lista, o que está na tela é de antes. */
  paredes: MapData['walls'] | null
  /** A fresta em que o mestre está, na ordem da lista. */
  atual: number
  puladas: ReadonlySet<string>
  /** Quantas o último clique fechou, para dizer; `null` = nada a dizer. */
  fechadas: number | null
  /** Procura no mapa de agora. Com a revisão aberta, guarda as puladas e o lugar na lista. */
  procurar: () => void
  /** Leva a câmera até a fresta (e o editor ao andar dela), sem trocar a ferramenta. A lista dá a volta. */
  irPara: (indice: number) => void
  pular: (id: string, pulada: boolean) => void
  /** Marca (`true`) ou pula todas de uma vez. */
  todas: (marcadas: boolean) => void
  /** Fecha as marcadas, num Ctrl+Z só. */
  fechar: () => void
  sair: () => void
}

const FECHADA = { achado: null, paredes: null, atual: 0, puladas: new Set<string>(), fechadas: null }

/** As frestas que o mestre pulou. */
function asPuladas(achado: FrestasDoMapa, puladas: ReadonlySet<string>): Fresta[] {
  return achado.frestas.filter((f) => puladas.has(f.id))
}

export const useRevisaoDasFrestas = create<RevisaoDasFrestas>()((set, get) => ({
  ...FECHADA,

  procurar: () => {
    const { map } = useMapStore.getState()
    const achado = procurarFrestas(map)
    const { puladas, atual } = get()
    set({ achado, paredes: map.walls, fechadas: null, puladas: new Set(asPuladas(achado, puladas).map((f) => f.id)), atual: Math.min(atual, Math.max(0, achado.frestas.length - 1)) })
  },

  irPara: (indice) => {
    const frestas = get().achado?.frestas ?? []
    if (frestas.length === 0) return
    const atual = (indice + frestas.length) % frestas.length
    const fresta = frestas[atual]
    if (fresta === undefined) return
    set({ atual })
    // Ir a uma fresta é o mestre escolhendo a vista: o jogador seguido não o puxa de volta.
    useFollowStore.getState().stop()
    useMapStore.getState().setPisoAtivo(fresta.piso)
    useAdventureStore.getState().goToPoint(null, fresta.onde)
  },

  pular: (id, pulada) => {
    const puladas = new Set(get().puladas)
    if (pulada) puladas.add(id)
    else puladas.delete(id)
    set({ puladas })
  },

  todas: (marcadas) => set({ puladas: new Set(marcadas ? [] : (get().achado?.frestas ?? []).map((f) => f.id)) }),

  fechar: () => {
    const { achado, puladas } = get()
    if (achado === null) return
    const fechadas = useMapStore.getState().fecharFrestas(asPuladas(achado, puladas))
    if (fechadas > 0) set({ ...FECHADA, fechadas, paredes: useMapStore.getState().map.walls })
  },

  sair: () => set(FECHADA),
}))
