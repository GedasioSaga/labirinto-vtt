/**
 * O QUE SE MEXE por cima do mapa parado: a chama das fogueiras e a água caindo. Uma camada só, a 12 quadros por segundo,
 * e só com o que está na janela. Com o movimento reduzido no sistema, tudo fica parado num quadro bom.
 */
import { sorte } from './contas.js'
import { tapado } from './vistas.js'

const POR_SEGUNDO = 12
export const PASSO_DO_VIVO = 1000 / POR_SEGUNDO

export function criarVivos() {
  let cena = null
  let fios = []
  let espumas = []

  return { trocarCena, desenhar }

  function trocarCena(nova, chao) {
    if (cena && cena.cai === nova.cai && cena.Z === nova.Z) {
      cena = nova
      return
    }
    cena = nova
    fios = []
    espumas = []
    const { L, A, Z, cai, agua } = nova
    for (let j = 1; j < A - 1; j += 1) {
      for (let i = 1; i < L - 1; i += 1) {
        const q = j * L + i
        if (!cai[q]) continue
        const [gx, gy] = [Z[q - 1] - Z[q + 1], Z[q - L] - Z[q + L]]
        const l = Math.hypot(gx, gy)
        const [x, y] = [(i + 0.5) / 2, (j + 0.5) / 2]
        // A cachoeira que cai para trás da montanha não aparece na vista inclinada.
        const atras = tapado({ vista: 'inclinada' }, x, y, Z[q], chao)
        if (l > 0.05) fios.push({ x, y, z: Z[q], dx: gx / l, dy: gy / l, desce: l, s: sorte(q, 3), atras })
        for (const v of [q - 1, q + 1, q - L, q + L]) if (agua[v] && !cai[v] && Z[v] < Z[q]) espumas.push({ atras, x: ((v % L) + 0.5) / 2, y: (Math.floor(v / L) + 0.5) / 2, z: Z[v], s: sorte(v, 4) })
      }
    }
  }

  /** Desenha e diz se há algo vivo na janela. `t` em segundos. */
  function desenhar(ctx, v, t) {
    const { width: W, height: H } = ctx.canvas
    const dentro = ([x, y]) => x > -40 && y > -40 && x < W + 40 && y < H + 40
    let algum = false
    const deLado = v.proj.vista === 'inclinada'
    const claro = cena.hora === 'noite' ? '176, 206, 240' : '255, 255, 255'
    ctx.lineCap = 'round'
    for (const f of fios) {
      if (deLado && f.atras) continue
      const anda = ((t * 1.7 + f.s * 7) % 1) - 0.5
      const [x, y, z] = [f.x + f.dx * anda * 0.7, f.y + f.dy * anda * 0.7, f.z - f.desce * anda * 0.7]
      const a = v.naTela(x, y, z)
      if (!dentro(a)) continue
      algum = true
      const b = v.naTela(x + f.dx * 0.32, y + f.dy * 0.32, z - f.desce * 0.32)
      ctx.strokeStyle = `rgba(${claro}, ${0.55 * (1 - Math.abs(anda) * 1.8)})`
      ctx.lineWidth = Math.max(1, (0.05 + f.s * 0.07) * v.escala)
      ctx.beginPath()
      ctx.moveTo(...a)
      ctx.lineTo(...b)
      ctx.stroke()
    }
    for (const e of espumas) {
      if (deLado && e.atras) continue
      const p = v.naTela(e.x, e.y, e.z)
      if (!dentro(p)) continue
      const k = (t * 0.9 + e.s * 5) % 1
      ctx.fillStyle = `rgba(${claro}, ${0.5 * (1 - k)})`
      ctx.beginPath()
      ctx.ellipse(p[0] + (e.s - 0.5) * 0.4 * v.escala, p[1], (0.16 + k * 0.42) * v.escala, (0.16 + k * 0.42) * v.escala * (deLado ? 0.55 : 1), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const f of cena.fogos) {
      const p = v.naTela(f.x, f.y, f.z)
      if (!dentro(p) || v.tapado(f.x, f.y, f.z)) continue
      algum = true
      chama(ctx, v, p, t)
    }
    return algum
  }

  /** Três línguas de fogo e o clarão que respira. */
  function chama(ctx, v, [px, py], t) {
    const u = v.escala
    const pulso = 1 + Math.sin(t * 9.1) * 0.05 + Math.sin(t * 5.3 + 1) * 0.05
    ctx.globalCompositeOperation = 'lighter'
    const clarao = ctx.createRadialGradient(px, py, 0, px, py, u * 3.4 * pulso)
    clarao.addColorStop(0, `rgba(255, 170, 74, ${cena.hora === 'noite' ? 0.5 : 0.16})`)
    clarao.addColorStop(0.35, `rgba(240, 110, 40, ${cena.hora === 'noite' ? 0.2 : 0.06})`)
    clarao.addColorStop(1, 'rgba(240, 90, 30, 0)')
    ctx.fillStyle = clarao
    ctx.fillRect(px - u * 4, py - u * 4, u * 8, u * 8)
    ctx.globalCompositeOperation = 'source-over'
    for (const [cor, larga, alta, k] of [['#e2571e', 0.4, 1.02, 0], ['#f79a2e', 0.28, 0.76, 1.7], ['#ffe08a', 0.15, 0.46, 3.1]]) {
      const vento = Math.sin(t * 7.3 + k) * 0.11 + Math.sin(t * 12.7 + k * 2) * 0.05
      const h = alta * (1 + Math.sin(t * 10.1 + k * 3) * 0.13)
      ctx.fillStyle = cor
      ctx.beginPath()
      ctx.moveTo(px - larga * u, py)
      ctx.bezierCurveTo(px - larga * u, py - h * 0.5 * u, px + (vento - 0.1) * u, py - h * 0.55 * u, px + vento * u, py - h * u)
      ctx.bezierCurveTo(px + (vento + 0.1) * u, py - h * 0.55 * u, px + larga * u, py - h * 0.45 * u, px + larga * u, py)
      ctx.quadraticCurveTo(px, py + larga * 0.7 * u, px - larga * u, py)
      ctx.fill()
    }
    // Fagulhas que sobem e apagam.
    for (let k = 0; k < 5; k += 1) {
      const s = (t * (0.5 + k * 0.07) + k * 0.23) % 1
      ctx.fillStyle = `rgba(255, 196, 96, ${0.9 * (1 - s)})`
      ctx.beginPath()
      ctx.arc(px + Math.sin(k * 2.4 + s * 5) * 0.4 * u, py - (0.7 + s * 1.7) * u, 0.045 * u + 0.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
