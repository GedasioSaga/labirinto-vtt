/**
 * O BOTÃO "LIGAR O VISUAL NOVO" (22/12/2026): o mapa aberto (um passo do Ctrl+Z) e, com aventura aberta, o calendário de
 * fábrica, que não muda a cara da cena até a hora passar e fica fora do Ctrl+Z, como toda a agenda. Mora fora da store do mapa
 * porque quem conhece as duas é a da aventura.
 */
import { ligarCalendarioNoVisual } from '../regras/calendario/horaDaSessao'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'

export function ligarVisualNovo(): void {
  useMapStore.getState().ligarVisualNovo()
  const { adventure, setAgenda } = useAdventureStore.getState()
  if (adventure === null) return
  const { agenda } = ligarCalendarioNoVisual(adventure)
  if (agenda !== undefined && agenda !== adventure.agenda) setAgenda(agenda)
}
