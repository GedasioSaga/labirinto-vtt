import type { ComponentProps, RefObject } from 'react'
import type { RevealToControlsProps } from '../components/PlayerSecretControls'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { partyMembers } from '../lib/party'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import type { hostWorldOf } from '../stores/adventureStore'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { ConcealZone, Drawing, Pin, Region, Stair } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props do "Oculto para jogadores", da zona escondida e do pincel de revelar no painel de propriedades. */
export type PropsDoSegredoNoPainel = Pick<PropsDoPainel, 'playerSecret' | 'concealZone' | 'concealBrush'>

/** O que as props do segredo leem do App. */
export interface ContextoDoSegredoNoPainel extends Pick<MapStoreState, 'revealBrushMode' | 'revealBrushWidth'> {
  selectedRegion: Region | null
  selectedStair: Stair | null
  selectedDrawing: Drawing | null
  selectedPin: Pin | null
  selectedConcealZone: ConcealZone | null
  room: RoomInfo | null
  roomPlayers: PlayerInfo[]
  roomPanelWorld: () => ReturnType<typeof hostWorldOf>
  pinAudiences: Record<string, string[]>
  hostBridgeRef: RefObject<HostBridge | null>
  secretRevealFor: (itemId: string) => RevealToControlsProps | null
}

/** Os controles do segredo: cada mudança passa pelo histórico (Ctrl+Z), como antes de sair do App; "Quem vê" vai pela sessão do host. */
export function propsDoSegredoNoPainel(ctx: ContextoDoSegredoNoPainel): PropsDoSegredoNoPainel {
  const { selectedRegion, selectedStair, selectedDrawing, selectedPin, selectedConcealZone, room, roomPlayers, roomPanelWorld } = ctx
  const { pinAudiences, hostBridgeRef, secretRevealFor, revealBrushMode, revealBrushWidth } = ctx
  const acoes = useMapStore.getState()
  // A5 — "Oculto para jogadores" do item selecionado que não é Token/Objeto.
  const secretTarget: { kind: 'region' | 'stair' | 'drawing' | 'pin'; id: string; secret: boolean } | null = selectedRegion
    ? { kind: 'region', id: selectedRegion.id, secret: !!selectedRegion.secret }
    : selectedStair
      ? { kind: 'stair', id: selectedStair.id, secret: !!selectedStair.secret }
      : selectedDrawing
        ? { kind: 'drawing', id: selectedDrawing.id, secret: !!selectedDrawing.secret }
        // Pino também precisa do toggle: sem ele, "esconder este ponto do
        // jogador" existiria no recorte (lib/fogFilter.ts) e não teria botão.
        : selectedPin
          ? { kind: 'pin', id: selectedPin.id, secret: !!selectedPin.secret }
          : null
  return {
    playerSecret:
      secretTarget && {
        secret: secretTarget.secret,
        onSecretChange: (secret) => useMapStore.getState().setItemSecret(secretTarget.kind, secretTarget.id, secret),
        // "Quem vê" só no pino e só com a sala aberta: a lista vive na sessão do host.
        audience:
          secretTarget.kind === 'pin' && room !== null
            ? {
                players: partyMembers(roomPlayers, roomPanelWorld()).map((member) => ({
                  playerId: member.playerId,
                  name: member.name,
                  color: member.token?.color ?? null,
                })),
                chosen: pinAudiences[secretTarget.id] ?? null,
                onChange: (chosen) => hostBridgeRef.current?.setPinAudience(secretTarget.id, chosen),
              }
            : null,
        // "Revelar para…" só na escada: é o outro item que o recorte sabe revelar a um só.
        reveal: secretTarget.kind === 'stair' ? secretRevealFor(secretTarget.id) : null,
      },
    concealZone:
      selectedConcealZone && {
        id: selectedConcealZone.id,
        name: selectedConcealZone.name,
        onNameChange: (name) => useMapStore.getState().updateConcealZone(selectedConcealZone.id, { name }),
        revealed: selectedConcealZone.revealed,
        onRevealedChange: (revealed) => useMapStore.getState().updateConcealZone(selectedConcealZone.id, { revealed }),
        onDelete: () => useMapStore.getState().removeConcealZone(selectedConcealZone.id),
        reveal: secretRevealFor(selectedConcealZone.id),
        porEstado: selectedConcealZone.porEstado,
      },
    concealBrush: {
      mode: revealBrushMode,
      onModeChange: acoes.setRevealBrushMode,
      width: revealBrushWidth,
      onWidthChange: acoes.setRevealBrushWidth,
    },
  }
}
