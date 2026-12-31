/**
 * A sala que abre: lê a mesa guardada, o explorado, as notas e o chat, pede a
 * sala ao Rust (com o código de antes, se der), cria a sessão e liga o que ela
 * escuta (os eventos `net:*`, a abertura marcada, os documentos, o Acervo que
 * as bancas vendem e as miras) e os relógios. Falhou: desliga tudo e avisa. Os ouvintes
 * ligados moram aqui (`removeListeners`).
 * Saiu do `createHostBridge` (Fase 3).
 */
import { itemParaDar } from '../../lib/acervoDeItens'
import { muralhasDasZonas } from '../../lib/batalha/zona'
import type { ChatHistory } from '../../lib/chatStore'
import { acervoDaMochila } from '../../lib/mochila/acervoDaMochila'
import { preferredRoomCode, roomCodeChangedText } from '../../lib/savedTable'
import { tokenAsSeenByPlayer } from '../../lib/tokenPublicName'
import type { TravelLogEntry } from '../../lib/travelLog'
import type { PecaDoAcervo } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { ligarMirasDoMestreAoChao, miraDaTelaNoFio } from '../../stores/batalha/miraNaMesa'
import { useMiraNoMapa } from '../../stores/batalha/miraNoMapa'
import { useDocumentosStore } from '../../stores/documentosStore'
import { assinarAberturaPretendida } from '../../transicoes/intencao'
import type { Token } from '../../types/map'
import type { ToastSink } from '../avisosDaPonte'
import { createHostSession, tableSceneKey, type HostResult, type HostSession, type HostWorld } from '../hostSession'
import { registrarRedeDaCutscene, type LugarDaCutscene, type RedeDaCutscene } from '../redeDaCutscene'
import { parseRoomInfo } from './leitoresDaPonte'
import { DEFAULT_VISION_RADIUS } from './limitesDaPonte'
import type { HostBridgeDeps, ListenFn, RoomInfo, StartOptions } from './tiposDaPonte'
import { desenhoProntoDoFrasco } from '../../stores/desenhosDaAlquimia'
import { criarCompositorDoRetrato } from '../../lib/vista/comporRetrato'

const SEM_FICHAS: readonly Token[] = []

/** PUZZLES: o item do acervo do app, como vai para a mochila (a peça guardada da Troca de peso). `null` = não está lá. */
function pecaDoAcervoDoApp(itemId: string): PecaDoAcervo | null {
  const { itens } = useAcervoDeItensStore.getState()
  const item = itens.find((candidato) => candidato.id === itemId)
  return item === undefined ? null : itemParaDar(item, itens)
}

/**
 * O que a abertura da sala lê e escreve na ponte. A sessão, a sala de agora e o
 * registro da cutscene são `let` do `createHostBridge`: entram como `ler*` e
 * `definir*`. Os ouvintes (`net:*`) e os relógios entram prontos.
 */
export interface ContextoDaAberturaDaSala {
  deps: HostBridgeDeps
  toastSink: ToastSink
  reportError: (context: string, error: unknown) => void
  lerSessao: () => HostSession | null
  definirSessao: (sessao: HostSession | null) => void
  definirSalaAtual: (sala: RoomInfo) => void
  lugarDaCutscene: LugarDaCutscene
  redeDaCutsceneDestaPonte: RedeDaCutscene
  definirTirarRegistroDaCutscene: (tirar: () => void) => void
  world: () => HostWorld
  loadSavedChat: () => Promise<ChatHistory | undefined>
  zerarAvisoDoChat: () => void
  setTravelLog: (next: TravelLogEntry[]) => void
  onMessage: (event: { payload: unknown }) => void
  onPeer: (event: { payload: unknown }) => void
  onTunnel: (event: { payload: unknown }) => void
  reconciliarAquecimento: () => void
  scheduleBroadcast: () => void
  dispatch: (result: HostResult) => Promise<void>
  stopLivenessSweep: () => void
  ligarVarredura: () => void
  abrirSalaDosSons: () => void
  comecarImagens: () => void
  notifyPlayersIfChanged: () => void
  notifyMasterChat: () => void
}

/**
 * O nome de agora de cada ficha da cena em batalha (a carta guarda o da inclusão), lido por `nomeDe`. O mapa do mestre é
 * imutável: a mesma lista de fichas devolve o mesmo `Map`, sem refazê-lo a cada jogador de cada broadcast.
 */
function criarNomesDasFichas(world: () => HostWorld, nomeDe: (ficha: Token) => string): (sceneKey: string) => ReadonlyMap<string, string> {
  const porLista = new WeakMap<readonly Token[], ReadonlyMap<string, string>>()
  return (sceneKey) => {
    const { open, background } = world()
    const fichas = [open, ...background].find((cena) => tableSceneKey(cena) === sceneKey)?.map.tokens ?? SEM_FICHAS
    const pronto = porLista.get(fichas)
    if (pronto !== undefined) return pronto
    const nomes = new Map(fichas.map((ficha) => [ficha.id, nomeDe(ficha)]))
    porLista.set(fichas, nomes)
    return nomes
  }
}

