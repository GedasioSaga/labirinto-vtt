/**
 * QUEM ATENDE A OBRA (P35): guarda a cidade que está nascendo entre um pedido e outro da página, e junta bairros por um tempo de conta
 * antes de responder. O mesmo no worker (`conta.worker.ts`) e, sem ele, na página.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { Ponto } from '../contas'
import type { CenaDaCidade } from '../terreno'
import { enfeitesDoMar } from '../mar/escolhas'
import { comecarAObra, type LevaDaObra, type ObraDaCidade } from './obra'
import type { Terreno } from './plano'
import { plantaDaCidade } from './planta'

export type PedidoDaObra =
  | {
      readonly numero: number
      readonly obra: 'comecar'
      /** O `cenaDaObra` do mapa, em texto. */
      readonly cena: string
      readonly casas: number
      readonly escolhas: EscolhasDaCidade
      readonly semente: number
      readonly origem: Ponto
      readonly lados: Terreno
    }
  | { readonly numero: number; readonly obra: 'seguir' | 'fechar' }

/** O tempo de conta de uma leva: menos que isto, a página redesenharia a cidade a cada bairro pequeno. */
const TEMPO_DA_LEVA_MS = 120

/** `agora` = o relógio, em milissegundos. `null` = não há obra em curso. */
export function criarAtendente(agora: () => number): (pedido: PedidoDaObra) => LevaDaObra | null {
  let obra: ObraDaCidade | null = null
  return (pedido) => {
    if (pedido.obra === 'comecar') {
      // O texto é o do `cenaDaObra`, que a própria página acabou de montar.
      const cena = JSON.parse(pedido.cena) as CenaDaCidade
      obra = comecarAObra(cena, plantaDaCidade(pedido.casas, pedido.escolhas, pedido.semente, pedido.lados), pedido.origem, enfeitesDoMar(pedido.escolhas), pedido.escolhas, pedido.semente)
    }
    if (obra === null) return null
    const comeco = agora()
    if (pedido.obra !== 'fechar') while (obra.passo() && agora() - comeco < TEMPO_DA_LEVA_MS);
    const leva = pedido.obra === 'fechar' ? obra.fechar() : obra.leva()
    if (leva.fim) obra = null
    return leva
  }
}
