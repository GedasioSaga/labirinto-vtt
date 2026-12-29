/** O leitor das mensagens do mestre sobre itens, compras, mochila, trocas, moedas e alavanca. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import { ehRefDeMidia } from '../../lib/midia'
import {
  COINS_GIVE_REJECTIONS,
  ITEM_GIVE_REJECTIONS,
  ITEM_USAR_MOTIVO_MAX,
  PIN_LEVER_REJECTIONS,
  PIN_TAKE_REJECTIONS,
  PIN_BUY_REJECTIONS,
  parseItemGivenMessage,
} from '../../net/protocol'
import { motivoNaTela } from '../../net/protocolo/fichaRecusada'
import { parseMochilaResultado } from '../../net/protocoloDaMochila'
import { MOTIVO_PADRAO_DA_RECUSA, parseTrocaEntregue, parseTrocaResultado } from '../../net/protocoloDaTroca'
import { parseDarDevagar, type DarDevagarMessage } from '../../net/protocoloDoDevagar'
import { lerConversaDoBalcao } from '../../net/protocoloDoBalcao'
import { comRespostaDoBalcao } from './balcao'
import { cleanItemName } from '../../lib/items'
import { cortarFrase } from '../../regras/automacao/limites'
import type { ItemNotice, CompraPhase, LeverPhase } from './itensETrocas'
import type { PlayerState } from './estado'

/** A frase que o mestre escreveu para quem acionou, aparada e no teto; torta ou vazia = a de sempre. */
function fraseDoMestre(bruta: unknown): string | undefined {
  const frase = typeof bruta === 'string' ? cortarFrase(bruta.trim()) : ''
  return frase === '' ? undefined : frase
}

