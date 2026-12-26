import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react'
import { MasterChatPanel, type ChatUnread, type MasterChatPanelProps } from '../components/MasterChatPanel'
import type { RevealToControlsProps } from '../components/PlayerSecretControls'
import { OpenRoom } from '../components/RoomPanel'
import type { ActiveAlarmView } from '../components/SceneAlarmControls'
import { Acoes } from '../components/grimorio/Botao'
import { cenasDoChat } from '../lib/cenasDoChat'
import { chatFacesByName } from '../lib/chat'
import { nomesParaFalar } from '../lib/nomesParaFalar'
import { gatherCandidates } from '../lib/gatherParty'
import { partyMembers, peopleByScene } from '../lib/party'
import { savedTableSummary } from '../lib/savedTable'
import type { TravelLogEntry } from '../lib/travelLog'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { HostWorld, MasterChatState, PlayerInfo } from '../net/hostSession'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import { useAdventureStore } from '../stores/adventureStore'
import { useAwayTokensStore } from '../stores/awayTokensStore'
import { useDiceStore } from '../stores/diceStore'
import { useDonosDasFichasStore } from '../stores/donosDasFichasStore'
import { useLaserStore } from '../stores/laserStore'
import { useLivroDaMesaStore, type PaginaDaMesa } from '../stores/livroDaMesaStore'
import { useConexaoDosJogadoresStore } from '../stores/conexaoDosJogadoresStore'
import { useMedidasDosJogadoresStore } from '../stores/medidasDosJogadoresStore'
import { lerDonosDaMesa } from '../stores/mesaDaSalaNoApp'
import { useNoiseStore } from '../stores/noiseStore'
import { usePlayerLaserStore } from '../stores/playerLaserStore'
import { useSignalStore } from '../stores/signalStore'
import { useToastStore } from '../stores/toastStore'
import { useVisaoDosJogadoresStore } from '../stores/visaoDosJogadoresStore'
import { currentTableId, NO_CHAT_FACES, NO_MASTER_CHAT } from './ajudantesDoEditor'

/** O que a sala no editor lê do App: a ponte, o Lobby, o estado da sala e o livro da mesa. */
export interface ContextoDaSala {
  /** A mesa da sala aberta: a da aventura em que ela abriu. */
  roomTableIdRef: RefObject<string | null>
  /** A ponte da sala, criada na primeira abertura. */
  hostBridge: () => HostBridge
  hostBridgeRef: RefObject<HostBridge | null>
  salaNoLobby: () => SalaNoLobby
  /** O mundo que o host serve (cena aberta + as de fundo). */
  roomPanelWorld: () => HostWorld
  room: RoomInfo | null
  setRoom: Dispatch<SetStateAction<RoomInfo | null>>
  roomPlayers: PlayerInfo[]
  setRoomPlayers: Dispatch<SetStateAction<PlayerInfo[]>>
  setTableKey: Dispatch<SetStateAction<string | null>>
  setTableScene: Dispatch<SetStateAction<string | null>>
  setSceneAlarm: Dispatch<SetStateAction<ActiveAlarmView | null>>
  setPausedScenes: Dispatch<SetStateAction<ReadonlySet<string>>>
  travelLog: TravelLogEntry[]
  secretReveals: Record<string, string[]>
  masterChat: MasterChatState
  setMasterChat: Dispatch<SetStateAction<MasterChatState>>
  rightOpen: boolean
  paginaDaMesa: PaginaDaMesa
  setChatUnread: Dispatch<SetStateAction<ChatUnread>>
}

/** Abrir e fechar a mesa online, e o que o livro da mesa e o painel leem dela. */
export interface AcoesDaSala {
  abrirSalaPeloLivro: (resume: boolean) => void
  handleStopRoom: () => Promise<void>
  gatherListFor: (pin: { x: number; y: number }) => ReturnType<typeof gatherCandidates>
  savedTableNames: () => string | null
  scenePeople: () => ReturnType<typeof peopleByScene> | undefined
  undoTravel: (entryId: string) => boolean
  secretRevealFor: (itemId: string) => RevealToControlsProps | null
  chatDaMesa: () => ReactNode
}

