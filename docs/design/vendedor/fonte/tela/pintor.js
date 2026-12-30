// O PINTOR DE FUNDO: pinta a parede e o balcão fora da linha da página, para a troca de loja não travar o mouse.
import { noCanvas } from '../arte/pena.js'

self.onmessage = ({ data: { id, passos, w, h, matriz } }) => {
  const folha = new OffscreenCanvas(w, h)
  const ctx = folha.getContext('2d')
  ctx.setTransform(...matriz)
  noCanvas(ctx, passos, true)
  const pronta = folha.transferToImageBitmap()
  self.postMessage({ id, pronta }, [pronta])
}
