import type { ComponentProps } from 'react'
import { EstadoDoPino } from '../components/DependeDoEstadoControls'
import { PinCabineControls } from '../components/PinCabineControls'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { UNNAMED_SCENE } from '../lib/adventure'
import { ocupantesDasCabines } from '../lib/cabine'
import type { PlayerInfo } from '../net/hostSession'
import { useAdventureStore } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import type { Pin } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** O que o estado do pino de viagem (amarra a um estado do mundo e parada de cabine) lê do App. */
export interface ContextoDoEstadoDoPino {
  adventure: AdventureState['adventure']
  activeSceneId: AdventureState['activeSceneId']
  selectedPin: Pin | null
  roomPlayers: PlayerInfo[]
  amarrarAoEstado: ComponentProps<typeof EstadoDoPino>['onAmarrar']
}

/** O `estadoDoPino` do painel: só no pino de viagem de uma aventura; a cabine, só com uma cena aberta. */
export function estadoDoPinoNoPainel(ctx: ContextoDoEstadoDoPino): PropsDoPainel['estadoDoPino'] {
  const { adventure, activeSceneId, selectedPin, roomPlayers, amarrarAoEstado } = ctx
  return (
    adventure === null || selectedPin?.kind !== 'viagem' ? undefined : (
      <>
        <EstadoDoPino pin={selectedPin} estados={adventure.estados ?? []} onAmarrar={amarrarAoEstado} />
        {activeSceneId !== null && (
          <PinCabineControls
            cabines={adventure.cabines ?? []}
            parada={{ sceneId: activeSceneId, pinId: selectedPin.id }}
            nomeDaCena={(sceneId) => adventure.scenes.find((entry) => entry.id === sceneId)?.name ?? UNNAMED_SCENE}
            onCriar={(nome) => {
              useAdventureStore.getState().criarCabine(nome, selectedPin.id)
            }}
            onEscolher={(cabineId) => {
              useAdventureStore.getState().definirParadaDeCabine(selectedPin.id, cabineId)
            }}
            onTrazer={(cabineId) => {
              useAdventureStore.getState().moverCabine(cabineId, { sceneId: activeSceneId, pinId: selectedPin.id })
            }}
            onAtender={(cabineId) => {
              useAdventureStore.getState().atenderChamada(cabineId)
            }}
            onLimparFila={(cabineId) => {
              useAdventureStore.getState().limparFilaDaCabine(cabineId)
            }}
            ocupantes={ocupantesDasCabines(roomPlayers)}
          />
        )}
      </>
    )
  )
}
