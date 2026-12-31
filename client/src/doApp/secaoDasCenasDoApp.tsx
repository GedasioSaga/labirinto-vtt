import type { ComponentProps, Dispatch, RefObject, SetStateAction } from 'react'
import type { ActiveAlarmView } from '../components/SceneAlarmControls'
import { ScenesSection } from '../components/ScenesSection'
import { jogadoresDoCorte } from '../lib/corteDaTorre'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { PlayerInfo } from '../net/hostSession'
import { sceneDeletionInfo, sceneMaps, useAdventureStore } from '../stores/adventureStore'
import type { AdventureState } from '../stores/aventura/estado'
import { useFollowStore } from '../stores/followStore'
import type { MapData } from '../types/map'

type PropsDasCenas = ComponentProps<typeof ScenesSection>

/** O que a página Cenas do livro da mesa lê do App: as cenas, a sala aberta e as ações da lista. */
export interface ContextoDaSecaoDasCenas {
  map: MapData
  adventure: AdventureState['adventure']
  activeSceneId: AdventureState['activeSceneId']
  sceneCache: AdventureState['cache']
  pisoAtivo: number
  scenesPanel: PropsDasCenas['scenes']
  handleSelectScene: PropsDasCenas['onSelect']
  handleCreateScene: PropsDasCenas['onCreate']
  handleCriarMundo: () => void
  scenePeople: () => PropsDasCenas['people']
  waitingSince: PropsDasCenas['waitingSince']
  room: RoomInfo | null
  roomPlayers: PlayerInfo[]
  hostBridgeRef: RefObject<HostBridge | null>
  notificarPontes: (avisar: (ponte: HostBridge) => void) => void
  handleDuplicateScene: NonNullable<PropsDasCenas['onDuplicate']>
  handleDeleteScene: NonNullable<PropsDasCenas['onDelete']>
  sceneAlarm: ActiveAlarmView | null
  setSceneAlarm: Dispatch<SetStateAction<ActiveAlarmView | null>>
  soarAlarme: PropsDasCenas['onAlarm']
  pausedScenes: NonNullable<PropsDasCenas['paused']>
  handleToggleScenePause: NonNullable<PropsDasCenas['onTogglePause']>
  consertarNaAventura: PropsDasCenas['onFix']
  setConfiguringSceneId: Dispatch<SetStateAction<string | null>>
}

