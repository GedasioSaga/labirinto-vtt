/** A MURALHA: passeio de laje entre duas fiadas de ameias, torres com chapéu ou eirado, e a boca do portão por onde a rua passa. */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { caixaDosPontos, comprimento, entre, mistura, ruido, sorte } from '../../../cidades/fonte/contas.js'
import { LADO_DO_AZULEJO as S } from '../../../cidades/fonte/cena.js'
import { cadaPixel, suave } from '../../../cidades/fonte/pincel.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const ARDOSIA = [92, 102, 112]

export function criarPintorDoMuro({ cor, escurecer, desenharPeca, pedra }) {
  const doMuro = new Float32Array(S * S)
  const aoLongo = new Float32Array(S * S)
  const dirX = new Float32Array(S * S)
  const dirY = new Float32Array(S * S)

  return { pintar }

  function pintar(T) {
    if (T.muros.length) pintarPanos(T)
    for (const p of T.portoes) pintarPortao(T, p)
    for (const t of T.torres) {
      if (sorte(13, Math.round(t.x * 4), Math.round(t.y * 4)) < 0.45) pintarChapeu(T, t)
      else desenharPeca(T, t.raio < 1.7 ? 'torreao' : 'torre', t.x, t.y, 0, t.raio / (t.raio < 1.7 ? 1.83 : 2.5))
    }
  }

  function pintarPanos(T) {
    doMuro.fill(99)
    for (const s of T.muros) {
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1
      const [ux, uy] = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l]
      cadaPixel(T, caixaDosPontos([s.a, s.b], s.r + 0.2), (q, x, y) => {
        const t = entre((x - s.a[0]) * ux + (y - s.a[1]) * uy, 0, l)
        const d = comprimento(x - s.a[0] - ux * t, y - s.a[1] - uy * t) - s.r
        if (d >= doMuro[q]) return
        doMuro[q] = d
        aoLongo[q] = s.s + t
        const lado = Math.sign((y - s.a[1]) * ux - (x - s.a[0]) * uy)
        dirX[q] = -uy * lado
        dirY[q] = ux * lado
      })
    }
    for (let py = 0, q = 0; py < S; py += 1) {
      for (let px = 0; px < S; px += 1, q += 1) {
        const d = doMuro[q]
        if (d <= T.passo) pintarPixel(q, T.x0 + px * T.passo, T.y0 + py * T.passo, -d, aoLongo[q], dirX[q] * SX + dirY[q] * SY, 1 - suave(-T.passo * 0.6, T.passo * 0.6, d), T.passo)
      }
    }
  }

  /** `dentro` = quadrados da beira para o meio; `sol` > 0 na beira que dá as costas para a luz. */
  function pintarPixel(q, x, y, dentro, s, sol, cobre, passo) {
    const fina = 0.42
    let luz
    if (dentro < fina) {
      const f = s / 1.15 - Math.floor(s / 1.15)
      const ameia = suave(0.26, 0.26 + passo, f) * (1 - suave(0.96 - passo, 0.96, f))
      luz = mistura(0.74, 1.12 - sol * 0.14, ameia) * (1 - 0.18 * (1 - suave(0, 0.1, dentro)))
    } else {
      const fiada = Math.floor((dentro + 3) / 0.55)
      const k = s / 0.9 + (fiada % 2) * 0.5
      const junta = Math.min(k - Math.floor(k), 1 - (k - Math.floor(k)))
      // A ameia do lado da luz joga sombra no passeio.
      luz = (0.88 + sorte(12, fiada, Math.floor(k), Math.round(sol * 4)) * 0.12) * (1 - 0.14 * (1 - suave(0, 0.05 + passo, junta))) * (sol < 0 ? 1 - 0.34 * (1 - suave(fina, fina + 0.5, dentro)) : 1)
    }
    luz += ruido(x * 5, y * 5) * 0.13 + ruido(x * 0.7, y * 0.7) * 0.12
    for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], pedra[k] * luz, cobre)
  }

  /** O cone de ardósia: dez águas, a luz de cada uma pela direção dela, fiadas em volta e a ponta clara. */
  function pintarChapeu(T, t) {
    const r = t.raio * 1.04
    const lados = 10
    cadaPixel(T, [t.x - r - 0.1, t.y - r - 0.1, t.x + r + 0.1, t.y + r + 0.1], (q, x, y) => {
      const a = Math.atan2(y - t.y, x - t.x)
      const eixo = ((Math.floor((a / (Math.PI * 2)) * lados) + 0.5) / lados) * Math.PI * 2
      const d = (comprimento(x - t.x, y - t.y) * Math.cos(a - eixo)) / Math.cos(Math.PI / lados)
      const cobre = 1 - suave(r - T.passo * 0.6, r + T.passo * 0.6, d)
      if (cobre <= 0) return
      const fiada = d / 0.24
      const sol = -(Math.cos(eixo) * SX + Math.sin(eixo) * SY)
      const luz = 1 + sol * 0.3 + (sorte(14, Math.floor(fiada), Math.floor((a * d) / 0.3)) - 0.5) * 0.14 - 0.2 * suave(0.75, 1, fiada - Math.floor(fiada)) * entre(1.4 - T.passo * 8, 0, 1) - 0.3 * suave(r - 0.12, r, d) + 0.3 * (1 - suave(0.02, 0.2, d))
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], ARDOSIA[k] * luz, cobre)
    })
  }

  function pintarPortao(T, p) {
    const [ux, uy] = [Math.cos(p.giro), Math.sin(p.giro)]
    const meio = p.r + 0.55
    cadaPixel(T, [p.x - p.vao - 2, p.y - p.vao - 2, p.x + p.vao + 2, p.y + p.vao + 2], (q, x, y) => {
      const u = (x - p.x) * ux + (y - p.y) * uy
      const v = (y - p.y) * ux - (x - p.x) * uy
      if (Math.abs(u) > p.vao / 2 + 0.6) return
      // A boca do portão: a rua escurece embaixo do arco, dos dois lados.
      const boca = (1 - suave(meio, meio + 1.1, Math.abs(v))) * 0.55
      if (Math.abs(v) >= meio && boca > 0) escurecer(q * 3, boca)
      const cobre = 1 - suave(meio - T.passo * 0.6, meio + T.passo * 0.6, Math.abs(v))
      if (cobre > 0) pintarPixel(q, x, y, meio - Math.abs(v), u + 50, Math.sign(v) * (-uy * SX + ux * SY), cobre, T.passo)
      const fenda = (1 - suave(0.1, 0.1 + T.passo, Math.abs(v - 0.35))) * (1 - suave(p.vao / 2 - 0.5, p.vao / 2 - 0.4, Math.abs(u)))
      if (fenda > 0) escurecer(q * 3, fenda * 0.75)
    })
  }
}
