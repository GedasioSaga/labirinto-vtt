import { TEXTO_DA_FICHA_RECUSADA } from '../net/protocolo/fichaRecusada'
import type { CompraNotice } from './playerConnection'

export const LONGE_DA_BANCA = 'Chegue mais perto da banca para pedir'

/**
 * LOJA COM PREÇOS: o que o jogador lê em cada passo do "Quero". A recusa do
 * host é genérica de propósito ("Não dá para pedir isso agora" vale para
 * banca sumida, mercadoria que acabou e inventada): nenhum texto diz o que
 * existe fora da vista dele, nem de que cena é a banca.
 */
export function compraNoticeText(notice: CompraNotice): string {
  switch (notice.phase) {
    case 'sent':
      return notice.noBalcao === true ? `Você pediu ${notice.nome} ao lojista` : `Pedido enviado ao mestre: ${notice.nome}`
    case 'sold':
      return `${notice.nome} está com você`
    case 'denied':
      return `${notice.noBalcao === true ? 'O lojista' : 'O mestre'} não vendeu ${notice.nome}`
    case 'far':
      return LONGE_DA_BANCA
    case 'pending':
      return 'Seu pedido ainda espera o mestre'
    case 'too_soon':
      return 'Espere um instante antes de pedir de novo'
    case 'unavailable':
      return 'Não dá para pedir isso agora'
    case 'no_coins':
      return `Faltam moedas para ${notice.nome}`
    case 'ficha_recusada':
      return TEXTO_DA_FICHA_RECUSADA
  }
}
