import type { PedidoDoComodo } from '../../regras/interior/mobiliarComodoAchado'
import type { ResultadoDaEscolha } from '../../stores/mapa/fatiaDoInterior'
import { useMapStore } from '../../stores/mapStore'
import { quandoOcioso } from './useMiniaturas'

/*
 * UM CÔMODO POR QUADRO OCIOSO (27/12/2026): a casa de oito cômodos mobiliada num clique só segurava o mapa por mais de
 * 200 ms. A chave é a mesma em todos: para o Ctrl+Z é um passo só. A fila é da casa, não da tela: fechada a ficha no meio,
 * os cômodos que faltam ainda são mobiliados, porque foi isso que o clique pediu.
 */

/** `recusou` = a camada Objetos travada ou escondida; `parou` = o Ctrl+Z ou outro mapa no meio do caminho. */
export type FimDaFila = 'pronto' | 'recusou' | 'parou'

export function mobiliarEmFila(pedidos: readonly PedidoDoComodo[], chave: string, aoPor: (pedido: PedidoDoComodo, resultado: ResultadoDaEscolha) => void, aoAcabar: (fim: FimDaFila) => void): void {
  const mapa = useMapStore.getState().map.id
  const postos = new Set<string>()
  const passo = (n: number): void => {
    const pedido = pedidos[n]
    if (pedido === undefined) return aoAcabar('pronto')
    const { map, mobiliarComodosAchados } = useMapStore.getState()
    if (map.id !== mapa || (postos.size > 0 && !map.props.some((p) => postos.has(p.id)))) return aoAcabar('parou')
    const resultado = mobiliarComodosAchados([pedido], chave)?.[0]
    if (resultado === undefined) return aoAcabar('recusou')
    for (const id of resultado.postos) postos.add(id)
    aoPor(pedido, resultado)
    quandoOcioso(() => passo(n + 1))
  }
  quandoOcioso(() => passo(0))
}
