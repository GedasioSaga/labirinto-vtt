// O ESCRITOR DO SOM, fora da página: a onda de 5 segundos em dois lados leva uns 200 ms, e isso travaria a mesa.
import { escreverSom } from './sons'
import type { PedidoDeSom, SomEscrito } from './tocar'

self.addEventListener('message', ({ data: { id, estilo, opcoes } }: MessageEvent<PedidoDeSom>) => {
  const g = escreverSom(estilo, opcoes)
  let r = g.next()
  while (!r.done) r = g.next()
  const escrito: SomEscrito = { id, lados: r.value }
  self.postMessage(escrito, { transfer: r.value.map((lado) => lado.buffer as ArrayBuffer) })
})