export function criarAberturaDaSalaNaPonte(ctx: ContextoDaAberturaDaSala) {
  const {
    deps,
    toastSink,
    reportError,
    lerSessao,
    definirSessao,
    definirSalaAtual,
    lugarDaCutscene,
    redeDaCutsceneDestaPonte,
    definirTirarRegistroDaCutscene,
    world,
    loadSavedChat,
    zerarAvisoDoChat,
    setTravelLog,
    onMessage,
    onPeer,
    onTunnel,
    reconciliarAquecimento,
    scheduleBroadcast,
    dispatch,
    stopLivenessSweep,
    ligarVarredura,
    abrirSalaDosSons,
    comecarImagens,
    notifyPlayersIfChanged,
    notifyMasterChat,
  } = ctx
  /** Os ouvintes da sala aberta (`net:*`, a abertura marcada, as stores): fechar a sala os desliga. */
  let unlisteners: Awaited<ReturnType<ListenFn>>[] = []

  const removeListeners = () => {
    for (const unlisten of unlisteners) unlisten()
    unlisteners = []
  }

  const openRoom = async (options: StartOptions): Promise<RoomInfo> => {
    try {
      // Lida antes de abrir: a sala nova regrava o arquivo assim que alguém muda de dono.
      const saved = options.resume === true ? (deps.loadTable?.() ?? null) : null
      const restoreSeats = saved?.seats ?? []
      // O explorado só vale com a mesa: sem assento, não há de quem ele seja.
      const exploradoGuardado = saved === null ? null : (deps.loadExploration?.() ?? null)
      const restoreExploration = exploradoGuardado?.seats ?? []
      // MINHAS NOTAS: com ou sem "Retomar a mesa" — a nota é de quem a escreveu, e volta a quem entrar com o nome dele.
      const restoreMyNotes = deps.loadMyNotes?.()?.seats ?? []
      // A conversa guardada é lida junto com a abertura no Rust (nunca lança: falha vira aviso).
      const chatLoading = loadSavedChat()
      // Retomar pede o MESMO código: o link e a reconexão automática dos jogadores continuam valendo.
      // O Rust decide se dá (a porta pode ter mudado de dono); o que vale é o código que ele devolver.
      const preferredCode = preferredRoomCode(saved)
      const startReply = preferredCode === null ? await deps.invoke('net_start_room') : await deps.invoke('net_start_room', { preferredCode })
      const room = parseRoomInfo(startReply)
      if (room === null) throw new Error('resposta inválida de net_start_room')
      if (saved !== null && room.code !== saved.code) {
        // Sem prazo: o mestre precisa do texto na tela enquanto repassa o código novo à mesa.
        toastSink.push('instrucao', roomCodeChangedText(saved.code, room.code))
      }
      const restoreChat = deps.loadChat === undefined ? undefined : await chatLoading
      // CONTAS: o "Só com conta" e os nomes das contas valem desde o primeiro `join`.
      const contas = deps.contas
      if (contas !== undefined) await contas.prontas()
      const nomesDaBatalha = {
        nomesNoMapa: criarNomesDasFichas(world, (ficha) => ficha.name),
        nomesDePerto: criarNomesDasFichas(world, (ficha) => tokenAsSeenByPlayer(ficha, false).name),
      }
      definirSessao(createHostSession({
        ...(contas === undefined ? {} : { contas: () => contas.naSala() }),
        code: room.code,
        visionRadius: deps.visionRadius ?? DEFAULT_VISION_RADIUS,
        now: deps.now,
        pecaDoAcervo: pecaDoAcervoDoApp,
        documentosDaBiblioteca: () => useDocumentosStore.getState().documentos,
        getBatalha: deps.getBatalha,
        onBatalhaAndou: deps.onBatalhaAndou,
        getCaminhosDaBatalha: deps.getCaminhosDaBatalha,
        ponteDaBatalha: deps.ponteDaBatalha === undefined ? undefined : { ...deps.ponteDaBatalha, ...nomesDaBatalha },
        ponteDaBatalhaDBT: deps.ponteDaBatalhaDBT === undefined ? undefined : { ...deps.ponteDaBatalhaDBT, ...nomesDaBatalha },
        usarItemFora: deps.usarItemFora,
        // Itens refeitos (E5b): os pedidos da mochila do jogador leem o tipo e o pente do Acervo de agora.
        acervoDaMochila: () => acervoDaMochila(useAcervoDeItensStore.getState().itens),
        motivoDoDarNaLuta: deps.motivoDoDarNaLuta,
        onEsbarrouNaParede: deps.onEsbarrouNaParede,
        getPeriodo: deps.getPeriodo,
        getPassagem: deps.getPassagem,
        getHoraDoSol: deps.getHoraDoSol,
        getAtmosferaDoGrupo: deps.getAtmosferaDoGrupo,
        getCorpoNaTela: deps.getCorpoNaTela,
        getPreludio: deps.getPreludio,
        getAlquimiaDoGrupo: deps.getAlquimiaDoGrupo,
        getDiaDoMapa: deps.getDiaDoMapa,
        desenhoDoFrasco: desenhoProntoDoFrasco,
        getNevoaDoGrupo: deps.getNevoaDoGrupo,
        getEstadosDoMundo: deps.getEstadosDoMundo,
        furtividade: deps.furtividade,
        canhao: deps.canhao,
        // A VISTA DO JOGADOR: o retrato montado aqui; a imagem do mestre que acaba de carregar pede outra difusão.
        comporRetrato: criarCompositorDoRetrato(() => scheduleBroadcast()),
        jogosDeMesa: deps.jogosDeMesa,
        // Os jogos no ar não passam de uma mesa para a outra: a página sabe por aqui que a dela acabou.
        mesa: crypto.randomUUID(),
        restoreSeats,
        restoreExploration,
        restoreNevoaDoGrupo: exploradoGuardado?.grupo,
        restoreMyNotes,
        restoreChat,
      }))
      zerarAvisoDoChat()
      // O diário é desta sala: os jogadores da anterior já não estão aqui para desfazer.
      setTravelLog([])
      unlisteners = [
        await deps.listen('net:message', onMessage),
        await deps.listen('net:peer', onPeer),
        await deps.listen('net:tunnel', onTunnel),
        // AQUECER PELA INTENÇÃO: o mestre marcou outra abertura, e a sala inteira a aquece.
        assinarAberturaPretendida(reconciliarAquecimento),
        // DOCUMENTOS: o título e o papel no chão moram na biblioteca; mudou lá, o recorte de todos sai de novo.
        // A lista vazia trocada por outra vazia (o `recarregar` fora do app) não muda recorte nenhum.
        useDocumentosStore.subscribe((agora, antes) => {
          if (agora.documentos !== antes.documentos && (agora.documentos.length > 0 || antes.documentos.length > 0)) scheduleBroadcast()
        }),
        // BANCA: a mercadoria vai ao jogador com a foto, a descrição e o preço do Acervo de agora (lib/loja.ts).
        // Mudou o Acervo, o recorte sai de novo: senão o jogador leria a velha e a venda entregaria a nova.
        useAcervoDeItensStore.subscribe((agora, antes) => {
          if (agora.itens !== antes.itens && (agora.itens.length > 0 || antes.itens.length > 0)) scheduleBroadcast()
        }),
        // Fase D do alcance: a mira do mestre (a store local dele) vai só como casas a quem vê a ficha;
        // as dos jogadores chegam ao chão do mapa aberto dele.
        useMiraNoMapa.subscribe((agora, antes) => {
          const session = lerSessao()
          if (agora.local !== antes.local && session !== null) void dispatch(session.miraDoMestre(miraDaTelaNoFio(agora.local), world()))
        }),
        // L7 (MUR): a Muralha "passagem e visão" da batalha da cena aberta tapa as miras dos jogadores no chão dele também.
        ligarMirasDoMestreAoChao(() => muralhasDasZonas(deps.ponteDaBatalha?.cena(tableSceneKey(world().open))?.turnos.zonas)),
      ]
      // DOCUMENTOS: a biblioteca só era lida ao abrir a página Documentos; a sala precisa dela desde o começo (o papel no chão, a leitura).
      const biblioteca = useDocumentosStore.getState()
      if (!biblioteca.podeGravar && biblioteca.documentos.length === 0) void biblioteca.recarregar()
      ligarVarredura()
      definirSalaAtual(room)
      // SONS AO VIVO: a aba Sons passa a mandar som por esta sala (a Visão de jogador fica de fora).
      abrirSalaDosSons()
      // IMAGEM DO CHAT: a chave dos jogadores vale desde a primeira ficha; a do sussurro da sala passada sai do disco.
      comecarImagens()
      // CUTSCENE EM VÍDEO: a página Cutscenes toca por esta sala; a Visão de jogador se registra no lugar do teste.
      if (lugarDaCutscene === 'teste' || deps.redeDosSons !== false) definirTirarRegistroDaCutscene(registrarRedeDaCutscene(redeDaCutsceneDestaPonte, lugarDaCutscene))
      notifyPlayersIfChanged()
      // A conversa guardada já está na tela do mestre ao abrir, sem contar como nova
      // (sem ela, a tela já está vazia: fechar a sala a esvaziou).
      if (restoreChat !== undefined && (restoreChat.global.length > 0 || restoreChat.scenes.length > 0)) notifyMasterChat()
      return room
    } catch (error) {
      removeListeners()
      stopLivenessSweep()
      definirSessao(null)
      reportError('Não foi possível abrir a mesa online', error)
      throw error
    }
  }

  return { removeListeners, openRoom }
}
