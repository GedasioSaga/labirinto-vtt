/**
 * A IMAGEM DO CHAT na ponte do mestre (23/12/2026). O que o jogador manda chega em pedaços e fica fora da sessão, como os sons
 * e a campanha, até virar imagem: aqui se conferem a chave do mestre, o destino, o ritmo, o peso e os bytes, e a oficina a
 * desenha de novo, uma por vez. Só então a sessão recebe a linha, já com a referência da mídia. Nada do que o jogador mandou
 * vai ao disco nem a outra página: o que sai é sempre o desenho novo.
 *
 * A imagem é do JOGADOR, não da conexão: a internet que cai no meio continua de onde parou na conexão nova.
 */
import { ErroDaImagem, type ImagemReduzida } from '../../lib/imagem/oficinaDaImagemDoChat'
import { dosPedacos } from '../../lib/imagem/pedacosDaImagem'
import { ENVIO_MAX_BYTES, recusaDosBytes, vezDaImagem, type DestinoDaImagem, type ImagemDoChat, type RecusaDaImagem } from '../../regras/imagemDoChat'
import { soNarracao, type ComNarracao } from '../../regras/narracao'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { lerImagemDoJogador, type ImagemDoChatHostMessage } from '../protocoloDaImagemDoChat'

/** Abrir, reduzir, guardar e soltar: o app liga no canvas e no disco; o teste, num de mentira. */
export interface ImagensDaMesa {
  /** "Jogadores podem mandar imagem". */
  jogadoresPodem: () => boolean
  reduzir: (bytes: Blob) => Promise<ImagemReduzida>
  guardar: (imagem: ImagemReduzida, sussurro: boolean) => Promise<ImagemDoChat>
  soltar: (imagem: ImagemDoChat, sussurro: boolean) => Promise<void>
  /** A chave mudou: a página do jogador mostra ou tira o botão. */
  aoMudarAChave: (avisar: () => void) => () => void
  soltarSussurros: () => Promise<void>
}

export interface ContextoDaImagemDoChat {
  /** Ausente = esta mesa não tem imagem no chat (a Visão de jogador, o teste): a página nem oferece. */
  imagens: ImagensDaMesa | undefined
  lerSessao: () => HostSession | null
  world: () => HostWorld
  now: () => number
  dispatch: (result: HostResult) => Promise<void>
  persistChatLine: (result: HostResult) => void
  notifyMasterChat: () => void
  reportError: (context: string, error: unknown) => void
}

/** Para onde o mestre manda: a voz e a cena da fala dele, ou o sussurro a um jogador. */
export type AlvoDaImagemDoMestre = ({ npc?: string; cena?: string } | { sussurroA: string }) & ComNarracao

export interface ImagemDoChatNaPonte {
  /** A mensagem `chat.imagem.*` de quem ENTROU, ainda crua. */
  receberImagemDoChat: (clientId: string, crua: Record<string, unknown>) => void
  /** O mestre manda. `null` = saiu. */
  mandarImagemDoMestre: (imagem: ImagemReduzida, legenda: string, alvo: AlvoDaImagemDoMestre) => Promise<RecusaDaImagem | null>
  /** A linha com imagem saiu da conversa: os arquivos dela saem do disco. */
  soltarImagem: (imagem: ImagemDoChat | undefined, sussurro: boolean) => void
  /** Sala aberta: a chave de agora vai para a sessão. */
  comecarImagens: () => void
  esquecerImagens: () => void
}

/** Uma imagem a caminho. */
interface Recebendo {
  reqId: string
  destino: DestinoDaImagem
  /** A cena de quem mandou, no começo: a legenda foi escrita para ela. `null` = o Global e o sussurro. */
  sceneKey: string | null
  legenda: string
  pedacos: number
  dados: string[]
}

type Resultado = Extract<ImagemDoChatHostMessage, { type: 'chat.imagem.resultado' }>

/** Quantas respostas se lembram: a página que não ouviu a resposta pergunta de novo, e a imagem não entra duas vezes. */
const RESPOSTAS_LEMBRADAS = 200
/** Imagem que não abre nem falha não segura a fila das outras. */
const PRAZO_DE_ABRIR_MS = 20_000
/** Quantas podem esperar a oficina ao mesmo tempo, na mesa inteira. */
const NA_FILA_MAX = 16
const CARACTERES_MAX = Math.ceil(ENVIO_MAX_BYTES / 3) * 4
const ASSUNTO = 'A imagem do chat'

