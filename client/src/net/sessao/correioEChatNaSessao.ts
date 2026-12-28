import { type HostResult } from './resultadoDaSessao'
import { type LetterSendMessage, type ChatEntry, type ChatSendMessage, type ChatSendRefusal, type NoteEntry, type HostMessage } from '../protocol'
import { LETTER_SEND_MIN_INTERVAL_MS, LETTER_PENDING_MAX_PER_PLAYER } from '../../lib/correio'
import { type LetterRequest, type Outbound, type MasterChatState, type PlayerStatus } from './tiposDosPedidos'
import { type HostWorld, sceneKey, type HostMapSource, allScenes, toWorld, type HostScene } from './mundoDaSessao'
import { CHAT_MASTER_MENTION, CHAT_HISTORY_MAX, takeChatTurn, findMentions, cleanChatText, cleanPlayerName, CHAT_TEXT_MAX_LENGTH, CHAT_MASTER_NAME, type ChatChannel } from '../../lib/chat'
import { type PlayerRecord, type PendingLetter } from './registrosDaSessao'
import { textoDaImagem, type ImagemDoChat } from '../../regras/imagemDoChat'
import type { HostSession, OpcoesDaFalaNaSessao } from '../contratoDaSessao'
import { isRoomName } from '../protocolo/leitoresDosRecados'
import type { MesaAoVivoNaSessao } from './mesaAoVivoNaSessao'
import type { NarracaoNaSessao } from './narracaoNaSessao'

// CORREIO E CHAT NA SESSÃO: a carta entre jogadores (que espera o mestre entregar
// ou interceptar), o chat da cena e o geral, e o chat do mestre. Saiu de
// hostSession.ts (Fase 3).

export interface ContextoDoCorreioEChat {
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  notebooks: Map<string, NoteEntry[]>
  pendingLetters: Map<string, PendingLetter>
  lastLetterAt: Map<string, number>
  copyChatEntry: (entry: ChatEntry) => ChatEntry
  globalChat: ChatEntry[]
  sceneChats: Map<string, ChatEntry[]>
  chatRestoredIds: ReadonlySet<string>
  chatPace: Map<string, number>
  chatSceneSent: Map<string, string | null>
  chatGlobalSent: Set<string>
  /** IMAGEM DO CHAT: o que cada conexão já sabe da chave do mestre. */
  imagensSent: Map<string, boolean>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  noteMessage: (note: NoteEntry) => HostMessage
  notebookMessage: (book: NoteEntry[], unread: string[]) => HostMessage
  markUnseenLetter: (playerId: string, noteId: string) => void
  rememberNote: (playerId: string, note: NoteEntry) => void
  reply: (clientId: string, msg: HostMessage) => HostResult
  /** SUSSURRO (`mesaAoVivoNaSessao.ts`): a história segue o caminho do Global, e a lista do mestre vai com o chat dele. */
  historiaDoSussurro: MesaAoVivoNaSessao['historiaDoSussurro']
  sussurrosDoMestre: MesaAoVivoNaSessao['sussurrosDoMestre']
  sussurrarImagemAoMestre: MesaAoVivoNaSessao['sussurrarImagemAoMestre']
  /** A NARRAÇÃO NA TELA (`narracaoNaSessao.ts`): em quantas telas cada fala do Narrador subiu. */
  narracao: NarracaoNaSessao
}

