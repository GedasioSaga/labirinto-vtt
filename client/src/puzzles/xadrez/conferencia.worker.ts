import { conferirPosicaoLonga, lerXadrez } from './xadrez'

/**
 * O WEB WORKER DA CONFERÊNCIA DO XADREZ (30/11, 2ª leva): a conferência longa
 * da ficha do editor roda aqui, fora da thread da página. Um worker por
 * pedido, fechado no fim ou no Cancelar (`conferenciaNoWorker.ts`). O pedido
 * chega cru e passa pelo `lerXadrez`, como o dado guardado.
 */
self.addEventListener('message', (evento: MessageEvent<unknown>) => {
  const pedido = evento.data
  const xadrez = typeof pedido === 'object' && pedido !== null ? lerXadrez(Reflect.get(pedido, 'xadrez')) : null
  if (xadrez === null) {
    self.postMessage({ tipo: 'erro', motivo: 'o pedido não é um tabuleiro de xadrez' })
    return
  }
  const inicio = performance.now()
  const resposta = conferirPosicaoLonga(xadrez)
  self.postMessage({ tipo: 'conferida', ...resposta, ms: performance.now() - inicio })
})
