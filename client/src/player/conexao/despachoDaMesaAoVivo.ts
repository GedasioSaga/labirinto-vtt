/**
 * A MESA AO VIVO no jogador (22/12/2026, itens 36 e 41): o `tela.puxar` e os `sussurro.*` do mestre viram estado
 * (`telaPuxada`, `sussurros`, `sussurroEnvio`). Quem leva a câmera e quem mostra a conversa são as telas.
 */
import { CHAT_HISTORY_MAX } from '../../lib/chat'
import { parseTelaPuxar } from '../../net/protocoloDaPuxada'
import { parseSussurroHostMessage, type RecusaDoSussurro, type SussurroHostMessage } from '../../net/protocoloDoSussurro'
import { semNarracao } from '../narracao/filaDaNarracao'
import type { PlayerState } from './estado'
import { aImagemAbre, semAImagem } from './imagemMostrada'
import { aFraseSobe } from './narracaoNaConexao'

/** O último ponto a que o mestre puxou a tela. `id` novo = puxou de novo, mesmo no mesmo lugar. */
export interface TelaPuxada {
  id: string
  x: number
  y: number
  casas?: number
}

/** O último sussurro mandado e a resposta do host. */
export interface SussurroEnvio {
  reqId: string
  phase: 'sending' | 'sent' | 'failed' | RecusaDoSussurro
}

export interface ContextoDoDespachoDaMesaAoVivo {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDaMesaAoVivo(ctx: ContextoDoDespachoDaMesaAoVivo): { despacharMesaAoVivo: (data: Record<string, unknown>) => void } {
  function receberSussurro(msg: SussurroHostMessage): void {
    switch (msg.type) {
      case 'sussurro.msg': {
        const tenho = ctx.state.sussurros ?? []
        // A mesma linha duas vezes (a história e a mensagem se cruzaram) aparece uma vez só, e não conta de novo.
        if (tenho.some((linha) => linha.id === msg.msg.id)) return
        const sussurros = [...tenho, msg.msg].slice(-CHAT_HISTORY_MAX)
        const { id, text, imagem, de, meu } = msg.msg
        const naTela = { ...aFraseSobe(ctx.state, msg.tela, { id, texto: text, soParaEla: true }), ...aImagemAbre(ctx.state, msg.abrir, { id, imagem, de }) }
        ctx.setState(meu === true ? { sussurros } : { sussurros, sussurrosNaoLidos: (ctx.state.sussurrosNaoLidos ?? 0) + 1, ...naTela })
        return
      }
      // A história não acende o aviso: vem a quem entra ou volta, e a volta de queda reacenderia o que ela já leu.
      case 'sussurro.historia':
        ctx.setState({ sussurros: msg.messages })
        return
      case 'sussurro.apagado': {
        const tenho = ctx.state.sussurros
        if (tenho?.some((linha) => linha.id === msg.id) !== true) return
        ctx.setState({ sussurros: tenho.filter((linha) => linha.id !== msg.id), narracoes: ctx.state.narracoes && semNarracao(ctx.state.narracoes, msg.id), ...semAImagem(ctx.state, msg.id) })
        return
      }
      case 'sussurro.resultado': {
        const envio = ctx.state.sussurroEnvio
        if (envio?.phase !== 'sending' || envio.reqId !== msg.reqId) return
        ctx.setState({ sussurroEnvio: { reqId: msg.reqId, phase: msg.ok ? 'sent' : (msg.reason ?? 'failed') } })
      }
    }
  }

  function despacharMesaAoVivo(data: Record<string, unknown>): void {
    const sussurro = parseSussurroHostMessage(data)
    if (sussurro !== null) return receberSussurro(sussurro)
    const puxada = parseTelaPuxar(data)
    if (puxada === null) return
    const { id, x, y, casas } = puxada
    ctx.setState({ telaPuxada: { id, x, y, ...(casas === undefined ? {} : { casas }) } })
  }
  return { despacharMesaAoVivo }
}
