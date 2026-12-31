/** A CENA ABERTA para a aba População, na hora dela, e o que os eventos da cidade fazem nela agora (Cidade viva, parte 2, B8). */
import { horaDaCena } from '../../lib/periodo'
import { cidadeQueAindaConta, type EventosNasCasas, eventosDaCena } from '../../regras/populacao/eventosNaCena'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, MAPA_SOLTO } from '../../stores/vidaStore'
import type { Cidade } from '../../types/populacao'
import type { CenaDaqui } from './efeitoDosEventos'

export function useCenaDaqui(): CenaDaqui {
  const map = useMapStore((s) => s.map)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const periodo = horaDaCena(map, useAdventureStore(periodoDaSessao))
  return { sceneId: cenaAbertaDaVida(), map, periodo, populacao }
}

/** `null` = nenhum evento mexe com as casas e as lojas daqui. */
export function useEventosDaqui(): EventosNasCasas | null {
  const { populacao, sceneId, map, periodo } = useCenaDaqui()
  return eventosDaCena(populacao, sceneId, map, periodo)
}

/** A outra cidade em que os moradores da cena aberta ainda são contados; `null` = nenhuma. Só redesenha quem a usa quando a resposta muda. */
export function useCidadeQueAindaConta(cidade: Cidade): Cidade | null {
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  return useMapStore(({ map }) => {
    const sceneId = cenaAbertaDaVida()
    // O mapa solto não é cena de cidade nenhuma: não há o que trazer.
    return sceneId === MAPA_SOLTO ? null : cidadeQueAindaConta(populacao, sceneId, map, cidade)
  })
}
