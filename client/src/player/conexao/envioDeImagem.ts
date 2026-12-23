/**
 * A IMAGEM QUE A JOGADORA MANDA NO CHAT (23/12/2026): os pedaços moram aqui, um por vez, e o mestre pede o próximo
 * (`net/protocoloDaImagemDoChat.ts`). A internet caiu no meio: quando a sessão volta (a `chave` chega de novo), a página repete
 * o começo com o mesmo `reqId`, e o mestre diz de onde parou, ou que a imagem já entrou. Nada se perde nem se repete.
 */
import { CHAT_TEXT_MAX_LENGTH, cleanChatText } from '../../lib/chat'
import { emPedacos } from '../../lib/imagem/pedacosDaImagem'
import { lerImagemDoMestre, type ImagemDoChatPlayerMessage } from '../../net/protocoloDaImagemDoChat'
import type { DestinoDaImagem, RecusaDaImagem } from '../../regras/imagemDoChat'
import type { PlayerState } from './estado'

/** O envio de agora. `ok` = o mestre pôs na conversa; as outras fases que não `sending` são o motivo de não ter entrado. */
export interface EnvioDeImagem {
  reqId: string
  destino: DestinoDaImagem
  phase: 'sending' | 'ok' | RecusaDaImagem
  /** Quantos pedaços o mestre já tem, de quantos. */
  feitos: number
  pedacos: number
  /** Na recusa pelo ritmo: quanto falta para a próxima. */
  esperaMs?: number
}

/** Ausente no estado = o mestre não disse se vale mandar imagem (versão antiga): a página não oferece. */
export interface ImagensDoChatNoEstado {
  podem: boolean
  envio?: EnvioDeImagem
}

export interface PedidosDeImagem {
  /** Manda a imagem já reduzida. Uma por vez. `false` = não saiu. O andamento e a resposta vêm em `imagensDoChat.envio`. */
  mandarImagemNoChat(destino: DestinoDaImagem, legenda: string, imagem: Blob): boolean
  /** A tela já leu a resposta, ou a pessoa desistiu no meio: o envio sai do estado. */
  largarImagemDoChat(): void
}

export interface ContextoDoEnvioDeImagem {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: ImagemDoChatPlayerMessage) => boolean
}

/** O mestre calou por isto: a página pergunta de novo. Perguntar não repete a imagem, só a resposta. */
const PERGUNTAR_DE_NOVO_MS = 15_000

/** O número do envio vale entre recargas da página; sem `crypto`, que não existe na sala aberta por http. */
const novoReqId = (): string => `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export function criarEnvioDeImagem(ctx: ContextoDoEnvioDeImagem): PedidosDeImagem & { despacharImagemDoChat: (data: Record<string, unknown>) => void } {
  /** O que está indo. O estado manda: envio que saiu dele (outra pessoa entrou, "Tirar") não segue daqui. */
  let indo: { reqId: string; legenda: string; pedacos: readonly string[] } | null = null
  let relogio: ReturnType<typeof setTimeout> | undefined

  const envioVivo = (): EnvioDeImagem | null => {
    const envio = ctx.state.imagensDoChat?.envio
    return envio?.phase === 'sending' ? envio : null
  }

  const guardarEnvio = (envio: EnvioDeImagem | undefined): void => {
    const podem = ctx.state.imagensDoChat?.podem ?? false
    ctx.setState({ imagensDoChat: { podem, ...(envio === undefined ? {} : { envio }) } })
  }

  const terminar = (): void => {
    clearTimeout(relogio)
    indo = null
  }

  /** "Vem uma imagem", ou "de onde paramos?": a mesma mensagem. */
  const perguntar = (): void => {
    clearTimeout(relogio)
    const envio = envioVivo()
    if (envio === null || indo?.reqId !== envio.reqId) return
    // Fora do ar ou sem ficha, a volta da `chave` recomeça.
    if (ctx.state.status !== 'playing' || !ctx.send({ type: 'chat.imagem.comeco', reqId: envio.reqId, destino: envio.destino, legenda: indo.legenda, pedacos: indo.pedacos.length })) return
    relogio = setTimeout(perguntar, PERGUNTAR_DE_NOVO_MS)
  }

  return {
    mandarImagemNoChat(destino, legenda, imagem) {
      const limpa = cleanChatText(legenda)
      const { imagensDoChat, status } = ctx.state
      if (status !== 'playing' || imagensDoChat?.podem !== true || imagensDoChat.envio?.phase === 'sending' || limpa.length > CHAT_TEXT_MAX_LENGTH) return false
      const reqId = novoReqId()
      guardarEnvio({ reqId, destino, phase: 'sending', feitos: 0, pedacos: 1 })
      emPedacos(imagem).then(
        (pedacos) => {
          // "Tirar" chegou antes dos pedaços.
          const envio = envioVivo()
          if (envio?.reqId !== reqId) return
          indo = { reqId, legenda: limpa, pedacos }
          guardarEnvio({ ...envio, pedacos: pedacos.length })
          perguntar()
        },
        () => {
          const envio = envioVivo()
          if (envio?.reqId === reqId) guardarEnvio({ ...envio, phase: 'estragada' })
        },
      )
      return true
    },

    largarImagemDoChat() {
      const envio = ctx.state.imagensDoChat?.envio
      if (envio === undefined) return
      if (envio.phase === 'sending') ctx.send({ type: 'chat.imagem.desistir', reqId: envio.reqId })
      terminar()
      guardarEnvio(undefined)
    },

    despacharImagemDoChat(data) {
      const msg = lerImagemDoMestre(data)
      if (msg === null) return
      const envio = envioVivo()
      if (msg.type === 'chat.imagem.chave') {
        ctx.setState({ imagensDoChat: { ...ctx.state.imagensDoChat, podem: msg.podem } })
        // A sessão voltou. Com a chave desligada também pergunta: a imagem pode já ter entrado antes da queda.
        return perguntar()
      }
      if (envio === null || msg.reqId !== envio.reqId) return
      if (msg.type === 'chat.imagem.resultado') {
        terminar()
        guardarEnvio(msg.ok ? { ...envio, phase: 'ok' } : { ...envio, phase: msg.recusa, ...(msg.esperaMs === undefined ? {} : { esperaMs: msg.esperaMs }) })
        return
      }
      const dados = indo?.reqId === envio.reqId ? indo.pedacos[msg.n] : undefined
      if (dados === undefined) return
      clearTimeout(relogio)
      guardarEnvio({ ...envio, feitos: msg.n })
      if (ctx.send({ type: 'chat.imagem.pedaco', reqId: envio.reqId, n: msg.n, dados })) relogio = setTimeout(perguntar, PERGUNTAR_DE_NOVO_MS)
    },
  }
}
