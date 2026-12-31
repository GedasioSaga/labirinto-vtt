import type { RefObject } from 'react'
import { showPinNowWithNotice } from '../components/ShowPinNowControls'
import type { HostBridge } from '../net/hostBridge'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { reunirNoPonto } from './reunirNoPonto'

/** O que as ações do grupo no pino leem do App: a ponte da sala aberta. */
export interface ContextoDoGrupoNoPino {
  hostBridgeRef: RefObject<HostBridge | null>
}

/** O GRUPO NO PINO: "Reunir o grupo aqui" e "Mostrar agora a…" do painel do pino. Saiu do App como estava. */
export function acoesDoGrupoNoPino({ hostBridgeRef }: ContextoDoGrupoNoPino) {
  /**
   * "Reunir o grupo aqui" confirmado no painel do pino `pinId`. Lê tudo de
   * novo na hora — jogadores da ponte, mundo e pino das stores —, porque a
   * lista pode ter ficado aberta enquanto alguém andava.
   */
  const handleGather = (pinId: string, playerIds: string[]) => {
    const bridge = hostBridgeRef.current
    const pin = useMapStore.getState().map.pins.find((p) => p.id === pinId)
    if (bridge === null || pin === undefined) return
    reunirNoPonto(bridge, pin, playerIds)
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
