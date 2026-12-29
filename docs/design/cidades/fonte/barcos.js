/**
 * OS BARCOS QUE ANDAM: balsas e velas, desenhados pela página por cima da água. São as mesmas peças pintadas dos barcos
 * amarrados, na virada mais perto do rumo; a esteira e a sombra são daqui.
 */
import { PX } from './cena.js'
import { BARCOS, viradaPara } from './porto.js'

/** Quadrados de esteira atrás de quem está em movimento. */
const ESTEIRA = 7
const SOMBRA = 'rgba(8, 30, 44, 0.42)'
/** A sombra cai para baixo e para a direita: a luz do mapa vem de cima, da esquerda. */
const QUEDA_DA_SOMBRA = [0.32, 0.42]

/** De um nome de peça, a imagem dela e a da sombra. A mesma coleção serve aos barcos e aos carros. */
export function criarTelinhas(objetos) {
  const porNome = new Map(objetos.map((o) => [o.nome, o]))
  const prontas = new Map()

  /** A peça e a sombra dela, cada uma na sua telinha: feitas na primeira vez que o barco aparece. */
  return function telinhas(nome) {
    let feita = prontas.get(nome)
    if (feita) return feita
    const o = porNome.get(nome)
    const nova = () => Object.assign(document.createElement('canvas'), { width: o.w, height: o.h })
    const [barco, sombra] = [nova(), nova()]
    barco.getContext('2d').putImageData(new ImageData(o.pixels, o.w, o.h), 0, 0)
    const ctx = sombra.getContext('2d')
    ctx.drawImage(barco, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = SOMBRA
    ctx.fillRect(0, 0, o.w, o.h)
    prontas.set(nome, (feita = { barco, sombra, x: o.x, y: o.y }))
    return feita
  }
}

export function criarBarcos(telinhas) {
  /** `barcos`: `{ peca, x, y, giro, anda }` em quadrados. Devolve se algum está na tela. */
  return function desenharBarcos(ctx, { x, y, escala }, barcos) {
    const [L, A] = [ctx.canvas.width, ctx.canvas.height]
    let algum = false
    ctx.imageSmoothingQuality = 'medium'
    for (const b of barcos) {
      const [comp, boca] = BARCOS[b.peca]
      const [px, py] = [(b.x - x) * escala, (b.y - y) * escala]
      const folga = (comp + ESTEIRA) * escala
      if (px < -folga || py < -folga || px > L + folga || py > A + folga) continue
      algum = true
      ctx.save()
      ctx.translate(px, py)
      if (b.anda > 0.03) esteira(ctx, b.giro, comp * escala, boca * escala, ESTEIRA * b.anda * escala, b.anda)
      const virada = viradaPara(b.peca, b.giro)
      const t = telinhas(virada.peca)
      const s = escala / PX
      for (const [img, dx, dy] of [[t.sombra, ...QUEDA_DA_SOMBRA], [t.barco, 0, 0]]) {
        ctx.save()
        ctx.translate(dx * escala, dy * escala)
        ctx.rotate(virada.giro)
        ctx.drawImage(img, t.x * s, t.y * s, img.width * s, img.height * s)
        ctx.restore()
      }
      ctx.restore()
    }
    return algum
  }
}

/** Dois riscos de espuma que se abrem atrás do barco e a água mexida entre eles. */
function esteira(ctx, giro, comp, boca, longa, forca) {
  ctx.save()
  ctx.rotate(giro)
  const [popa, fim] = [-comp * 0.3, -comp * 0.42 - longa]
  const tinta = ctx.createLinearGradient(popa, 0, fim, 0)
  tinta.addColorStop(0, `rgba(238, 243, 236, ${0.42 * forca})`)
  tinta.addColorStop(1, 'rgba(238, 243, 236, 0)')
  ctx.fillStyle = tinta
  ctx.beginPath()
  ctx.moveTo(popa, -boca * 0.34)
  ctx.quadraticCurveTo((popa + fim) / 2, -boca * 0.55, fim, -boca * 0.95)
  ctx.lineTo(fim, boca * 0.95)
  ctx.quadraticCurveTo((popa + fim) / 2, boca * 0.55, popa, boca * 0.34)
  ctx.fill()
  ctx.strokeStyle = tinta
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, boca * 0.12)
  for (const lado of [1, -1]) {
    ctx.beginPath()
    ctx.moveTo(comp * 0.34, boca * 0.2 * lado)
    ctx.quadraticCurveTo(-comp * 0.1, boca * 0.72 * lado, fim * 0.86, boca * 1.25 * lado)
    ctx.stroke()
  }
  ctx.restore()
}
