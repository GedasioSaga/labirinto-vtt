/**
 * AS PÁS DOS MOINHOS na página: a torre está no azulejo e as pás giram por cima dele, com a sombra embaixo. É a mesma
 * imagem que o pintor põe parada nas folhas.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { sorte } from '../contas.js'
import { DEITADAS, MOINHO, imagemDoRotor } from './rotor.js'

/** Radianos por segundo no giro mais rápido. */
const GIRO_CHEIO = 1.7
const QUEDA_DA_SOMBRA = 2.1
const TINTA_DA_SOMBRA = 'rgba(34, 48, 84, 0.34)'
/** Quem volta de outra aba não gira tudo o que perdeu. */
const MAIOR_PASSO = 0.1

export function criarMoinhosNaTela() {
  const prontas = new Map()
  /** Quanto as pás já andaram, do começo até aqui: mudar a velocidade no meio não dá salto. */
  let giro = 0
  let ultimo = null

  function telinhas(tinta) {
    const chave = String(tinta)
    if (!prontas.has(chave)) {
      const { lado, pixels } = imagemDoRotor(tinta)
      const [pas, sombra] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: lado, height: lado }))
      pas.getContext('2d').putImageData(new ImageData(pixels, lado, lado), 0, 0)
      const ctx = sombra.getContext('2d')
      ctx.drawImage(pas, 0, 0)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = TINTA_DA_SOMBRA
      ctx.fillRect(0, 0, lado, lado)
      prontas.set(chave, { pas, sombra })
    }
    return prontas.get(chave)
  }

  /** `moinhos`: `{ lista, tinta, vento }`. `segundo` é `null` quando nada deve se mexer. Devolve se há pá girando na tela. */
  return function girar(ctx, { x, y, escala }, moinhos, segundo) {
    if (!moinhos) return false
    const vento = segundo === null ? 0 : moinhos.vento
    if (ultimo !== null && segundo !== null) giro += Math.min(MAIOR_PASSO, Math.max(0, segundo - ultimo)) * vento * GIRO_CHEIO
    ultimo = segundo
    const { pas, sombra } = telinhas(moinhos.tinta)
    let algum = false
    ctx.imageSmoothingQuality = 'medium'
    for (const m of moinhos.lista) {
      const R = MOINHO.pas * m.tam * escala
      const [px, py] = [(m.x - x) * escala, (m.y + MOINHO.frente * m.tam - y) * escala]
      if (px < -R * 1.4 || py < -R * 1.4 || px > ctx.canvas.width + R || py > ctx.canvas.height + R) continue
      algum = true
      // Cada um no seu passo: todos juntos pareceriam uma máquina só.
      const vira = m.vira + giro * (0.8 + sorte(151, Math.round(m.x), Math.round(m.y)) * 0.4)
      const cai = QUEDA_DA_SOMBRA * m.tam * escala
      for (const [img, dx, dy] of [[sombra, DIRECAO_DA_SOMBRA.x * cai, DIRECAO_DA_SOMBRA.y * cai], [pas, 0, 0]]) {
        ctx.save()
        ctx.translate(px + dx, py + dy)
        ctx.scale(1, DEITADAS)
        ctx.rotate(vira)
        ctx.drawImage(img, -R, -R, R * 2, R * 2)
        ctx.restore()
      }
    }
    return algum && vento > 0
  }
}
