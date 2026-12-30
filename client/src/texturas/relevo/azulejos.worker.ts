import { criarMaoDoPintor, type DoPintor, type PedidoAoPintor } from './maoDoPintor'

/** O WEB WORKER DO RELEVO: a mesma conta do pintor, fora da página. Quem abre e reparte é `azulejosNoWorker.ts`. */
const atender = criarMaoDoPintor()
const bytesDe = (p: DoPintor): Uint8Array[] => (p.tipo === 'ponte' ? [p.px] : [p.base, p.chao, p.pedra].flatMap((v) => v ?? []))

self.addEventListener('message', (evento: MessageEvent<PedidoAoPintor>) => {
  const pintado = atender(evento.data)
  if (pintado !== null) self.postMessage(pintado, { transfer: bytesDe(pintado).map((v) => v.buffer) })
})
