/**
 * O VISUAL NOVO, das duas telas que o ligam (22 e 23/12/2026). O BOTÃO "Ligar o visual novo": o mapa aberto (um passo do
 * Ctrl+Z) e, com aventura aberta, o calendário de fábrica, que não muda a cara da cena até a hora passar e fica fora do
 * Ctrl+Z, como toda a agenda. A CHAVE "Visual novo em todos os mapas": nunca liga o calendário. Mora fora da store do mapa
 * porque quem conhece as duas é a da aventura.
 */
import { comVisualNovo } from '../lib/mapaNovo'
import { ligarCalendarioNoVisual } from '../regras/calendario/horaDaSessao'
import { useAdventureStore } from './adventureStore'
import type { SceneSlot } from './aventura/estado'
import { useMapStore } from './mapStore'
import { useSessionStore } from './sessionStore'
import { useVisualNovoSempre } from './visualNovoSempreStore'

export function ligarVisualNovo(): void {
  useMapStore.getState().ligarVisualNovo()
  const { adventure, setAgenda } = useAdventureStore.getState()
  if (adventure === null) return
  const { agenda } = ligarCalendarioNoVisual(adventure)
  if (agenda !== undefined && agenda !== adventure.agenda) setAgenda(agenda)
}

function slotComVisual(slot: SceneSlot): SceneSlot {
  if (slot.status !== 'ok') return slot
  return { ...slot, map: comVisualNovo(slot.map), past: slot.past.map(comVisualNovo), future: slot.future.map(comVisualNovo) }
}

/**
 * A chave das Configurações. Ligar vale na hora para tudo o que está aberto, como se abrisse agora: sem passo no Ctrl+Z e
 * sem acender "não salvo". Desligar vale para o que abrir depois: a cena aberta tem as chaves dela na página Cena.
 */
export function definirVisualNovoSempre(ligado: boolean): void {
  useVisualNovoSempre.getState().definir(ligado)
  if (!ligado) return
  const { isDirty, markSaved } = useSessionStore.getState()
  // Os passos do Ctrl+Z também: desfazer a última edição não pode tirar o visual que a chave pôs.
  useMapStore.setState(({ map, past, future }) => ({ map: comVisualNovo(map), past: past.map(comVisualNovo), future: future.map(comVisualNovo) }))
  if (!isDirty) markSaved()
  useAdventureStore.setState(({ cache }) => ({ cache: Object.fromEntries(Object.entries(cache).map(([id, slot]) => [id, slotComVisual(slot)])) }))
}
