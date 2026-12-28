import type { PedidoDoComodo } from '../../regras/interior/mobiliarComodoAchado'
import type { ResultadoDaEscolha } from '../../stores/mapa/fatiaDoInterior'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { O_MAPA_MUDOU } from './rotulosDosComodos'
import { quandoOcioso } from './useMiniaturas'

/*
 * UM CÔMODO POR QUADRO OCIOSO (27/12/2026): a casa de oito cômodos mobiliada num clique só segurava o mapa por mais de
 * 200 ms. A conta anda num rascunho e a casa inteira entra no mapa no fim, num quadro só dela: um clique é sempre um passo do
 * Ctrl+Z, mesmo que o mestre escolha outra coisa no mapa enquanto isso. A fila é da casa, não da tela: fechada a ficha no
 * meio, os móveis ainda entram, porque foi isso que o clique pediu.
 */

/**
 * Mobilia os cômodos e chama `aoAcabar` com um resultado por pedido. `recusou` = a camada Objetos travada ou escondida;
 * `parou` = a casa mudou no meio (um Ctrl+Z, uma parede, outro mapa) e nada entrou, com o aviso já na tela.
 */
export function mobiliarEmFila(pedidos: readonly PedidoDoComodo[], aoAcabar: (fim: readonly ResultadoDaEscolha[] | 'recusou' | 'parou') => void): void {
  const obra = useMapStore.getState().abrirObraDosComodos(pedidos)
  if (obra === null) return aoAcabar('recusou')
  const passo = (): void => {
    if (obra.proximo()) {
      quandoOcioso(passo)
      return
    }
    const fim = obra.gravar()
    // Torrada, e não a linha da ficha: ela pode já estar fechada.
    if (fim === 'parou') useToastStore.getState().push('info', O_MAPA_MUDOU)
    aoAcabar(fim)
  }
  quandoOcioso(passo)
}
