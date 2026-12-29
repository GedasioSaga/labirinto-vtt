import { TEXTO_DA_FICHA_RECUSADA } from '../net/protocolo/fichaRecusada'
import type { ItemNotice } from './playerConnection'
import { itemGivenText } from './tokenCard'

const ESPERE_E_TENTE_DE_NOVO = 'Espere um instante e tente de novo'

/**
 * O que o jogador lê em cada passo do "Pegar" e do "Dar item". O pino livre
 * não fala em mestre: ninguém está decidindo. Nenhum texto diz onde o item
 * está nem de que cena é — quem pediu já sabe.
 */
export function itemNoticeText(notice: ItemNotice): string {
  switch (notice.phase) {
    case 'sent':
      return notice.direct ? 'Pegando…' : 'Pedido enviado ao mestre'
    case 'taken':
      return `${notice.nome} está com você`
    case 'denied':
      return 'O mestre disse não'
    case 'rejected':
      if (notice.reason === 'ficha_recusada') return TEXTO_DA_FICHA_RECUSADA
      if (notice.reason === 'far') return 'Chegue mais perto para pegar'
      if (notice.reason === 'pending') return 'Seu pedido ainda espera o mestre'
      return 'Não dá para pegar isso agora'
    case 'give_rejected':
      if (notice.reason === 'ficha_recusada') return TEXTO_DA_FICHA_RECUSADA
      // Ficou da F3 dos itens: só depois de um reenvio que também chegou cedo demais (`dar.devagar`).
      if (notice.reason === 'devagar') return ESPERE_E_TENTE_DE_NOVO
      return notice.reason === 'far' ? 'Chegue mais perto para dar' : 'Não dá para dar isso agora'
    case 'coins_rejected':
      if (notice.reason === 'ficha_recusada') return TEXTO_DA_FICHA_RECUSADA
      if (notice.reason === 'devagar') return ESPERE_E_TENTE_DE_NOVO
      if (notice.reason === 'far') return 'Chegue mais perto para pagar'
      if (notice.reason === 'short') return 'A sua ficha ao lado dele não tem tantas moedas'
      return 'Não dá para pagar a essa ficha'
    case 'given':
      // "Você deu Faca a Bruno" / "Ana pagou 3 moedas a você" (decisão 8 do mestre).
      return itemGivenText(notice)
    // N1 da troca com NPC (02/12): o mestre aprova antes.
    case 'npc_pedido':
      return `Pedido enviado ao mestre: ${notice.oQue} para ${notice.quem}`
    case 'npc_aceito':
      return `O mestre aceitou: ${notice.oQue} foi para ${notice.quem}`
    case 'npc_recusado':
      return `O mestre recusou: ${notice.motivo}`
    case 'npc_invalido':
      return notice.motivo
    // N2 (02/12): o mestre entregou pelo NPC. "Hector 2 te entregou Barra de Ouro ×2" / "Hector 2 te pagou 3 moedas".
    case 'npc_entregou':
      return `${notice.quem} te ${notice.verbo} ${notice.oQue}`
  }
}
