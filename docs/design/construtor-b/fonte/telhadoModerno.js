/** O telhado de hoje: laje com mureta, máquinas de ar, placas de sol, vidro e, no galpão, a telha de zinco. */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { caixaDosPontos, comprimento, entre, sorte } from '../../cidades/fonte/contas.js'
import { PX } from '../../cidades/fonte/cena.js'
import { TOPOS } from '../../cidades/fonte/hoje/topos.js'
import { suave } from '../../cidades/fonte/pincel.js'

const MURETA = 0.32
const deHex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))

function oQueTem(t, w, d) {
  const q = (k) => sorte(t.jeito, 71, k)
  const o = []
  const por = (tipo, u, v, lw, ld, alto, tom = [150, 152, 150]) => { if (Math.abs(u) + lw / 2 < w / 2 - 0.5 && Math.abs(v) + ld / 2 < d / 2 - 0.5) o.push({ tipo, u, v, w: lw, d: ld, alto, tom, jeito: t.jeito + o.length * 7 }) }
  if (t.moderno === 'anexo') return o
  // A casa de máquinas da escada, e depois o que couber sem encostar nela.
  const lado = q(1) < 0.5 ? -1 : 1
  por('laje', lado * w * 0.2, -d * 0.2, Math.min(2.4, w * 0.34), Math.min(2, d * 0.3), 0.6, [168, 164, 154])
  if (q(2) < 0.5) por('solar', -lado * w * 0.2, -d * 0.1, Math.min(2.6, w * 0.36), Math.min(2.8, d * 0.4), 0.16, [54, 68, 92])
  else por('ar', -lado * w * 0.24, -d * 0.22, 0.95, 0.95, 0.4)
  if (q(3) < 0.7) por('ar', -lado * w * 0.12, d * 0.26, 0.9, 0.9, 0.4)
  if (q(4) < 0.35) por('vidro', lado * w * 0.18, d * 0.22, Math.min(1.8, w * 0.3), Math.min(1.5, d * 0.24), 0.2, [120, 150, 160])
  return o
}

export function pintarTelhadoModerno(t, nivel) {
  const u = 2 ** nivel / PX
  const [A, B, , D] = t.cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
  const [sx, sy] = [DIRECAO_DA_SOMBRA.x * ux + DIRECAO_DA_SOMBRA.y * uy, DIRECAO_DA_SOMBRA.x * vx + DIRECAO_DA_SOMBRA.y * vy]
  const zinco = t.moderno === 'oficina' || t.moderno === 'porto'
  const c = { w, d, tom: deHex(t.cor), jeito: t.jeito }
  const coisas = zinco ? [] : oQueTem(t, w, d)
  const caixa = caixaDosPontos(t.cantos, 0.1)
  const [x0, y0] = [Math.floor(caixa[0] / u), Math.floor(caixa[1] / u)]
  const [L, A2] = [Math.ceil(caixa[2] / u) - x0, Math.ceil(caixa[3] / u) - y0]
  const px = new Float32Array(L * A2 * 4)
  const P = [0, 0, 0, 0]
  const [mx, my] = [(A[0] + B[0] - A[0] + D[0]) / 2, (A[1] + B[1] - A[1] + D[1]) / 2]
  for (let j = 0; j < A2; j += 1) for (let i = 0; i < L; i += 1) {
    const [x, y] = [(x0 + i + 0.5) * u, (y0 + j + 0.5) * u]
    const [pu, pv] = [(x - mx) * ux + (y - my) * uy, (x - mx) * vx + (y - my) * vy]
    const dentro = Math.min(w / 2 - Math.abs(pu), d / 2 - Math.abs(pv))
    const a = entre(dentro / u + 0.5, 0, 1)
    if (a <= 0) continue
    const topo = zinco ? (t.jeito % 3 ? 'galpao' : 'serrote') : 'laje'
    TOPOS[topo](P, c, pu, pv, dentro, x, y, u)
    if (!zinco) {
      // A mureta pega o sol de um lado e joga sombra na laje do outro.
      const naBeira = 1 - suave(MURETA - u * 0.6, MURETA + u * 0.6, dentro)
      const daLuz = Math.min(pu * Math.sign(sx) + w / 2, pv * Math.sign(sy) + d / 2)
      const f = (1 - suave(MURETA, MURETA + 0.45, daLuz)) * 0.28 * (1 - naBeira)
      for (let k = 0; k < 3; k += 1) P[k] = P[k] * (1 - f) * (1 + naBeira * 0.13)
      for (const o of coisas) {
        const [du, dv] = [pu - o.u, pv - o.v]
        const longe = Math.max(Math.abs(du) - o.w / 2, Math.abs(dv) - o.d / 2)
        if (longe < 0) { TOPOS[o.tipo](P, o, du, dv, -longe, x, y, u); continue }
        const naSombra = Math.max(Math.abs(du - sx * o.alto) - o.w / 2, Math.abs(dv - sy * o.alto) - o.d / 2)
        const s = (1 - suave(-0.05, 0.16, naSombra)) * 0.34
        for (let k = 0; k < 3; k += 1) P[k] *= 1 - s
      }
    }
    const o = (j * L + i) * 4
    for (let k = 0; k < 3; k += 1) px[o + k] = P[k] * a
    px[o + 3] = a
  }
  return { L, A: A2, x: x0, y: y0, px }
}
export const corModernaDeLonge = (t) => deHex(t.cor)
