/** Os avisos de item, troca, compra, chamado, alavanca e assento na tela do jogador. Saiu do `playerConnection.ts`, que reexporta tudo. */
import type {
  CoinsGiveRejection,
  TradeClosedResult,
  TradeOfferMessage,
  ItemGiveRejection,
  PinLeverRejection,
  PinTakeRejection,
  PinBuyRejection,
  CallReason,
  SeatClaimState,
} from '../../net/protocol'
import type { FichaRecusada } from '../../net/protocolo/fichaRecusada'

/** `devagar`: o host leu o "Dar a…"/"Pagar a…" cedo demais duas vezes (`dar.devagar`, protocoloDoDevagar.ts); não é motivo do `protocol.ts`. */
export type RecusaDoDar<Motivo> = Motivo | 'devagar' | FichaRecusada
/** O reenvio sai um pouco depois do que o host pediu: o relógio dele e o setTimeout daqui não batem ao milissegundo. */
export const FOLGA_DO_REENVIO_MS = 20
/** Um 2º `dar.devagar` do mesmo pedido só conta como "o reenvio também voltou" até esta idade do reenvio. */
export const REENVIO_DO_DAR_VALE_MS = 5_000

/**
 * Onde está o "Pegar" (ou o "Dar a…"). `sent` espera o mestre (`direct`: o
 * pino é livre, ninguém decide); `taken` leva o nome do que agora está com o
 * jogador. `id` novo repete o aviso.
 */
export type ItemNotice =
  | { id: number; phase: 'sent'; direct: boolean }
  /** `imagem`: a referência de mídia do item pego, para a miniatura do aviso (21/11/2026); ausente = as iniciais. */
  | { id: number; phase: 'taken'; nome: string; imagem?: string }
  | { id: number; phase: 'denied' }
  | { id: number; phase: 'rejected'; reason: PinTakeRejection | FichaRecusada }
  | { id: number; phase: 'give_rejected'; reason: RecusaDoDar<ItemGiveRejection> }
  | { id: number; phase: 'coins_rejected'; reason: RecusaDoDar<CoinsGiveRejection> }
  /** DAR ITEM (decisão 8): o item ou as moedas mudaram de mão; `papel` diz se ele deu ou recebeu (`item.given`). */
  | { id: number; phase: 'given'; papel: 'deu' | 'recebeu'; verbo: 'deu' | 'pagou'; oQue: string; quem: string }
  /**
   * TROCA COM NPC (N1, 02/12; `net/protocoloDaTroca.ts`): o pedido ao NPC está na Caixa do mestre (`npc_pedido`,
   * fica até a resposta), o mestre aceitou (`npc_aceito`) ou recusou (`npc_recusado`, com o motivo), ou o host
   * recusou antes do mestre (`npc_invalido`: longe, sumiu, a batalha).
   */
  | { id: number; phase: 'npc_pedido'; oQue: string; quem: string }
  | { id: number; phase: 'npc_aceito'; oQue: string; quem: string }
  | { id: number; phase: 'npc_recusado'; motivo: string }
  | { id: number; phase: 'npc_invalido'; motivo: string }
  /**
   * O NPC ENTREGA (N2, 02/12; `troca.entregue`): o mestre entregou, pelo NPC `quem`, um item ou moedas a uma ficha
   * dele: "Hector 2 te entregou Barra de Ouro". `imagem`: a referência de mídia do item, para a miniatura (como o
   * `taken`); ausente = as iniciais.
   */
  | { id: number; phase: 'npc_entregou'; quem: string; verbo: 'entregou' | 'pagou'; oQue: string; imagem?: string }

/**
 * MOEDAS E TROCA: `open` espera a resposta dele; `answered` e `countered`
 * esperam o host ou o mestre; o resto é como a troca acabou.
 */
export type TradePhase = 'open' | 'answered' | 'countered' | TradeClosedResult | FichaRecusada

/** A oferta do mestre como a tela a mostra. `id` novo remonta o cartão. */
export interface TradeOfferState extends Omit<TradeOfferMessage, 'type'> {
  id: number
  phase: TradePhase
}

/**
 * LOJA COM PREÇOS: onde está o "Quero". `sent` espera o mestre (sem prazo:
 * o host guarda o pedido até ele responder ou o jogador cair); `sold` e
 * `denied` são a resposta do mestre; o resto é a recusa do host.
 */
export type CompraPhase = 'sent' | 'sold' | 'denied' | PinBuyRejection | FichaRecusada

/**
 * O último "Quero": a mercadoria `itemId` da banca `pinId`, com o `nome` que
 * o jogador leu na hora (a banca pode sair do recorte antes da resposta).
 * `id` novo repete o aviso.
 */
export interface CompraNotice {
  id: number
  pinId: string
  itemId: string
  nome: string
  phase: CompraPhase
  /** A banca é o balcão de uma loja com lojista (`Pin.balcao`): quem responde é ele. */
  noBalcao?: true
}

/**
 * Onde está a mão do jogador. `waiting` fica até o mestre responder (ou ele
 * baixar); `seen` ("O mestre viu") e `too_soon` ("espere um instante") somem
 * sozinhos depois de `CALL_NOTICE_TTL_MS`. A resposta escrita do mestre não
 * mora aqui: vira `note`, o mesmo cartão do recado.
 */
export type CallNotice = { id: number; phase: 'waiting'; reason: CallReason } | { id: number; phase: 'seen' } | { id: number; phase: 'too_soon' }

/** A resposta do host ao "Puxar a alavanca": puxou, ou por que nada se moveu. */
export type LeverPhase = 'pulled' | PinLeverRejection
/**
 * Onde está o pedido de ficha: `sent` (saiu, o host ainda não respondeu) ou o
 * estado que o host mandou. `name` é o nome da ficha na hora do pedido: a
 * lista pode mudar (ela sai quando outro a leva) e a tela ainda precisa dizer qual.
 */
export interface SeatClaimNotice {
  id: number
  phase: 'sent' | SeatClaimState
  tokenId: string
  name: string
}
