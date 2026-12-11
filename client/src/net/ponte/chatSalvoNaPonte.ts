/**
 * O chat da mesa na ponte: a tela do mestre relê os canais
 * (`notifyMasterChat`), cada linha nova vai para o fim do arquivo do canal
 * (`persistChatLine`; gravar nunca derruba o chat, e a recusa do disco vira um
 * aviso só por sala) e a conversa guardada volta ao abrir a sala
 * (`loadSavedChat`). Saiu do `createHostBridge` (Fase 3).
 */
import type { ChatHistory } from '../../lib/chatStore'
import type { ToastSink } from '../avisosDaPonte'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import { CHAT_LOAD_FAILED_TEXT, CHAT_SAVE_FAILED_TEXT } from './textosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O que o chat lê da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDoChatSalvo {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
}

export function criarChatSalvoNaPonte(ctx: ContextoDoChatSalvo) {
  const { deps, toastSink, lerSessao, world } = ctx

  /** CHAT: a tela do mestre relê os canais (a sessão só avisa quando um mudou). */
  const notifyMasterChat = () => {
    const session = lerSessao()
    if (session !== null) deps.onMasterChatChange?.(session.masterChat(world()))
  }

  // CHAT SALVO: a recusa do disco já virou aviso nesta sala (um só, não um por fala).
  let chatSaveWarned = false
  /** Grava sem nunca derrubar o chat: erro, síncrono ou não, vira o aviso curto ao mestre. */
  const persistChat = (write: () => Promise<void> | undefined) => {
    const warn = () => {
      if (chatSaveWarned) return
      chatSaveWarned = true
      toastSink.push('error', CHAT_SAVE_FAILED_TEXT)
    }
    try {
      write()?.catch(warn)
    } catch {
      warn()
    }
  }
  /** A linha que acabou de entrar num canal vai para o fim do arquivo dele. */
  const persistChatLine = (result: HostResult) => {
    const appended = result.chatAppended
    if (appended !== undefined) persistChat(() => deps.appendChat?.(appended.sceneKey, appended.entry))
  }

  /**
   * CHAT SALVO: a conversa guardada da mesa. Disco que não deixa ler não
   * impede a sala de abrir: ela abre sem histórico, com um aviso ao mestre.
   */
  const loadSavedChat = async (): Promise<ChatHistory | undefined> => {
    if (deps.loadChat === undefined) return undefined
    try {
      return await deps.loadChat()
    } catch {
      toastSink.push('error', CHAT_LOAD_FAILED_TEXT)
      return undefined
    }
  }

  /** Sala nova: a recusa do disco volta a poder virar aviso. */
  const zerarAvisoDoChat = () => {
    chatSaveWarned = false
  }

  return { notifyMasterChat, persistChat, persistChatLine, loadSavedChat, zerarAvisoDoChat }
}
