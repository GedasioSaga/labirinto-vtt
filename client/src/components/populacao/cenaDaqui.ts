/** A CENA ABERTA para a aba População, na hora da sessão, e o que os eventos da cidade fazem nela agora (Cidade viva, parte 2, B8). */
import { type EventosNasCasas, eventosDaCena } from '../../regras/populacao/eventosNaCena'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida } from '../../stores/vidaStore'
import type { CenaDaqui } from './efeitoDosEventos'

export function useCenaDaqui(): CenaDaqui {
  const map = useMapStore((s) => s.map)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const periodo = useAdventureStore(periodoDaSessao)
  return { sceneId: cenaAbertaDaVida(), map, periodo, populacao }
}

/** `null` = nenhum evento mexe com as casas e as lojas daqui. */
export function useEventosDaqui(): EventosNasCasas | null {
  const { populacao, sceneId, map, periodo } = useCenaDaqui()
  return eventosDaCena(populacao, sceneId, map, periodo)
}
