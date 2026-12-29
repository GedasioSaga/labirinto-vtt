import { criarMaoDoPintor, type PedidoAoPintor } from './maoDoPintor'

/** O WEB WORKER DOS AZULEJOS DA CAVERNA: a mesma conta do pintor, fora da página. Quem abre e reparte é `azulejosNoWorker.ts`. */
const atender = criarMaoDoPintor()

self.addEventListener('message', (evento: MessageEvent<PedidoAoPintor>) => {
  const pintado = atender(evento.data)
  if (pintado !== null) self.postMessage(pintado, { transfer: [pintado.chao, pintado.rocha].flatMap((p) => (p === null ? [] : [p.buffer])) })
})
