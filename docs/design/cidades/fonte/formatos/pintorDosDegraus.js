/**
 * OS DEGRAUS da cidade em anéis: cada muralha segura um terraço mais alto que o de fora. Aqui nascem o paredão de pedra no pé
 * dela e a sombra larga que o degrau joga no terraço de baixo. O resto da cidade não sabe que há altura.
 */
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { Blocos, caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../contas.js'
import { cadaPixel, suave } from '../pincel.js'

/** O paredão sai do muro e desce em talude. */
const TALUDE = 3.4
const PEDRA = [139, 130, 118]
const FORCA_DA_SOMBRA = 0.5

/** `sol`: para onde a sombra vai, por quadrado de altura. */
export function criarPintorDosDegraus({ cor, escurecer, sol: [SX, SY] }) {
  const longe = new Float32Array(S * S)
  const altura = new Float32Array(S * S)
  const paraFora = [new Float32Array(S * S), new Float32Array(S * S)]
  const aoLongo = new Float32Array(S * S)
  let trechos = null
  return { trocarCena, medir, pintarTalude, sombrear }

  function trocarCena(cena) {
    trechos = null
    for (const m of cena.muralhas) {
      if (!m.degrau) continue
      trechos ||= new Blocos(16)
      for (const linha of m.linhas) {
        let s = 0
        for (let i = 1; i < linha.length; i += 1) {
          const [a, b] = [linha[i - 1], linha[i]]
          trechos.por(caixaDosPontos([a, b], m.degrau * 1.3 + TALUDE + 2), { a, b, s, r: m.largura / 2, alto: m.degrau })
          s += comprimento(b[0] - a[0], b[1] - a[1])
        }
      }
    }
  }

  /** De cada pixel até a muralha mais perto, contado só para fora dela; o muro corre com a cidade à direita. */
  function medir(T) {
    const perto = trechos ? trechos.perto(T.caixa) : []
    if (!perto.length) return false
    longe.fill(99)
    for (const t of perto) {
      const l = comprimento(t.b[0] - t.a[0], t.b[1] - t.a[1]) || 1
      const [ux, uy] = [(t.b[0] - t.a[0]) / l, (t.b[1] - t.a[1]) / l]
      cadaPixel(T, caixaDosPontos([t.a, t.b], t.alto * 1.3 + TALUDE + 1), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) - t.r
        if (d >= Math.abs(longe[q])) return
        const lado = (x - t.a[0]) * uy - (y - t.a[1]) * ux
        longe[q] = lado > 0 ? d : -Math.max(0.01, d)
        altura[q] = t.alto
        paraFora[0][q] = uy
        paraFora[1][q] = -ux
        aoLongo[q] = t.s + entre((x - t.a[0]) * ux + (y - t.a[1]) * uy, 0, l)
      })
    }
    return true
  }

  function pintarTalude(T) {
    for (let py = 0, q = 0; py < S; py += 1) {
      for (let px = 0; px < S; px += 1, q += 1) {
        const d = longe[q]
        if (d < -0.4 || d > TALUDE + 1) continue
        const [x, y] = [T.x0 + px * T.passo, T.y0 + py * T.passo]
        const fim = TALUDE + ruido(x * 0.5, y * 0.5) * 0.9 + ruido(x * 1.9, y * 1.9) * 0.35
        const cobre = 1 - suave(fim - 0.5, fim, d)
        if (cobre <= 0) continue
        const fiada = Math.floor(d / 0.8)
        const k = aoLongo[q] / 1.7 + (fiada % 2) * 0.5
        const junta = Math.min(k - Math.floor(k), 1 - (k - Math.floor(k)), (d / 0.8 - fiada) * 0.6)
        const daLuz = -(paraFora[0][q] * SX + paraFora[1][q] * SY)
        const luz = (0.86 + sorte(17, fiada, Math.floor(k)) * 0.16 + daLuz * 0.2 - 0.12 * (1 - d / TALUDE)) * (1 - 0.22 * (1 - suave(0, 0.1 + T.passo, junta)) * entre(1.5 - T.passo * 3, 0, 1)) + ruido(x * 2.3, y * 2.3) * 0.1
        for (let i = 0; i < 3; i += 1) cor[q * 3 + i] = mistura(cor[q * 3 + i], PEDRA[i] * luz, cobre)
      }
    }
  }

  /** Por cima dos telhados do terraço de baixo: comprida do lado que dá as costas para o sol. */
  function sombrear() {
    for (let q = 0; q < S * S; q += 1) {
      const d = longe[q]
      if (d < 0 || d > 40) continue
      const comprida = altura[q] * (paraFora[0][q] * SX + paraFora[1][q] * SY)
      const f = comprida > 0.4 ? (1 - suave(comprida * 0.72, comprida + 0.6, d)) * FORCA_DA_SOMBRA : 0
      const noPe = (1 - suave(0, 1.6, d)) * 0.3
      if (Math.max(f, noPe) > 0.01) escurecer(q * 3, Math.max(f, noPe))
    }
  }
}