/** O que criarDespachoDosItens usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDosItens {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  nextNoticeId: number
  readonly usosPendentes: Map<string, (motivo: string | null) => void>
  readonly pedidosDaMochila: Map<string, (motivo: string | null) => void>
  readonly pedidosDaTroca: Map<string, (motivo: string | null) => void>
  readonly receberDarDevagar: (arg0: DarDevagarMessage) => void
  readonly showItemNotice: (notice: ItemNotice, depois?: ItemNotice) => void
  readonly answerCompra: (phase: Exclude<CompraPhase, 'sent'>, nome?: string) => void
  readonly receiveTrade: (data: unknown) => void
  readonly showLeverNotice: (phase: LeverPhase, frase?: string) => void
}

export function criarDespachoDosItens(ctx: ContextoDoDespachoDosItens) {
  /** As mensagens do mestre sobre itens, compras, mochila, trocas, moedas e alavanca. */
  function despacharItensETrocas(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'pin.take.answer': {
        if (ctx.state.status !== 'playing') return
        if (data.answer === 'denied') {
          ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'denied' })
          return
        }
        // O nome vai para a tela: só texto, aparado e no teto.
        if (data.answer !== 'taken' || typeof data.nome !== 'string') return
        const nome = cleanItemName(data.nome)
        if (nome === '') return
        // A miniatura só pela referência de mídia (a rota da sala serve só a pasta da mídia); o resto é ignorado.
        ctx.showItemNotice(ehRefDeMidia(data.imagem) ? { id: ctx.nextNoticeId++, phase: 'taken', nome, imagem: data.imagem } : { id: ctx.nextNoticeId++, phase: 'taken', nome })
        return
      }
      case 'pin.take.rejected': {
        if (ctx.state.status !== 'playing') return
        const reason = PIN_TAKE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'rejected', reason: motivoNaTela(data, reason) })
        return
      }
      case 'pin.buy.answer': {
        if (ctx.state.status !== 'playing') return
        if (data.answer === 'denied') {
          ctx.answerCompra('denied')
          return
        }
        // O nome vai para a tela: só texto, aparado e no teto.
        if (data.answer !== 'sold' || typeof data.nome !== 'string') return
        const nome = cleanItemName(data.nome)
        if (nome === '') return
        ctx.answerCompra('sold', nome)
        return
      }
      case 'pin.buy.rejected': {
        if (ctx.state.status !== 'playing') return
        const reason = PIN_BUY_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        ctx.answerCompra(motivoNaTela(data, reason))
        return
      }
      case 'balcao.conversa': {
        const conversa = lerConversaDoBalcao(data)
        if (ctx.state.status === 'playing' && conversa !== null) ctx.setState({ balcao: comRespostaDoBalcao(ctx.state.balcao, conversa) })
        return
      }
      case 'item.usar.result': {
        const responder = typeof data.reqId === 'string' ? ctx.usosPendentes.get(data.reqId) : undefined
        if (responder === undefined || typeof data.reqId !== 'string') return
        ctx.usosPendentes.delete(data.reqId)
        responder(data.ok === true ? null : typeof data.motivo === 'string' ? data.motivo.slice(0, ITEM_USAR_MOTIVO_MAX) : 'O mestre recusou')
        return
      }
      case 'mochila.resultado': {
        const resultado = parseMochilaResultado(data)
        const responder = resultado === null ? undefined : ctx.pedidosDaMochila.get(resultado.reqId)
        if (resultado === null || responder === undefined) return
        ctx.pedidosDaMochila.delete(resultado.reqId)
        responder(resultado.ok ? null : (resultado.motivo ?? 'O mestre recusou'))
        return
      }
      case 'troca.resultado': {
        // N1 da troca com NPC: a primeira resposta acaba a espera do pedido; a do mestre vem depois, no aviso.
        const resultado = parseTrocaResultado(data)
        if (resultado === null || ctx.state.status !== 'playing') return
        const oQue = resultado.oQue ?? 'o item'
        const quem = resultado.quem ?? 'o NPC'
        const motivo = resultado.motivo ?? MOTIVO_PADRAO_DA_RECUSA
        const notice: ItemNotice =
          resultado.estado === 'aguarda'
            ? { id: ctx.nextNoticeId++, phase: 'npc_pedido', oQue, quem }
            : resultado.estado === 'aceito'
              ? { id: ctx.nextNoticeId++, phase: 'npc_aceito', oQue, quem }
              : resultado.estado === 'recusado'
                ? { id: ctx.nextNoticeId++, phase: 'npc_recusado', motivo }
                : { id: ctx.nextNoticeId++, phase: 'npc_invalido', motivo }
        ctx.showItemNotice(notice)
        const responder = ctx.pedidosDaTroca.get(resultado.reqId)
        if (responder !== undefined && (resultado.estado === 'aguarda' || resultado.estado === 'invalido')) {
          ctx.pedidosDaTroca.delete(resultado.reqId)
          responder(resultado.estado === 'aguarda' ? null : motivo)
        }
        return
      }
      case 'troca.entregue': {
        // N2: "Hector 2 te entregou …", no lugar do aviso do item pego (com a miniatura).
        const entregue = parseTrocaEntregue(data)
        if (entregue === null || ctx.state.status !== 'playing') return
        const espera = ctx.state.item?.phase === 'sent' || ctx.state.item?.phase === 'npc_pedido' ? ctx.state.item : undefined
        const { type: _tipo, ...aviso } = entregue
        ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'npc_entregou', ...aviso }, espera)
        return
      }
      case 'dar.devagar': {
        const devagar = parseDarDevagar(data)
        if (devagar !== null && ctx.state.status === 'playing') ctx.receberDarDevagar(devagar)
        return
      }
      case 'item.give.rejected': {
        if (ctx.state.status !== 'playing') return
        const reason = ITEM_GIVE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'give_rejected', reason: motivoNaTela(data, reason) })
        return
      }
      case 'coins.give.rejected': {
        if (ctx.state.status !== 'playing') return
        const reason = COINS_GIVE_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'coins_rejected', reason: motivoNaTela(data, reason) })
        return
      }
      case 'item.given': {
        // DAR ITEM (decisão 8): "Você deu Faca a Bruno" a quem deu, "Ana deu Faca a você" a quem recebeu.
        if (ctx.state.status !== 'playing') return
        const msg = parseItemGivenMessage(data)
        if (msg === null) return
        // Um "Pegar" esperando o mestre volta à tela quando o aviso some: a espera continua no host.
        const espera = ctx.state.item?.phase === 'sent' ? ctx.state.item : undefined
        ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: 'given', papel: msg.papel, verbo: msg.verbo, oQue: msg.oQue, quem: msg.quem }, espera)
        return
      }
      case 'trade.offer':
      case 'trade.closed':
        ctx.receiveTrade(data)
        return
      case 'pin.lever.answer': {
        if (ctx.state.status !== 'playing' || data.answer !== 'pulled') return
        // O ECO DO MECANISMO: a frase do mestre no lugar do "Você puxou a alavanca".
        ctx.showLeverNotice('pulled', fraseDoMestre(data.frase))
        return
      }
      case 'pin.lever.rejected': {
        if (ctx.state.status !== 'playing') return
        const reason = PIN_LEVER_REJECTIONS.find((r) => r === data.reason)
        if (reason === undefined) return
        // A frase do acionável emperrado (automação, fatia e): só na `stuck`.
        ctx.showLeverNotice(reason, reason === 'stuck' ? fraseDoMestre(data.frase) : undefined)
        return
      }
    }
  }

  return { despacharItensETrocas }
}
