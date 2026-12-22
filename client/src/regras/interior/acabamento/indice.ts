import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { RetanguloGirado } from '../../posicaoValida'
import type { QuantidadeDoInterior } from '../arranjo'
import type { PecaPosta } from '../colocacao'
import type { GradeDaSala } from '../gradeDaSala'
import type { AjustesDoAcabamento } from '../meusArranjos'

/*
 * O ACABAMENTO DA SALA (22/12/2026, itens 15 e 16): o que entra depois de os móveis estarem no lugar, as coisas em cima da
 * mesa, da estante, da bancada e do balcão e o que deixa a sala com cara de usada. Puro, no mundo. VAZIO até a frente D
 * encher: devolve as mesmas peças.
 */

export interface PedidoDoAcabamento {
  readonly modeloId: string
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly quantidade?: QuantidadeDoInterior
  /** O que o mestre ajustou. Ausente = o de fábrica do modelo. */
  readonly ajustes?: AjustesDoAcabamento
  /** Sorte própria: não mexe na do arranjo, para a mesma vez dar os mesmos móveis de antes. */
  readonly semente: number
  /** Os objetos que já estavam na sala e ficam. */
  readonly fixos: readonly RetanguloGirado[]
}

/** As peças do arranjo mais as do acabamento, no mundo. */
export function acabarNoMundo(_grade: GradeDaSala, pecas: readonly PecaPosta[], _pedido: PedidoDoAcabamento): PecaPosta[] {
  return [...pecas]
}