export function acoesDaSala(ctx: ContextoDaSala): AcoesDaSala {
  const {
    roomTableIdRef,
    hostBridge,
    hostBridgeRef,
    salaNoLobby,
    roomPanelWorld,
    room,
    setRoom,
    roomPlayers,
    setRoomPlayers,
    setTableKey,
    setTableScene,
    setSceneAlarm,
    setPausedScenes,
    travelLog,
    secretReveals,
    masterChat,
    setMasterChat,
    rightOpen,
    paginaDaMesa,
    setChatUnread,
  } = ctx
  const handleStartRoom = async (resume: boolean) => {
    roomTableIdRef.current = currentTableId()
    try {
      const bridge = hostBridge()
      const aberta = await bridge.start({ resume })
      setRoom(aberta)
      // CIDADE VIVA (decisão 5 da parte 2): a sala nova é a sessão seguinte da campanha; retomar continua a mesma.
      // Só depois que a sala abriu: a tentativa que falha não conta sessão.
      if (!resume) useAdventureStore.getState().subirSessao()
      setTableKey(bridge.tableKey())
      // ENTRAR PELO LOBBY: com a pasta aberta publicada, o site mostra "Entrar na mesa agora" (nunca rejeita).
      void salaNoLobby().abrir(aberta.code, aberta.urls)
    } catch {
      // A ponte já mostrou o toast com o motivo; o painel continua com a sala fechada.
    }
  }
  /** "Abrir sala" do livro da mesa (topo e Chat): a sala que abre mostra o Grupo, onde os jogadores vão aparecendo. */
  const abrirSalaPeloLivro = (resume: boolean) => {
    useLivroDaMesaStore.getState().abrirPagina('grupo')
    void handleStartRoom(resume)
  }
  const handleStopRoom = async () => {
    // Antes da ponte: o bilhete deixa de valer na hora, e o site tira o botão.
    void salaNoLobby().fechar()
    await hostBridgeRef.current?.stop()
    setRoom(null)
    setRoomPlayers([])
    // Sala nova nasce sem cena na TV: a sessão de agora morreu com a escolha.
    setTableScene(null)
    setTableKey(null)
    // O alarme morreu com a sessão: sala nova começa sem alarme.
    setSceneAlarm(null)
    setPausedScenes(new Set())
    useAwayTokensStore.getState().clear()
    useDonosDasFichasStore.getState().clear()
    useVisaoDosJogadoresStore.getState().clear()
    useSignalStore.getState().clear()
    usePlayerLaserStore.getState().clear()
    useMedidasDosJogadoresStore.getState().clear()
    useConexaoDosJogadoresStore.getState().clear()
    useLaserStore.getState().setToggled(false)
    useDiceStore.getState().clear()
    // Sala fechada: o painel esvazia; a conversa guardada volta do disco quando a sala reabrir.
    setMasterChat(NO_MASTER_CHAT)
    useNoiseStore.getState().setArmed(false)
  }
  /** CHAT: a foto da ficha de cada jogador da sala (a primeira dele com foto, em qualquer cena), pelo nome. */
  const chatFaces = (): ReadonlyMap<string, string> => {
    if (roomPlayers.length === 0) return NO_CHAT_FACES
    const world = roomPanelWorld()
    return chatFacesByName(roomPlayers, [world.open, ...world.background].flatMap((scene) => scene.map.tokens))
  }
  /** CHAT (item 41): o Global e todas as cenas, com quem lê em cada uma, os personagens sem dono do canal e o sussurro. */
  const conversaDoMestre = (): Pick<MasterChatPanelProps, 'onde' | 'sussurro' | 'imagens'> => {
    const world = roomPanelWorld()
    const ordem = useAdventureStore.getState().adventure?.scenes.map((scene) => scene.id) ?? []
    return {
      onde: {
        ...cenasDoChat(world, roomPlayers, ordem),
        nomes: (key) => {
          const cena = key === null ? world.open : [world.open, ...world.background].find((scene) => scene.map.id === key)
          return cena === undefined ? [] : nomesParaFalar(cena.map, new Set(roomPlayers.flatMap((player) => player.tokenIds)))
        },
      },
      sussurro: {
        jogadores: roomPlayers,
        onSussurro: (playerId, text, narracao) => hostBridgeRef.current?.masterSussurro(playerId, text, narracao) ?? false,
        onApagar: (id) => hostBridgeRef.current?.masterSussurroDelete(id),
      },
      imagens: {
        onMandar: (imagem, legenda, alvo) => hostBridgeRef.current?.mandarImagemDoMestre(imagem, legenda, alvo) ?? Promise.resolve('falhou'),
      },
    }
  }
  /** A lista do "Reunir o grupo aqui" do pino aberto: agrupada por cena, com quem já está em volta dele à parte. */
  const gatherListFor = (pin: { x: number; y: number }) => {
    const world = roomPanelWorld()
    return gatherCandidates(partyMembers(roomPlayers, world), world, pin)
  }
  /** Com a sala fechada, quem tem ficha na mesa guardada: é o que faz o "Abrir sala" perguntar "Retomar a mesa?". */
  const savedTableNames = (): string | null => {
    if (room !== null) return null
    const table = lerDonosDaMesa(currentTableId())
    return table === null ? null : savedTableSummary(table)
  }
  /** A lista Cenas: as mesmas linhas do Grupo, com a Sala de cada um para o recado a escolhidos. */
  const scenePeople = () => {
    if (roomPlayers.length === 0) return undefined
    const world = roomPanelWorld()
    return peopleByScene(partyMembers(roomPlayers, world), world)
  }
  /** "Desfazer" do diário: a ponte devolve a ficha; o aviso confirma para onde, já que a linha some. */
  const undoTravel = (entryId: string): boolean => {
    const entry = travelLog.find((e) => e.id === entryId)
    const bridge = hostBridgeRef.current
    if (entry === undefined || bridge === null || !bridge.undoTravel(entryId)) return false
    useToastStore.getState().push('info', `Viagem desfeita: ${entry.tokenName} voltou para ${entry.fromSceneName}`)
    return true
  }
  /**
   * "Revelar para…" de ficha secreta, escada secreta ou zona oculta `itemId`.
   * Só com a sala aberta: a lista vive na sessão do host (`setSecretReveal`).
   */
  const secretRevealFor = (itemId: string): RevealToControlsProps | null =>
    room === null
      ? null
      : {
          players: partyMembers(roomPlayers, roomPanelWorld()).map((member) => ({
            playerId: member.playerId,
            name: member.name,
            color: member.token?.color ?? null,
          })),
          chosen: secretReveals[itemId] ?? [],
          onChange: (chosen) => hostBridgeRef.current?.setSecretReveal(itemId, chosen),
        }
  /** A página Chat do livro da mesa: a conversa vive na sessão; sem sala, o convite para abri-la. */
  const chatDaMesa = (): ReactNode =>
    room === null ? (
      <section className="lb-mchat-vazio" aria-label="Chat dos jogadores">
        <div className="gr-vazio">
          <p className="gr-vazio__tit">O chat abre junto com a mesa online</p>
          <p>Quando os jogadores entrarem, a conversa de cada cena aparece aqui.</p>
          <Acoes>
            <OpenRoom
              convite
              savedTableNames={savedTableNames()}
              onStart={abrirSalaPeloLivro}
            />
          </Acoes>
        </div>
      </section>
    ) : (
      <MasterChatPanel
        chat={masterChat}
        faces={chatFaces()}
        active={rightOpen && paginaDaMesa === 'chat'}
        onUnreadChange={setChatUnread}
        {...conversaDoMestre()}
        onSend={(text, opcoes) => hostBridgeRef.current?.masterChatSend(text, opcoes) ?? false}
        onDelete={(sceneKey, id) => hostBridgeRef.current?.masterChatDelete(sceneKey, id)}
      />
    )
  return { abrirSalaPeloLivro, handleStopRoom, gatherListFor, savedTableNames, scenePeople, undoTravel, secretRevealFor, chatDaMesa }
}