export function criarImagemDoChatNaPonte(ctx: ContextoDaImagemDoChat): ImagemDoChatNaPonte {
  const { imagens, lerSessao, world, now, dispatch, persistChatLine, notifyMasterChat, reportError } = ctx
  const recebendo = new Map<string, Recebendo>()
  /** Na oficina: `playerId|reqId`, e se a pessoa desistiu no caminho. */
  const abrindo = new Map<string, { desistiu: boolean }>()
  const respondidas = new Map<string, Resultado>()
  const ritmos = new Map<string, number>()
  let oficina: Promise<void> = Promise.resolve()
  let soltarAChave: (() => void) | null = null

  const chaveDe = (playerId: string, reqId: string): string => `${playerId}|${reqId}`

  const mandar = (clientId: string, msg: ImagemDoChatHostMessage): void => {
    void dispatch({ outbound: [{ clientId, msg }] })
  }

  /** A resposta vai à conexão que o jogador tem AGORA; fora do ar, ele pergunta de novo quando voltar. */
  const responder = (session: HostSession, playerId: string, resposta: Resultado): void => {
    respondidas.set(chaveDe(playerId, resposta.reqId), resposta)
    if (respondidas.size > RESPOSTAS_LEMBRADAS) for (const maisVelha of [...respondidas.keys()].slice(0, respondidas.size - RESPOSTAS_LEMBRADAS)) respondidas.delete(maisVelha)
    const clientId = session.listPlayers().find((player) => player.playerId === playerId)?.clientId ?? null
    if (clientId !== null) mandar(clientId, resposta)
  }

  const recusar = (session: HostSession, playerId: string, reqId: string, recusa: RecusaDaImagem): void => responder(session, playerId, { type: 'chat.imagem.resultado', reqId, ok: false, recusa })

  const comPrazo = <T>(trabalho: Promise<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      const prazo = setTimeout(() => reject(new ErroDaImagem('estragada')), PRAZO_DE_ABRIR_MS)
      trabalho.then(resolve, reject).finally(() => clearTimeout(prazo))
    })

  /** Abre, guarda e posta. Roda na fila da oficina: uma imagem por vez, para a mesa do mestre não engasgar. */
  const abrirEPostar = async (session: HostSession, mesa: ImagensDaMesa, playerId: string, pedido: Recebendo, bytes: Blob): Promise<void> => {
    const { reqId, destino, sceneKey, legenda } = pedido
    const chave = chaveDe(playerId, reqId)
    const valeAinda = (): boolean => lerSessao() === session && abrindo.get(chave)?.desistiu === false
    let guardada: ImagemDoChat | null = null
    let recusa: RecusaDaImagem | null = null
    try {
      if (valeAinda()) guardada = await mesa.guardar(await comPrazo(mesa.reduzir(bytes)), destino === 'mestre')
    } catch (error) {
      recusa = error instanceof ErroDaImagem ? error.recusa : 'falhou'
      if (recusa === 'falhou') reportError(ASSUNTO, error)
    }
    const segue = valeAinda()
    abrindo.delete(chave)
    if (guardada !== null && segue) {
      const { recusa: daSessao, ...result } = session.postarImagemDoJogador(playerId, { destino, sceneKey, legenda, imagem: guardada }, world())
      if (daSessao === undefined) {
        await dispatch(result)
        persistChatLine(result)
        notifyMasterChat()
        responder(session, playerId, { type: 'chat.imagem.resultado', reqId, ok: true })
        return
      }
      recusa = daSessao
    }
    if (guardada !== null) soltarImagem(guardada, destino === 'mestre')
    if (segue && recusa !== null) recusar(session, playerId, reqId, recusa)
  }

  const concluir = (session: HostSession, mesa: ImagensDaMesa, playerId: string, pedido: Recebendo): void => {
    recebendo.delete(playerId)
    const bytes = dosPedacos(pedido.dados)
    const recusa = bytes === null ? 'estragada' : !mesa.jogadoresPodem() ? 'desligado' : abrindo.size >= NA_FILA_MAX ? 'falhou' : recusaDosBytes(bytes)
    if (bytes === null || recusa !== null) return recusar(session, playerId, pedido.reqId, recusa ?? 'estragada')
    abrindo.set(chaveDe(playerId, pedido.reqId), { desistiu: false })
    oficina = oficina.then(() => abrirEPostar(session, mesa, playerId, pedido, new Blob([bytes]))).catch((error: unknown) => reportError(ASSUNTO, error))
  }

  function comecar(session: HostSession, mesa: ImagensDaMesa, clientId: string, playerId: string, pedido: Omit<Recebendo, 'sceneKey' | 'dados'>): void {
    const { reqId, destino, legenda, pedacos } = pedido
    const jaRespondida = respondidas.get(chaveDe(playerId, reqId))
    if (jaRespondida !== undefined) return mandar(clientId, jaRespondida)
    // Já na oficina: a resposta vem quando ela acabar.
    if (abrindo.has(chaveDe(playerId, reqId))) return
    const aCaminho = recebendo.get(playerId)
    if (aCaminho?.reqId === reqId) return mandar(clientId, { type: 'chat.imagem.falta', reqId, n: aCaminho.dados.length })
    if (!mesa.jogadoresPodem()) return recusar(session, playerId, reqId, 'desligado')
    const lugar = session.destinoDaImagem(playerId, destino, world())
    if ('recusa' in lugar) return recusar(session, playerId, reqId, lugar.recusa)
    const vez = vezDaImagem(ritmos.get(playerId), now())
    if ('esperaMs' in vez) return responder(session, playerId, { type: 'chat.imagem.resultado', reqId, ok: false, recusa: 'ritmo', esperaMs: Math.ceil(vez.esperaMs) })
    ritmos.set(playerId, vez.ritmo)
    // Uma por vez, por jogador: a nova toma o lugar da que ficou no meio.
    recebendo.set(playerId, { reqId, destino, sceneKey: lugar.sceneKey, legenda, pedacos, dados: [] })
    mandar(clientId, { type: 'chat.imagem.falta', reqId, n: 0 })
  }

  const receberImagemDoChat = (clientId: string, crua: Record<string, unknown>): void => {
    const session = lerSessao()
    const msg = lerImagemDoJogador(crua)
    if (session === null || msg === null || imagens === undefined) return
    const playerId = session.listPlayers().find((player) => player.clientId === clientId)?.playerId
    if (playerId === undefined) return
    if (msg.type === 'chat.imagem.comeco') return comecar(session, imagens, clientId, playerId, msg)
    const aCaminho = recebendo.get(playerId)
    if (msg.type === 'chat.imagem.desistir') {
      if (aCaminho?.reqId === msg.reqId) recebendo.delete(playerId)
      const naOficina = abrindo.get(chaveDe(playerId, msg.reqId))
      if (naOficina !== undefined) naOficina.desistiu = true
      return
    }
    // Pedaço de outra imagem, repetido ou fora da vez: a página pergunta de novo com o começo.
    if (aCaminho === undefined || aCaminho.reqId !== msg.reqId || msg.n !== aCaminho.dados.length) return
    aCaminho.dados.push(msg.dados)
    if (aCaminho.dados.reduce((soma, pedaco) => soma + pedaco.length, 0) > CARACTERES_MAX) {
      recebendo.delete(playerId)
      return recusar(session, playerId, msg.reqId, 'grande')
    }
    if (aCaminho.dados.length < aCaminho.pedacos) mandar(clientId, { type: 'chat.imagem.falta', reqId: msg.reqId, n: aCaminho.dados.length })
    else concluir(session, imagens, playerId, aCaminho)
  }

  const mandarImagemDoMestre = async (imagem: ImagemReduzida, legenda: string, alvo: AlvoDaImagemDoMestre): Promise<RecusaDaImagem | null> => {
    const session = lerSessao()
    if (session === null || imagens === undefined) return 'falhou'
    let guardada: ImagemDoChat
    try {
      guardada = await imagens.guardar(imagem, 'sussurroA' in alvo)
    } catch (error) {
      reportError(ASSUNTO, error)
      return 'falhou'
    }
    // A sala pode ter fechado, ou a cena saído da aventura, enquanto o disco gravava.
    const result =
      lerSessao() !== session
        ? null
        : 'sussurroA' in alvo
          ? session.masterSussurro(alvo.sussurroA, legenda, guardada, alvo)
          : session.masterChatSend(legenda, {
              ...(alvo.npc === undefined ? {} : { npc: alvo.npc }),
              ...(alvo.cena === undefined ? {} : { cena: { key: alvo.cena, mundo: world() } }),
              ...soNarracao(alvo),
              imagem: guardada,
            })
    if (result === null || !result.sent) {
      soltarImagem(guardada, 'sussurroA' in alvo)
      return 'falhou'
    }
    void dispatch(result)
    persistChatLine(result)
    notifyMasterChat()
    return null
  }

  function soltarImagem(imagem: ImagemDoChat | undefined, sussurro: boolean): void {
    if (imagem !== undefined) imagens?.soltar(imagem, sussurro).catch((error: unknown) => reportError(ASSUNTO, error))
  }

  const dizerAChave = (): void => {
    const session = lerSessao()
    if (session !== null && imagens !== undefined) void dispatch(session.definirImagensDosJogadores(imagens.jogadoresPodem()))
  }

  const soltarSussurros = (): void => {
    imagens?.soltarSussurros().catch((error: unknown) => reportError(ASSUNTO, error))
  }

  return {
    receberImagemDoChat,
    mandarImagemDoMestre,
    soltarImagem,
    comecarImagens: () => {
      soltarSussurros()
      soltarAChave?.()
      soltarAChave = imagens?.aoMudarAChave(dizerAChave) ?? null
      dizerAChave()
    },
    esquecerImagens: () => {
      recebendo.clear()
      abrindo.clear()
      respondidas.clear()
      ritmos.clear()
      soltarAChave?.()
      soltarAChave = null
      soltarSussurros()
    },
  }
}
