import type { PedidoDePassiva } from '../../../lib/batalha/combate'
import type { AlvoNaMira } from '../dadosDoMenu'

/** Os tipos que as peças das passivas na batalha dividem (o alvo do selo e o pedido); `PassivasDaBatalha` os reexporta. */

/** Uma ficha que pode receber o selo da passiva (a mesma lista da mira). */
export type AlvoDaPassiva = Pick<AlvoNaMira, 'tokenId' | 'nome' | 'lado'>

/** O pedido saiu? (`false` = sem conexão, ou a regra recusou na hora.) */
export type PedirPassiva = (pedido: PedidoDePassiva) => boolean
