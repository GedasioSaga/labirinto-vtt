import { create } from 'zustand'
import { lerMapasComPuzzle } from '../lib/mapasComPuzzle'
import type { OrdemDosPuzzles } from '../puzzles/acervo/agrupar'
import type { MapaDosPuzzles } from '../puzzles/acervo/ondeEsta'
import { sceneMaps } from './aventura/seletores'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'

/**
 * A ABA PUZZLES DO ACERVO: o que o mestre deixou nela (busca, ordem, o puzzle aberto, os grupos abertos) e o que ela leu
 * dos outros mapas. Fora do componente porque a aba só existe montada enquanto está à vista: trocar de aba e voltar
 * devolve tudo como estava. Nada daqui vai para o jogador.
 */
interface AcervoDePuzzlesState {
  busca: string
  ordem: OrdemDosPuzzles
  /** O id do cartão aberto; `null` = a lista. */
  aberto: string | null
  /** O cartão da figura de onde se abriu um jogo de peças: é para ele que se volta. `null` = volta à lista. */
  dentroDe: string | null
  /** As partes recolhíveis que o mestre abriu. */
  abertas: ReadonlySet<string>
  /** Cresce a cada "ver na aba Puzzles": a página do Acervo troca de aba. */
  pedidos: number
  outrosMapas: readonly MapaDosPuzzles[]
  lendoMapas: boolean
  buscar: (busca: string) => void
  ordenar: (ordem: OrdemDosPuzzles) => void
  abrir: (cartao: string | null, dentroDe?: string) => void
  alternar: (parte: string) => void
  irParaPuzzles: (busca: string) => void
  lerOutrosMapas: () => Promise<void>
}

const CHAVE_DA_ORDEM = 'labirinto.acervoDePuzzles.ordem'

/** Conveniência deste computador: sem armazenamento, a ordem vale só nesta visita. */
function ordemGuardada(): OrdemDosPuzzles {
  try {
    const guardada = window.localStorage.getItem(CHAVE_DA_ORDEM)
    return guardada === 'nome' || guardada === 'recente' ? guardada : 'aqui'
  } catch {
    return 'aqui'
  }
}

function guardarOrdem(ordem: OrdemDosPuzzles): void {
  try {
    window.localStorage.setItem(CHAVE_DA_ORDEM, ordem)
  } catch {
    // Sem armazenamento: vale só nesta visita.
  }
}

export const useAcervoDePuzzlesStore = create<AcervoDePuzzlesState>()((set, get) => ({
  busca: '',
  ordem: ordemGuardada(),
  aberto: null,
  dentroDe: null,
  abertas: new Set(),
  pedidos: 0,
  outrosMapas: [],
  lendoMapas: false,

  buscar: (busca) => set({ busca }),
  ordenar: (ordem) => {
    guardarOrdem(ordem)
    set({ ordem })
  },
  abrir: (aberto, dentroDe) => set({ aberto, dentroDe: dentroDe ?? null }),
  alternar: (parte) =>
    set(({ abertas }) => {
      const proximas = new Set(abertas)
      if (!proximas.delete(parte)) proximas.add(parte)
      return { abertas: proximas }
    }),
  irParaPuzzles: (busca) => set(({ pedidos }) => ({ pedidos: pedidos + 1, busca, aberto: null, dentroDe: null })),
  lerOutrosMapas: async () => {
    if (get().lendoMapas) return
    set({ lendoMapas: true })
    try {
      const aventura = useAdventureStore.getState()
      const abertos = new Set([...sceneMaps(aventura, useMapStore.getState().map).values()].map(({ id }) => id))
      set({ outrosMapas: await lerMapasComPuzzle(aventura.dir, abertos) })
    } finally {
      set({ lendoMapas: false })
    }
  },
}))
