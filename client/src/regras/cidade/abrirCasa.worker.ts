import { casaPorDentro, type PedidoDeAbrir } from './abrirCasa'

/**
 * O WEB WORKER DA CASA ABERTA (P31): escolher a planta e mobiliar cada cômodo passa de um quadro da tela, e aqui não segura
 * o clique. À parte do da cidade: abrir uma casa não espera o bairro que ainda enche.
 */
export interface PedidoDaCasa {
  readonly numero: number
  readonly pedido: PedidoDeAbrir
}

self.addEventListener('message', (evento: MessageEvent<PedidoDaCasa>) => {
  const { numero, pedido } = evento.data
  self.postMessage({ numero, pronta: casaPorDentro(pedido, () => crypto.randomUUID()) })
})