/** A seção Cenas (página do livro da mesa): a lista, a visão geral, os recados, o alarme e o revisor da aventura. */
export function secaoDasCenas(ctx: ContextoDaSecaoDasCenas) {
  const { map, adventure, activeSceneId, sceneCache, pisoAtivo, scenesPanel, handleSelectScene, handleCreateScene, handleCriarMundo, scenePeople, waitingSince } = ctx
  const { room, roomPlayers, hostBridgeRef, notificarPontes, handleDuplicateScene, handleDeleteScene, sceneAlarm, setSceneAlarm, soarAlarme } = ctx
  const { pausedScenes, handleToggleScenePause, consertarNaAventura, setConfiguringSceneId } = ctx
  return (
    <ScenesSection
      scenes={scenesPanel}
      onSelect={handleSelectScene}
      onCreate={handleCreateScene}
      onCriarMundo={handleCriarMundo}
      onRename={(sceneId, name, publicName) => {
        const adventureStore = useAdventureStore.getState()
        adventureStore.renameScene(sceneId, name)
        adventureStore.setScenePublicName(sceneId, publicName)
      }}
      // Visão geral: a cena aberta pelo mapa vivo, as de fundo pelo cache (fichas de jogador que andam aparecem na hora).
      maps={sceneMaps({ adventure, activeSceneId, cache: sceneCache }, map)}
      // A miniatura da cena aberta mostra o andar que o editor mostra.
      pisoAberto={pisoAtivo}
      // Mesmas linhas do painel Grupo: quem está em cada cena e os pedidos que esperam.
      people={scenePeople()}
      // Há quanto tempo cada cena com gente espera o mestre ('há N min').
      waitingSince={waitingSince}
      // Recado por cena só com a sala aberta: sem sala não há quem leia.
      onNote={room === null ? undefined : (sceneId, text, playerIds) => hostBridgeRef.current?.sceneNote(sceneId, text, playerIds) ?? null}
      // A flag grava com a aventura; o snapshot sai pelo throttle do mapa para quem já está lá.
      onTogglePlanKnown={(sceneId, known) => {
        useAdventureStore.getState().setScenePlanKnown(sceneId, known)
        notificarPontes((ponte) => ponte.notifyMapChanged())
      }}
      players={roomPlayers.map((p) => ({ playerId: p.playerId, name: p.name }))}
      // "Revelar planta para…" só com a sala aberta: sem sala não há para quem.
      onRevealPlanFor={room === null ? undefined : (sceneId, playerIds) => hostBridgeRef.current?.revealPlanFor(sceneId, playerIds) ?? null}
      // Menu "…" da cena: só com aventura (o mapa solto não tem lista de cenas para mexer).
      onDuplicate={adventure === null ? undefined : handleDuplicateScene}
      onSetStart={adventure === null ? undefined : (sceneId) => useAdventureStore.getState().definirCenaInicial(sceneId)}
      onShift={adventure === null ? undefined : (sceneId, delta) => useAdventureStore.getState().shiftScene(sceneId, delta)}
      onDelete={adventure === null ? undefined : handleDeleteScene}
      deletionInfo={
        adventure === null ? undefined : (sceneId) => sceneDeletionInfo({ adventure, activeSceneId, cache: sceneCache }, map, sceneId, roomPlayers)
      }
      // Cenas em pastas: só a lista do mestre muda (pede Salvar); o jogador não recebe nada.
      onMove={adventure === null ? undefined : (sceneId, parentId) => useAdventureStore.getState().moveScene(sceneId, parentId)}
      adventureId={adventure?.id ?? null}
      // Hoje na sessão: as fixadas gravam com a aventura (pede Salvar, como mover); o jogador não recebe nada.
      pinned={adventure?.fixadas}
      onTogglePin={adventure === null ? undefined : (sceneId) => useAdventureStore.getState().alternarFixada(sceneId)}
      // Alarme para várias cenas, também só com a sala aberta.
      alarm={room === null ? null : sceneAlarm}
      onAlarm={soarAlarme}
      onEndAlarm={
        room === null
          ? undefined
          : () => {
              hostBridgeRef.current?.endAlarm()
              setSceneAlarm(null)
            }
      }
      // Pausa por cena também só com a sala aberta: sem sala não há grupo esperando.
      paused={pausedScenes}
      onTogglePause={room === null ? undefined : handleToggleScenePause}
      // Abalo por distância: mesma regra do recado, um envio para a aventura inteira.
      onQuake={room === null ? undefined : (origem, textos, vizinhas) => hostBridgeRef.current?.abalo(origem, textos, vizinhas) ?? null}
      // Corte da torre: clicar numa ficha é o mestre escolhendo a vista (como o "Ir lá" do Grupo), então desliga o seguir.
      // O revisor também vale no mapa solto, cujo id na lista é '': ali "a cena" é a aberta.
      onGoToPoint={(sceneId, x, y) => {
        useFollowStore.getState().stop()
        useAdventureStore.getState().goToPoint(sceneId === '' ? null : sceneId, { x, y })
      }}
      towerPlayers={roomPlayers.length === 0 ? undefined : jogadoresDoCorte(roomPlayers)}
      // Revisor da aventura: o conserto entra no desfazer da cena aberta, ou marca a de fundo para salvar.
      onFix={consertarNaAventura}
      onConfigure={setConfiguringSceneId}
    />
  )
}