export function criarCorreioEChatNaSessao(ctx: ContextoDoCorreioEChat) {
  const { now, randomId, players, byClient, notebooks, pendingLetters, lastLetterAt, copyChatEntry, globalChat, sceneChats, chatRestoredIds, chatPace, chatSceneSent, chatGlobalSent, imagensSent, statusOf, sceneFor, noteMessage, notebookMessage, markUnseenLetter, rememberNote, reply, historiaDoSussurro, sussurrosDoMestre, sussurrarImagemAoMestre, narracao } = ctx

  /** "Jogadores podem mandar imagem". `null` = esta mesa não tem imagem no chat, e ninguém fica sabendo dela. */
  let jogadoresMandamImagem: boolean | null = null

  /**
   * CORREIO — a quem posso escrever: todo mundo na sala menos ele, só pelo
   * nome (quem joga em outra cena, quem aguarda e quem caiu também: o bilhete
   * espera no caderno). Quem aguarda sem ficha não tem personagem que escreva.
   */
  function handleLetterPeers(clientId: string): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const names = statusOf(playerId) === 'playing' ? [...players.values()].filter((other) => other.playerId !== playerId).map((other) => other.name) : []
    return reply(clientId, { type: 'letter.peers', names: names.sort((a, b) => a.localeCompare(b)) })
  }

  /**
   * CORREIO — o bilhete vai ao MESTRE, não ao colega: sai daqui como
   * `letter` do resultado, e o remetente só lê que saiu. Recusa (para si,
   * nome que não está na sala, remetente sem ficha) volta como `ok: false`
   * sem motivo; os tetos de intervalo e de pendentes dizem o motivo, que não
   * conta nada de ninguém.
   */
  function handleLetterSend(clientId: string, msg: LetterSendMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const sender = players.get(playerId)
    const target = [...players.values()].find((other) => other.name === msg.to && other.playerId !== playerId)
    if (sender === undefined || target === undefined || statusOf(playerId) !== 'playing') {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false })
    }
    const at = now()
    const last = lastLetterAt.get(playerId)
    if (last !== undefined && at - last < LETTER_SEND_MIN_INTERVAL_MS) {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false, reason: 'too_soon' })
    }
    const waiting = [...pendingLetters.values()].filter((letter) => letter.fromPlayerId === playerId).length
    if (waiting >= LETTER_PENDING_MAX_PER_PLAYER) {
      return reply(clientId, { type: 'letter.send.result', to: msg.to, ok: false, reason: 'full' })
    }
    lastLetterAt.set(playerId, at)
    const letter: LetterRequest = { letterId: randomId(), fromName: sender.name, toName: target.name, via: msg.via, text: msg.text }
    pendingLetters.set(letter.letterId, { ...letter, fromPlayerId: playerId, toPlayerId: target.playerId })
    return { ...reply(clientId, { type: 'letter.send.result', to: msg.to, ok: true }), letter }
  }

  /** A chave da cena em que o chat de `playerId` fala: `null` = sem cena (aguardando, ou sem ficha em cena nenhuma). */
  const chatSceneOf = (playerId: string, world: HostWorld): string | null => {
    if (statusOf(playerId) !== 'playing') return null
    const scene = sceneFor(playerId, world)
    return scene === null ? null : sceneKey(scene)
  }

  /**
   * A cópia da linha que vai para `playerId`: a guardada nunca é o objeto que
   * sai, e cada um só fica sabendo da própria menção (quem mais foi marcado, e
   * o `@mestre`, não chega a jogador). Um jogador chamado "mestre" não é
   * marcado pelo `@mestre`: no empate o nome é do mestre (`findMentions`).
   */
  const chatEntryFor = (entry: ChatEntry, playerId: string): ChatEntry => {
    const name = players.get(playerId)?.name
    if (name === undefined || name.toLowerCase() === CHAT_MASTER_MENTION || !entry.mentions.includes(name)) return { ...entry, mentions: [] }
    return { ...entry, mentions: [name] }
  }

  const sceneChat = (key: string): ChatEntry[] => {
    const existing = sceneChats.get(key)
    if (existing !== undefined) return existing
    const created: ChatEntry[] = []
    sceneChats.set(key, created)
    return created
  }

  const keepChatEntry = (list: ChatEntry[], entry: ChatEntry): void => {
    list.push(entry)
    if (list.length > CHAT_HISTORY_MAX) list.splice(0, list.length - CHAT_HISTORY_MAX)
  }

  /**
   * A história de 'cena' da conexão, se a cena dela mudou desde a última que
   * recebeu (entrou, trocou de cena, "Olhar por…", perdeu a ficha) e se isso
   * muda o que ele vê: a lista nova tem linha, ou a dele tinha (a nova, vazia,
   * a apaga). Sem cena, a lista vem vazia. A chave da cena fica aqui: sai só 'cena'.
   */
  const chatSceneUpdate = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    const key = chatSceneOf(playerId, world)
    // `undefined` = conexão nova, que o `welcome` começou vazia: nunca é igual à cena de agora.
    const sent = chatSceneSent.get(clientId)
    if (sent === key) return []
    chatSceneSent.set(clientId, key)
    const messages = key === null ? [] : (sceneChats.get(key) ?? [])
    // A lista guardada nunca esvazia: a cena de antes sem linha é a lista dele vazia.
    const previous = sent === undefined || sent === null ? undefined : sceneChats.get(sent)
    const shown = previous === undefined ? 0 : previous.length
    if (messages.length === 0 && shown === 0) return []
    return [{ clientId, msg: { type: 'chat.history', channel: 'cena', messages: messages.map((entry) => chatEntryFor(entry, playerId)) } }]
  }

  const syncChatScenes = (world: HostWorld): Outbound[] =>
    [...byClient].flatMap(([clientId, playerId]) => chatSceneUpdate(clientId, playerId, world))

  /**
   * A história do global da conexão, quando muda quem pode lê-la: ganhou a
   * ficha, a história inteira (uma vez); perdeu, a lista vazia. Quem aguarda
   * sem ficha não tem chat, e o global não chega a ele.
   */
  const chatGlobalUpdate = (clientId: string, playerId: string): Outbound[] => {
    // SUSSURRO e IMAGEM: vão junto, e antes do retorno: cada um tem a própria marca de "já mandei".
    const doSussurro = [...chaveDaImagem(clientId, playerId), ...historiaDoSussurro(clientId, playerId)]
    const seated = statusOf(playerId) === 'playing'
    if (seated === chatGlobalSent.has(clientId)) return doSussurro
    if (seated) chatGlobalSent.add(clientId)
    else chatGlobalSent.delete(clientId)
    // A lista guardada nunca esvazia: 0 linhas = ele nunca viu nenhuma.
    if (globalChat.length === 0) return doSussurro
    return [...doSussurro, { clientId, msg: { type: 'chat.history', channel: 'global', messages: seated ? globalChat.map((entry) => chatEntryFor(entry, playerId)) : [] } }]
  }

  /** Se a página pode oferecer a imagem, a quem joga com ficha e ainda não sabe. Perdeu a ficha, a próxima vez diz de novo. */
  function chaveDaImagem(clientId: string, playerId: string): Outbound[] {
    if (jogadoresMandamImagem === null || statusOf(playerId) !== 'playing') {
      imagensSent.delete(clientId)
      return []
    }
    if (imagensSent.get(clientId) === jogadoresMandamImagem) return []
    imagensSent.set(clientId, jogadoresMandamImagem)
    return [{ clientId, msg: { type: 'chat.imagem.chave', podem: jogadoresMandamImagem } }]
  }

  const syncChatGlobal = (): Outbound[] =>
    [...byClient].flatMap(([clientId, playerId]) => chatGlobalUpdate(clientId, playerId))

  /**
   * Guarda a fala de um jogador no canal (`scene` `null` = o Global) e a leva a quem o ouve. As menções são refeitas aqui: só
   * vale o `@Nome` que está no texto e é de um jogador que ouve o canal (ou o mestre). `declaradas` = as que a página disse.
   */
  function publicarDoJogador(playerId: string, from: string, scene: string | null, fala: { text: string; imagem?: ImagemDoChat }, world: HostWorld, declaradas?: readonly string[]): { outbound: Outbound[]; entry: ChatEntry } {
    const hears = (otherId: string): boolean => (scene === null ? statusOf(otherId) === 'playing' : chatSceneOf(otherId, world) === scene)
    const names = [...players.values()].filter((other) => other.playerId !== playerId && hears(other.playerId)).map((other) => other.name)
    const declared = declaradas === undefined ? null : new Set(declaradas.map((name) => name.toLowerCase()))
    const mentions = findMentions(fala.text, [...names, CHAT_MASTER_MENTION]).filter((name) => declared === null || declared.has(name.toLowerCase()))
    // O mundo pode já ter mudado sem o broadcast ter saído (a ponte o agenda):
    // quem ganhou a ficha recebe a história do global, e quem trocou de cena
    // a da nova, ANTES da linha nova.
    const outbound: Outbound[] = [...syncChatGlobal(), ...syncChatScenes(world)]
    const entry: ChatEntry = { id: randomId(), at: now(), from, text: fala.text, mentions, ...(fala.imagem === undefined ? {} : { imagem: fala.imagem }) }
    keepChatEntry(scene === null ? globalChat : sceneChat(scene), entry)
    const channel: ChatChannel = scene === null ? 'global' : 'cena'
    for (const [otherClient, otherId] of byClient) {
      if (hears(otherId)) outbound.push({ clientId: otherClient, msg: { type: 'chat.msg', channel, msg: chatEntryFor(entry, otherId) } })
    }
    return { outbound, entry }
  }

  /**
   * CHAT DOS JOGADORES. 'cena' chega a quem tem a ficha na mesma cena que
   * quem fala; 'global', a quem joga com ficha, em qualquer cena. Quem
   * aguarda sem ficha não tem chat: o que ele manda volta `not_seated`. O
   * texto já vem limpo do `parsePlayerMessage`; das menções, só valem as que
   * o cliente declarou, e cada um recebe só a sua. A rajada é por jogador.
   */
  function handleChatSend(clientId: string, msg: ChatSendMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    const sender = playerId === undefined ? undefined : players.get(playerId)
    if (playerId === undefined || sender === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const refuse = (reason: ChatSendRefusal): HostResult =>
      reply(clientId, { type: 'chat.send.result', reqId: msg.reqId, ok: false, reason })
    // Sem ficha não há chat, em canal nenhum (nem gasta a vez do ritmo).
    if (statusOf(playerId) !== 'playing') return refuse('not_seated')
    // `null` = o canal é o global.
    const scene = msg.channel === 'global' ? null : chatSceneOf(playerId, world)
    if (msg.channel === 'cena' && scene === null) return refuse('no_scene')
    const at = now()
    const pace = takeChatTurn(chatPace.get(playerId), at)
    if (pace === null) return refuse('too_soon')
    chatPace.set(playerId, pace)
    const { outbound, entry } = publicarDoJogador(playerId, sender.name, scene, { text: msg.text }, world, msg.mentions)
    outbound.push({ clientId, msg: { type: 'chat.send.result', reqId: msg.reqId, ok: true } })
    return { outbound, chatChanged: true, chatAppended: { sceneKey: scene, entry: copyChatEntry(entry) } }
  }

  /**
   * CHAT, a fala do mestre (fatia D), a todo jogador com ficha, com
   * `fromMaster`. O texto passa pela mesma limpeza e pelo mesmo teto do
   * jogador; as menções são achadas aqui, entre quem ouve. Sem ritmo: quem
   * escreve é a pessoa no próprio app, não uma conexão da rede.
   * `opcoes` (22/12/2026, item 41): `npc` põe o nome do personagem na linha, e `cena` a deixa só em quem está naquela
   * cena, na conversa dela, esteja ela aberta no mapa ou não (23/12/2026). Cena vazia vale: a linha fica na conversa, e
   * quem chegar depois a lê. O nome vem escrito pela tela: a sessão nunca sabe de que ficha ele saiu.
   * `narrador` e `naTela` (26/12/2026): a fala do Narrador sobe na tela de quem a recebe agora. O `tela` vai no envelope, e
   * a linha guardada não o tem; a imagem sem legenda não tem o que subir.
   * `abrirImagem` (28/12/2026): do mesmo jeito, a imagem sobe grande na tela de quem recebe a linha agora.
   */
  function masterChatSend(raw: string, opcoes?: OpcoesDaFalaNaSessao): HostResult & { sent: boolean } {
    const legenda = cleanChatText(raw)
    const foto = opcoes?.imagem
    if ((legenda === '' && foto === undefined) || legenda.length > CHAT_TEXT_MAX_LENGTH) return { outbound: [], sent: false }
    const { text, imagem } = foto === undefined ? { text: legenda, imagem: undefined } : textoDaImagem(legenda, foto)
    const npc = opcoes?.npc === undefined ? undefined : cleanPlayerName(opcoes.npc)
    // Nome que não vale não vira fala do mestre: ela sairia com a voz errada.
    if (npc !== undefined && !isRoomName(npc)) return { outbound: [], sent: false }
    const narrador = opcoes?.narrador === true && npc === undefined
    const tela = narrador && legenda !== '' ? opcoes.naTela : undefined
    const abrir = imagem === undefined ? undefined : opcoes?.abrirImagem
    const world = opcoes?.cena === undefined ? null : toWorld(opcoes.cena.mundo)
    // `null` = o Global.
    const scene = opcoes?.cena?.key ?? null
    // A cena que saiu da aventura não vira fala no Global: o segredo iria para a mesa inteira.
    if (world !== null && !allScenes(world).some((candidata) => sceneKey(candidata) === scene)) return { outbound: [], sent: false }
    const hears = (playerId: string): boolean => (world === null ? statusOf(playerId) === 'playing' : chatSceneOf(playerId, world) === scene)
    const mentions = findMentions(text, [...players.values()].filter((other) => hears(other.playerId)).map((other) => other.name))
    // Quem ganhou a ficha, ou trocou de cena, desde o último broadcast recebe a história ANTES da linha nova.
    const outbound: Outbound[] = [...syncChatGlobal(), ...(world === null ? [] : syncChatScenes(world))]
    const entry: ChatEntry = { id: randomId(), at: now(), from: CHAT_MASTER_NAME, text, mentions, fromMaster: true, ...(npc === undefined ? {} : { npc }), ...(narrador ? { narrador } : {}), ...(imagem === undefined ? {} : { imagem }) }
    keepChatEntry(scene === null ? globalChat : sceneChat(scene), entry)
    const channel: ChatChannel = scene === null ? 'global' : 'cena'
    const ouvem = [...byClient].filter(([, otherId]) => hears(otherId))
    for (const [otherClient, otherId] of ouvem) outbound.push({ clientId: otherClient, msg: { type: 'chat.msg', channel, msg: chatEntryFor(entry, otherId), ...(tela === undefined ? {} : { tela }), ...(abrir === undefined ? {} : { abrir }) } })
    if (tela !== undefined) narracao.anotarNaTela(entry.id, ouvem.map(([, otherId]) => otherId))
    return { outbound, chatChanged: true, chatAppended: { sceneKey: scene, entry: copyChatEntry(entry) }, sent: true }
  }

  /**
   * CHAT: o mestre apaga a linha `id` do Global (`sceneKey` `null`) ou da cena
   * `sceneKey`. Ela sai da história (quem chega depois não a recebe) e da tela
   * de quem tem aquela lista agora (`chat.delete`): no Global, quem recebeu a
   * história dele; na cena, quem tem a história DESSA cena — a conexão que
   * trocou de cena e ainda não recebeu a nova continua com a velha na tela.
   * Linha que não existe (já apagada, caiu pelo teto): nada.
   */
  function masterChatDelete(key: string | null, id: string): HostResult & { deleted: boolean; imagem?: ImagemDoChat } {
    const list = key === null ? globalChat : sceneChats.get(key)
    const index = list === undefined ? -1 : list.findIndex((entry) => entry.id === id)
    if (list === undefined || index < 0) return { outbound: [], deleted: false }
    const [{ imagem }] = list.splice(index, 1)
    narracao.esquecerNarracao(id)
    const channel: ChatChannel = key === null ? 'global' : 'cena'
    const outbound: Outbound[] = []
    for (const clientId of byClient.keys()) {
      const shows = key === null ? chatGlobalSent.has(clientId) : chatSceneSent.get(clientId) === key
      if (shows) outbound.push({ clientId, msg: { type: 'chat.delete', channel, id } })
    }
    return { outbound, chatChanged: true, deleted: true, ...(imagem === undefined ? {} : { imagem }) }
  }

  /** O que o mestre lê: cópias, para a tela dele nunca segurar a lista viva da sessão. */
  function masterChat(source: HostMapSource): MasterChatState {
    const scenes = allScenes(toWorld(source))
    const copy = (list: readonly ChatEntry[]): ChatEntry[] => list.map(copyChatEntry)
    const sussurros = sussurrosDoMestre()
    const naTela = narracao.narracoesNoMestre()
    return {
      global: copy(globalChat),
      scenes: [...sceneChats]
        .filter(([, list]) => list.length > 0)
        .map(([key, list]) => ({ key, name: scenes.find((scene) => sceneKey(scene) === key)?.name ?? null, messages: copy(list) })),
      ...(sussurros.length > 0 ? { sussurros } : {}),
      ...(naTela.size > 0 ? { naTela } : {}),
      ...(chatRestoredIds.size > 0 ? { restoredIds: chatRestoredIds } : {}),
    }
  }

  const metodosDaImagem: Pick<HostSession, 'destinoDaImagem' | 'postarImagemDoJogador' | 'definirImagensDosJogadores'> = {
    destinoDaImagem(playerId, destino, source) {
      if (!players.has(playerId) || statusOf(playerId) !== 'playing') return { recusa: 'sem_ficha' }
      if (destino !== 'cena') return { sceneKey: null }
      const sceneKeyDele = chatSceneOf(playerId, toWorld(source))
      return sceneKeyDele === null ? { recusa: 'sem_cena' } : { sceneKey: sceneKeyDele }
    },

    postarImagemDoJogador(playerId, { destino, sceneKey: aCena, legenda, imagem: foto }, source) {
      const world = toWorld(source)
      const sender = players.get(playerId)
      if (sender === undefined || statusOf(playerId) !== 'playing') return { outbound: [], recusa: 'sem_ficha' }
      if (destino === 'mestre') return sussurrarImagemAoMestre(playerId, sender.name, legenda, foto)
      // A legenda e a foto eram para quem estava com ele: a cena nova não as recebe.
      if (destino === 'cena' && (aCena === null || chatSceneOf(playerId, world) !== aCena)) return { outbound: [], recusa: 'mudou_de_cena' }
      const scene = destino === 'cena' ? aCena : null
      const { outbound, entry } = publicarDoJogador(playerId, sender.name, scene, textoDaImagem(legenda, foto), world)
      return { outbound, chatChanged: true, chatAppended: { sceneKey: scene, entry: copyChatEntry(entry) } }
    },

    definirImagensDosJogadores(podem) {
      jogadoresMandamImagem = podem
      return { outbound: [...byClient].flatMap(([clientId, playerId]) => chaveDaImagem(clientId, playerId)) }
    },
  }

  const metodosDoCorreio: Pick<HostSession, 'deliverLetter' | 'interceptLetter' | 'isLetterPending'> = {

    deliverLetter(letterId) {
      const letter = pendingLetters.get(letterId)
      if (letter === undefined) return { outbound: [] }
      pendingLetters.delete(letterId)
      const record = players.get(letter.toPlayerId)
      if (record === undefined) return { outbound: [] }
      // Só o que o destinatário pode ler: nome de quem escreveu, meio, texto e hora. Nada de cena.
      const note: NoteEntry = { id: randomId(), text: letter.text, at: now(), from: letter.fromName, via: letter.via }
      rememberNote(letter.toPlayerId, note)
      if (record.clientId === null) {
        // Fora do ar: o caderno da volta marca o bilhete como não lido.
        markUnseenLetter(letter.toPlayerId, note.id)
        return { outbound: [] }
      }
      if (statusOf(letter.toPlayerId) === 'playing') return reply(record.clientId, noteMessage(note))
      // Aguardando não tem cartão na tela; o caderno vale também aguardando, e acende o não lido.
      // A tela de espera não mostra o Caderno: se a página recarregar antes da ficha, a volta marca de novo.
      markUnseenLetter(letter.toPlayerId, note.id)
      return reply(record.clientId, notebookMessage(notebooks.get(letter.toPlayerId) ?? [], [note.id]))
    },

    interceptLetter(letterId) {
      pendingLetters.delete(letterId)
      return { outbound: [] }
    },

    isLetterPending(letterId) {
      return pendingLetters.has(letterId)
    },
  }

  return { handleLetterPeers, handleLetterSend, chatSceneUpdate, syncChatScenes, chatGlobalUpdate, syncChatGlobal, handleChatSend, masterChatSend, masterChatDelete, masterChat, metodosDoCorreio, metodosDaImagem }
}
