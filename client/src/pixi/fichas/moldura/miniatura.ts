import type { IdDaMoldura } from '../../../types/mapa/visualDasFichas'
import { corDoFundo, folgaDaMoldura, pintarMoldura, raioDaFotoNaMoldura } from './pintura'

/** O raio em que a miniatura é pintada antes de encolher: grande o bastante para o enfeite sair limpo. */
const RAIO_PINTADO = 80
/** Mais larga que na ficha: a 48 px é o material que se escolhe, e não a grossura. */
const FAIXA = 0.24

const prontas = new Map<string, HTMLCanvasElement>()

/** A miniatura que já foi pintada, se foi: pintar uma custa uns 10 ms. */
export function miniaturaJaPintada(id: IdDaMoldura, lado: number): HTMLCanvasElement | null {
  return prontas.get(`${id}|${lado}`) ?? null
}

/** A miniatura da moldura para os menus: o aro com o campo escuro dentro, num canvas de `lado` px. Pintada uma vez. */
export function miniaturaDaMoldura(id: IdDaMoldura, lado: number): HTMLCanvasElement {
  const chave = `${id}|${lado}`
  const pronta = prontas.get(chave)
  if (pronta !== undefined) return pronta
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = lado
  prontas.set(chave, canvas)
  const faixa = RAIO_PINTADO * FAIXA
  const pintura = pintarMoldura({ id, raio: RAIO_PINTADO, faixa, cor: null })
  const grande = document.createElement('canvas')
  grande.width = pintura.lado
  grande.height = pintura.lado
  const cheia = grande.getContext('2d')
  const ctx = canvas.getContext('2d')
  if (cheia === null || ctx === null) return canvas
  cheia.putImageData(new ImageData(pintura.pixels, pintura.lado, pintura.lado), 0, 0)
  // A folga da sombra fica de fora: o aro enche o quadro.
  const usado = pintura.lado - folgaDaMoldura(id, faixa)
  const escala = lado / usado
  const [r, g, b] = corDoFundo(id, null)
  ctx.fillStyle = `rgb(${r} ${g} ${b})`
  ctx.beginPath()
  ctx.arc(lado / 2, lado / 2, raioDaFotoNaMoldura(id, RAIO_PINTADO, faixa) * escala, 0, Math.PI * 2)
  ctx.fill()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(grande, (lado - pintura.lado * escala) / 2, (lado - pintura.lado * escala) / 2, pintura.lado * escala, pintura.lado * escala)
  return canvas
}
