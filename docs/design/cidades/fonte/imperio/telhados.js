/** O telhado da casa comum no império: o curvo, o terraço, e a vila com o pátio no meio. Devolve a mesma imagem que o pintor guarda para os outros telhados. */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { caixaDosPontos, comprimento, entre, ruido, sorte } from '../contas.js'
import { PX } from '../cena.js'
import { lerPintura } from '../cidade.js'
import { suave } from '../pincel.js'
import { TELHAS_DO_IMPERIO } from './estilos.js'
import { corDoTexto } from './obras.js'
import { TOPOS } from './topos.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** Quanto a quina do telhado curvo passa do beiral. */
const QUINA = 0.32
/** Uma casa de terraço a cada tantas tem uma cupolinha caiada. */
const COM_CUPULA = 0.14

export const ehDoImperio = (t) => Boolean(t.patio) || TELHAS_DO_IMPERIO.includes(t.telha)
const clara = (tom, quanto) => tom.map((v) => Math.min(246, v + (246 - v) * quanto))

/** Para que lado o sol vê cada água de uma peça com este giro. */
export const luzDe = (co, si) => ({ luzU: -(SX * co + SY * si), luzV: -(-SX * si + SY * co) })

/** O quanto falta para a beira de um retângulo; com `sobe`, a quina se abre para fora. */
export function bordaDoRetangulo(a, b, sobe, u, v) {
  const [m, n] = [Math.abs(u), Math.abs(v)]
  if (!sobe) return Math.min(a - m, b - n)
  return Math.min(a + sobe * (n / b) ** 6 - m, b + sobe * (m / a) ** 6 - n)
}

export function pintarTelhadoDoImperio(t, nivel) {
  const escala = PX / 2 ** nivel
  const [A, B, C, D] = t.cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
  const [co, si] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w]
  const tom = corDoTexto(t.cor)
  const [curva, terraco] = [t.telha === 'curva', t.telha === 'terraco']
  const topo = curva ? 'curva' : terraco ? 'terraco' : 'telha'
  const c = { x: cx, y: cy, w, d, a: w / 2, b: d / 2, co, si, ...luzDe(co, si), tom, cumeeira: clara(tom, curva ? 0.5 : terraco ? 0.42 : 0.3), aguas: lerPintura(t.pintura).aguas === 1 ? 2 : 4, boca: true, muro: 0.36 }
  const sobe = curva ? QUINA : 0
  const h = sorte(461, Math.round(cx * 8), Math.round(cy * 8))
  const cupula = terraco && !t.patio && h < COM_CUPULA && Math.min(w, d) >= 5 ? { ...c, tom: clara(tom, 0.45), a: Math.min(w, d) * 0.27, b: Math.min(w, d) * 0.27, w: 3, gomos: 8, cumeeira: clara(tom, 0.8) } : null
  const [x0, y0, x1, y1] = caixaDosPontos(t.cantos, sobe + 0.05).map((v) => v * escala)
  const [ox, oy] = [Math.floor(x0), Math.floor(y0)]
  const [L, H] = [Math.ceil(x1) - ox, Math.ceil(y1) - oy]
  const px = new Float32Array(L * H * 4)
  const P = new Float32Array(4)
  const passo = 1 / escala
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [x, y] = [(ox + i + 0.5) * passo, (oy + j + 0.5) * passo]
      const [dx, dy] = [x - cx, y - cy]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const borda = bordaDoRetangulo(c.a, c.b, sobe, u, v)
      const a = entre(borda / passo + 0.5, 0, 1)
      if (a <= 0) continue
      if (t.patio) vila(P, c, topo, u, v, borda, x, y, passo)
      else {
        TOPOS[topo](P, c, u, v, borda, x, y, passo)
        if (cupula) {
          const daCupula = cupula.a - Math.hypot(u, v)
          // A sombra curta dela no terraço, e depois ela.
          const s = cupula.a - Math.hypot(u - (SX * co + SY * si) * 0.5, v - (SY * co - SX * si) * 0.5)
          const f = 1 - 0.3 * suave(-0.1, 0.15, s)
          for (let k = 0; k < 3; k += 1) P[k] *= f
          if (daCupula > 0) TOPOS.cupula(P, cupula, u, v, daCupula, x, y, passo)
        }
      }
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[o + k] = Math.min(255, P[k]) * a
      px[o + 3] = a
    }
  }
  return { L, A: H, x: ox, y: oy, px }
}

const [RELVA, AGUA, COPA] = [[138, 158, 98], [104, 154, 158], [86, 116, 70]]
/** Quatro alas em volta do pátio: cada uma com a sua cumeeira, e no meio o jardim da casa rica. */
function vila(P, c, topo, u, v, borda, x, y, passo) {
  const ala = Math.min(c.w, c.d) * 0.3
  if (borda < ala) {
    // A ala é um telhado comprido enrolado em volta: a conta dele em um canto só, com a frente sempre para fora.
    const [du, dv] = [c.a - Math.abs(u), c.b - Math.abs(v)]
    const paraV = dv < du
    const s = (paraV ? Math.sign(v) : Math.sign(u)) * (borda < ala / 2 ? 1 : -1)
    const daAla = { ...c, a: 999, b: ala / 2, w: 1998, d: ala, aguas: 2, luzV: paraV ? c.luzV : c.luzU, luzU: 0, boca: false }
    TOPOS[topo](P, daAla, paraV ? u : v, s * Math.abs(ala / 2 - borda), Math.min(borda, ala - borda), x, y, passo)
    return
  }
  const [a, b] = [c.a - ala, c.b - ala]
  const doSol = suave(0.9, 0.2, Math.min(a + u * Math.sign(-c.luzU || 1), b + v * Math.sign(-c.luzV || 1)))
  const n = 1 + ruido(x * 2.2, y * 2.2) * 0.08
  const pisada = Math.min(a - Math.abs(u), b - Math.abs(v)) < 0.7 || Math.abs(u) < 0.45 || Math.abs(v) < 0.4
  let cor = pisada ? [212, 200, 176] : RELVA
  if (Math.abs(u) < a * 0.34 && Math.abs(v) < b * 0.42) cor = AGUA
  const h = sorte(463, Math.round(c.x * 8), Math.round(c.y * 8))
  const [tu, tv] = [(h < 0.5 ? -1 : 1) * a * 0.62, (h * 4 % 1 < 0.5 ? -1 : 1) * b * 0.6]
  const copa = Math.hypot(u - tu, v - tv) + ruido(x * 2.4, y * 2.4) * 0.25
  for (let k = 0; k < 3; k += 1) P[k] = cor[k] * n * (1 - 0.34 * doSol)
  if (copa < 1.15) for (let k = 0; k < 3; k += 1) P[k] = COPA[k] * (1.12 - copa * 0.25 + ruido(x * 5, y * 5) * 0.16)
  P[3] = 1
}
