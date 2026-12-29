import type { RefObject } from 'react'
import { showPinNowWithNotice } from '../components/ShowPinNowControls'
import { applyGatherPlan, ondeSeReune, planGather } from '../lib/gatherParty'
import { partyMembers } from '../lib/party'
import type { HostBridge } from '../net/hostBridge'
import { hostWorldOf, useAdventureStore } from '../stores/adventureStore'
import { avisarCorpoNaParede } from '../stores/avisoDoCorpoNaParede'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'

/** O que as ações do grupo no pino leem do App: a ponte da sala aberta. */
export interface ContextoDoGrupoNoPino {
  hostBridgeRef: RefObject<HostBridge | null>
}

/** O GRUPO NO PINO: "Reunir o grupo aqui" e "Mostrar agora a…" do painel do pino. Saiu do App como estava. */
export function acoesDoGrupoNoPino({ hostBridgeRef }: ContextoDoGrupoNoPino) {
  /**
   * "Reunir o grupo aqui" confirmado no painel do pino `pinId`. Lê tudo de
   * novo na hora — jogadores da ponte, mundo e pino das stores —, porque a
   * lista pode ter ficado aberta enquanto alguém andava. Quem vem de outra
   * cena atravessa pelo caminho do "Mandar para…" (aviso "O mestre reuniu o
   * grupo", sem nome de cena); quem já está aqui só anda. Quem não coube ou
   * não pôde vir, o mestre fica sabendo.
   */
  const handleGather = (pinId: string, playerIds: string[]) => {
    const bridge = hostBridgeRef.current
    const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
    if (bridge === null || pin === undefined) return
    const world = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
    const wanted = new Set(playerIds)
    const members = partyMembers(bridge.players(), world).filter((member) => wanted.has(member.playerId))
    const plan = planGather(members, world, pin, (token, viaja) => bridge.chaoDaDona(token.id, world.open.map, ondeSeReune(pin, token, viaja)))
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

  /**
   * "Mostrar agora a…" no painel do pino `pinId`: o cartão abre sozinho na
   * tela do jogador. O mestre lê no aviso que saiu — ou que não deu, porque a
   * lista pode ter ficado aberta enquanto ele saía da cena ou caía.
   */
  const handleShowPinNow = (pinId: string, playerId: string) => {
    const bridge = hostBridgeRef.current
    if (bridge === null) return
    showPinNowWithNotice(bridge, pinId, playerId, (kind, text) => useToastStore.getState().push(kind, text))
  }
  return { handleGather, handleShowPinNow }
}
