import { applyGatherPlan, ondeSeReune, planGather } from '../lib/gatherParty'
import { partyMembers } from '../lib/party'
import type { Point } from '../lib/tokenSize'
import type { HostBridge } from '../net/hostBridge'
import { hostWorldOf, useAdventureStore } from '../stores/adventureStore'
import { avisarCorpoNaParede } from '../stores/avisoDoCorpoNaParede'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'

/**
 * Junta os jogadores num ponto da cena aberta. Quem vem de outra cena atravessa pelo caminho do "Mandar para…" (aviso "O mestre
 * reuniu o grupo", sem nome de cena); quem já está aqui só anda. Quem não coube ou não pôde vir, o mestre fica sabendo.
 */
export function reunirNoPonto(bridge: HostBridge, ponto: Point, playerIds: readonly string[]): void {
  const world = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
  const wanted = new Set(playerIds)
  const members = partyMembers(bridge.players(), world).filter((member) => wanted.has(member.playerId))
  const plan = planGather(members, world, ponto, (token, viaja) => bridge.chaoDaDona(token.id, world.open.map, ondeSeReune(ponto, token, viaja)))
  const failed = applyGatherPlan(plan, {
    sceneId: world.open.sceneId,
    bringFromOtherScene: (playerId, sceneId, at) => bridge.sendPlayer(playerId, sceneId, null, at),
    placeInScene: (positions) => {
      useMapStore.getState().setTokenPositions(positions)
      avisarCorpoNaParede(world.open.sceneId, positions.map((p) => p.id))
    },
  })
  if (plan.leftOut.length > 0) useToastStore.getState().push('error', `Sem casa livre perto do pino para: ${plan.leftOut.join(', ')}. As fichas ficaram onde estavam.`)
  if (failed.length > 0) useToastStore.getState().push('error', `Não deu para trazer: ${failed.join(', ')}. A cena ou a ficha mudou; tente de novo.`)
}
