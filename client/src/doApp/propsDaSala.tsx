import type { Dispatch, RefObject, SetStateAction } from 'react'
import { hostCluesProps } from '../components/CluesSection'
import { ContasDosJogadoresDoApp } from '../components/ContasDosJogadores'
import { Fichas } from '../components/grimorio/Ficha'
import { PersonagensDaAventura } from '../components/PersonagensSection'
import { giftScenesOf, roomPanelTokensOf, type RoomPanelProps } from '../components/RoomPanel'
import { congelamentoDaMesa } from '../lib/congelar'
import { partyDestinations, partyItemChange, partyMembers } from '../lib/party'
import { tableScreenUrl } from '../lib/tableScreen'
import type { TravelLogEntry } from '../lib/travelLog'
import type { HostBridge, RoomInfo, TunnelState } from '../net/hostBridge'
import { tableSceneKey, type PinClueState, type PlayerInfo, type SecretCheckState } from '../net/hostSession'
import type { FichaParaTeste } from '../net/visaoDeTeste/tipos'
import { fichaDoMundo, type criarControladorDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
import { applyItemsInScene, useAdventureStore, type hostWorldOf, type sceneList } from '../stores/adventureStore'
import type { TamanhoDaVista } from '../stores/criarToken'
import { useFollowStore } from '../stores/followStore'
import { useLaserStore } from '../stores/laserStore'
import { useMapStore } from '../stores/mapStore'
import { useNoiseStore } from '../stores/noiseStore'
import { perguntarSeJoga } from '../stores/perguntaDoEnvio'
import { quantosMudamNaHoraDaSessao, useVidaStore } from '../stores/vidaStore'
import type { MapData } from '../types/map'

type EstadoDaAventura = ReturnType<typeof useAdventureStore.getState>
type ControladorDaVisao = ReturnType<typeof criarControladorDaVisao>

/** O que o livro da mesa lê do App: a sala, os jogadores, a aventura e os estados da sessão que o App guarda. */
export interface ContextoDaSala {
  map: MapData
  room: RoomInfo | null
  roomPlayers: PlayerInfo[]
  roomPanelWorld: () => ReturnType<typeof hostWorldOf>
  adventure: EstadoDaAventura['adventure']
  activeSceneId: EstadoDaAventura['activeSceneId']
  hostBridgeRef: RefObject<HostBridge | null>
  notificarPontes: (avisar: (ponte: HostBridge) => void) => void
  followingId: string | null
  visaoDeTeste: ControladorDaVisao
  estadoDaVisao: ReturnType<ControladorDaVisao['estado']>
  fichasDaVisao: FichaParaTeste[]
  fichaSelecionadaId: string | null
  travelLog: TravelLogEntry[]
  undoTravel: (entryId: string) => boolean
  periodoAtual: NonNullable<RoomPanelProps['periodo']>['periodo']
  pinClues: Record<string, PinClueState>
  pinAudiences: Record<string, string[]>
  secretChecks: SecretCheckState[]
  scenesPanel: ReturnType<typeof sceneList>
  handleSelectScene: (sceneId: string) => void
  pausedScenes: ReadonlySet<string>
  handleToggleScenePause: (sceneId: string, pause: boolean) => void
  tunnel: TunnelState
  savedTableNames: () => string | null
  abrirSalaPeloLivro: (resume: boolean) => void
  handleStopRoom: () => Promise<void>
  laserToggled: boolean
  tableKey: string | null
  tableScene: string | null
  tableScreens: number
  setTableScene: Dispatch<SetStateAction<string | null>>
  noiseArmed: boolean
  noiseRangeCells: number
  garantirAventuraDoMapa: () => Promise<boolean>
  canvasHostRef: RefObject<HTMLDivElement | null>
  vistaDoCanvas: () => TamanhoDaVista | null
}

/** O que o livro da mesa sabe da sala (só no Tauri): o topo da Sala, a página Grupo e a página Mesa leem daqui. */
export function propsDaSala(ctx: ContextoDaSala): RoomPanelProps {
  const { map, room, roomPlayers, roomPanelWorld, adventure, activeSceneId, hostBridgeRef, notificarPontes, followingId } = ctx
  const { visaoDeTeste, estadoDaVisao, fichasDaVisao, fichaSelecionadaId, travelLog, undoTravel, periodoAtual, pinClues, pinAudiences } = ctx
  const { secretChecks, scenesPanel, handleSelectScene, pausedScenes, handleToggleScenePause, tunnel, savedTableNames, abrirSalaPeloLivro } = ctx
  const { handleStopRoom, laserToggled, tableKey, tableScene, tableScreens, setTableScene, noiseArmed, noiseRangeCells } = ctx
  const { garantirAventuraDoMapa, canvasHostRef, vistaDoCanvas } = ctx
  const { setOutdoor } = useMapStore.getState()
  const world = roomPanelWorld()
  const members = partyMembers(roomPlayers, world)
  // CONGELAR FICHA: toda ficha na mão de um jogador — a própria, a emprestada, o ajudante.
  const fichasDeJogador = roomPlayers.flatMap((player) => player.tokenIds)
  return {
      room: room,
      players: roomPlayers,
      tokens: roomPanelTokensOf(world),
      party: {
        members,
        destinations: partyDestinations(world, adventure?.scenes),
        onGoTo: (member) => {
          // "Ir lá" em OUTRO jogador é o mestre escolhendo a vista: desliga o seguir.
          useFollowStore.getState().irAteJogador(member.playerId)
          // PISOS: e o editor no piso da ficha (ausente = térreo).
          if (member.token !== null) useAdventureStore.getState().goToPointNoPiso(member.sceneId, { x: member.token.x, y: member.token.y }, member.token.piso ?? 0)
        },
        // No meio de um jogo, a pergunta vem antes (como no botão direito e na Ficha).
        onSend: (playerId, sceneId, pinId) => {
          const enviar = () => hostBridgeRef.current?.sendPlayer(playerId, sceneId, pinId) ?? false
          return perguntarSeJoga(hostBridgeRef.current, [playerId], enviar) || enviar()
        },
        // ITEM PEGÁVEL: tirar, devolver ao chão ou dar, gravado na cena
        // da ficha (fora do desfazer, em todo passo dele). A cena de
        // fundo não passa pelo `useMapStore`: o snapshot sai por aqui.
        onItem: (action) => {
          const change = partyItemChange(world, action, crypto.randomUUID())
          if (change === null || !applyItemsInScene(change)) return false
          notificarPontes((ponte) => ponte.notifyMapChanged())
          return true
        },
        followingId,
        onToggleFollow: (member) => useFollowStore.getState().toggle(member.playerId),
        // "Ver tela": atalho da Visão de jogador, no Olhar, na ficha do jogador na cena dele
        // e com a memória dele. Uma janela só: com ela aberta, troca para esta ficha.
        onViewScreen: (member) => {
          const ficha = member.token === null ? null : fichaDoMundo(world, member.token.id, member.name)
          if (ficha !== null) visaoDeTeste.verTela(ficha)
        },
        // Recado para um jogador só: sem sala não há quem leia.
        onNote: room === null ? undefined : (playerId, text) => hostBridgeRef.current?.playerNote(playerId, text) ?? null,
        // MOEDAS E TROCA: a oferta vai pela sessão, só ao jogador da linha; sem sala não há quem responda.
        onTrade:
          room === null
            ? undefined
            : (member, proposta) => (member.token === null ? 'unavailable' : (hostBridgeRef.current?.proposeTrade(member.playerId, member.token.id, proposta) ?? 'unavailable')),
        // "Ver" da marca "vamos para cá": a mesma ida do "Ir lá", até a marca e não até a ficha.
        onViewDestination: (member) => {
          if (member.playerId !== followingId) useFollowStore.getState().stop()
          if (member.destination !== undefined) useAdventureStore.getState().goToPoint(member.sceneId, member.destination)
        },
        // "Trazer" a ficha que ficou em outra cena: sem sala não há sessão que saiba do dono.
        onBring: room === null ? undefined : (playerId, tokenId) => hostBridgeRef.current?.bringToken(playerId, tokenId) ?? false,
        // CONGELAR FICHA: mudança de MESA em toda cena carregada (fora do
        // Ctrl+Z). A cena de fundo não passa pelo `useMapStore`: o recorte
        // novo sai por aqui, como no `onItem`.
        congelar: {
          ...congelamentoDaMesa(fichasDeJogador, world),
          onChange: (congelar) => {
            if (congelar) useAdventureStore.getState().congelarFichas(new Set(fichasDeJogador), true)
            else useAdventureStore.getState().descongelarTodas()
            notificarPontes((ponte) => ponte.notifyMapChanged())
          },
        },
      },
      // Mapa solto não tem para onde viajar: o diário só aparece com aventura aberta.
      travelLog: adventure === null ? undefined : { entries: travelLog, onUndo: undoTravel },
      periodo: {
        periodo: periodoAtual,
        externa: map.externa === true,
        ...(map.periodoFixo === undefined ? {} : { periodoFixo: map.periodoFixo }),
        onPeriodoChange: (periodo) => useAdventureStore.getState().setPeriodo(periodo),
        onExternaChange: setOutdoor,
        // R2.3: com fichas com dia que mudam de lugar, a troca pergunta "Ir andando" ou "Já estar lá".
        vida: {
          quantosMudam: quantosMudamNaHoraDaSessao,
          onTrocar: (periodo, jaLa) => {
            useAdventureStore.getState().setPeriodo(periodo)
            if (jaLa) useVidaStore.getState().porNaHora()
          },
        },
      },
      clues: hostCluesProps({
        world,
        members,
        clues: pinClues,
        audiences: pinAudiences,
        stopFollow: () => useFollowStore.getState().stop(),
        goToPoint: (sceneId, point) => useAdventureStore.getState().goToPoint(sceneId, point),
        setPinAudience: (pinId, playerIds) => hostBridgeRef.current?.setPinAudience(pinId, playerIds),
      }),
      secretCheck: {
        players: roomPlayers.map((player) => ({ playerId: player.playerId, name: player.name, playing: player.status === 'playing' })),
        checks: secretChecks,
        onAsk: (label, playerIds) => hostBridgeRef.current?.secretCheck(label, playerIds) ?? null,
        onClose: (checkId) => hostBridgeRef.current?.closeSecretCheck(checkId),
      },
      // GRUPO POR CENA: a cena aberta primeiro, depois a ordem da lista Cenas; no mapa solto, um grupo com o nome do mapa.
      cenaAberta: adventure === null ? null : activeSceneId,
      ordemDasCenas: adventure === null ? [] : scenesPanel.map((scene) => ({ id: scene.id, name: scene.name })),
      mapName: map.name,
      onIrACena: handleSelectScene,
      // Congelar a cena: mudança de MESA, como o "Congelar todos" (fora do Ctrl+Z).
      onCongelarCena: (tokenIds, congelar) => {
        useAdventureStore.getState().congelarFichas(new Set(tokenIds), congelar)
        notificarPontes((ponte) => ponte.notifyMapChanged())
      },
      pausedScenes: pausedScenes,
      onPausarCena: room === null ? undefined : handleToggleScenePause,
      onAnswerTravel: (requestId, allow) => hostBridgeRef.current?.answerTravel(requestId, allow),
      tunnel: tunnel,
      savedTableNames: savedTableNames(),
      onStart: abrirSalaPeloLivro,
      onStop: () => void handleStopRoom(),
      onStartTunnel: () => void hostBridgeRef.current?.startTunnel(),
      onStopTunnel: () => void hostBridgeRef.current?.stopTunnel(),
      onAssign: (playerId, tokenId) => hostBridgeRef.current?.assignToken(playerId, tokenId),
      onUnassign: (playerId, tokenId) => hostBridgeRef.current?.unassignToken(playerId, tokenId),
      onLend: (playerId, tokenId, terms) => hostBridgeRef.current?.lendToken(playerId, tokenId, terms),
      onKick: (clientId) => void hostBridgeRef.current?.kick(clientId),
      onStoreTokens: (playerId) => hostBridgeRef.current?.storeTokens(playerId),
      onDismiss: (playerId) => hostBridgeRef.current?.dismissPlayer(playerId),
      onHandOver: (playerId, heirId) => hostBridgeRef.current?.handOverPlayer(playerId, heirId),
      onLendTokens: (ownerId, borrowerId) => hostBridgeRef.current?.lendTokens(ownerId, borrowerId),
      onEndLoans: (ownerId) => hostBridgeRef.current?.endLoans(ownerId),
      onVisionRadiusChange: (playerId, radius) => hostBridgeRef.current?.setVisionRadius(playerId, radius),
      onVisionFactorChange: (playerId, factor) => hostBridgeRef.current?.setVisionFactor(playerId, factor),
      onRevealPlan: (playerId) => hostBridgeRef.current?.revealPlan(playerId),
      onHidePlan: (playerId) => hostBridgeRef.current?.hidePlan(playerId),
      onGiveGroupView: (playerId) => hostBridgeRef.current?.giveGroupView(playerId) ?? null,
      // A NÉVOA DO GRUPO (item 25): o que quem faltou recebe na volta, e o reiniciar. No mapa solto, ligar a chave vira
      // aventura, como o corpo na tela (`setNevoaDoGrupo`).
      nevoa: {
        quemFaltouRecebe: adventure?.nevoaDoGrupo !== undefined,
        onQuemFaltouRecebe: (recebe) => {
          useAdventureStore.getState().setNevoaDoGrupo(recebe ? { quemFaltouRecebe: true } : undefined)
          // Quem já voltou recebe na hora o que estava separado para ele.
          if (recebe) hostBridgeRef.current?.entregarNevoaDoGrupo()
        },
        onReiniciar: (alvo, escopo) => hostBridgeRef.current?.reiniciarNevoa(alvo, escopo) ?? null,
      },
      onShareMap: (fromPlayerId, toPlayerId) => hostBridgeRef.current?.shareMap(fromPlayerId, toPlayerId) ?? false,
      giftScenes: giftScenesOf(world),
      onGiveMap: (playerId, sceneId, roomIds) => hostBridgeRef.current?.giveRoomsMap(playerId, sceneId, roomIds) ?? 0,
      laserOn: laserToggled,
      onToggleLaser: () => {
        // Laser e Ruído disputam o mesmo clique no mapa: ligar um desliga o outro.
        useNoiseStore.getState().setArmed(false)
        useLaserStore.getState().setToggled(!useLaserStore.getState().toggled)
      },
      table: {
        url: room === null || room.urls[0] === undefined || tableKey === null ? null : tableScreenUrl(room.urls[0], room.code, tableKey),
        scenes: [world.open, ...world.background].map((scene) => ({ key: tableSceneKey(scene), name: scene.name })),
        sceneKey: tableScene,
        screens: tableScreens,
        onSceneChange: (key) => {
          setTableScene(key)
          hostBridgeRef.current?.setTableScene(key)
        },
      },
      noise: {
        armed: noiseArmed,
        rangeCells: noiseRangeCells,
        onToggle: () => {
          useLaserStore.getState().setToggled(false)
          useNoiseStore.getState().setArmed(!useNoiseStore.getState().armed)
        },
        onRangeChange: (cells) => useNoiseStore.getState().setRangeCells(cells),
      },
      // VISÃO DE JOGADOR: com ou sem sala, o teste é à parte da mesa.
      visaoDeJogador: {
        aberta: estadoDaVisao.aberta,
        fichaAberta: estadoDaVisao.ficha?.nome ?? null,
        fichas: fichasDaVisao,
        fichaSelecionadaId,
        onAbrir: (tokenId) => visaoDeTeste.abrir(tokenId),
        onMostrar: () => visaoDeTeste.mostrar(),
        onFechar: () => visaoDeTeste.fechar(),
      },
      // PERSONAGENS e CONTAS no fim da página Grupo, também no mapa solto (pergunta antes de virar aventura).
      // O Livro de regras vem junto só com a sala fechada: aberta, ele mora na página Mesa.
      rpg: (
        <div className="lb-grupo-fichas">
          <Fichas>
            <PersonagensDaAventura garantirAventura={garantirAventuraDoMapa} comLivro={room === null} mapa={{ host: () => canvasHostRef.current, vista: vistaDoCanvas }} />
            <ContasDosJogadoresDoApp />
          </Fichas>
        </div>
      ),
  }
}
