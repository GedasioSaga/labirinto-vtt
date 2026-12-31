/** O PINTOR DOS CAMPOS: a neve, a mata, o pântano e a terra seca por cima da grama já pintada. Só roda quando a cena tem `campo`. */
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { numeroDoChao } from '../chao/escolhasDoChao.js'
import { caixaDosPontos, entre, mistura, ruido, sorte } from '../contas.js'
import { cadaPixel, suave } from '../pincel.js'

const NEVE = [232, 237, 243]
const NEVE_NA_SOMBRA = [176, 192, 216]
const DEGELO = [122, 113, 98]
const FOLHAS = [[62, 76, 42], [98, 86, 52]]
const LODO = [[88, 94, 56], [66, 74, 50]]
const AGUA_PARADA = [[62, 80, 66], [36, 50, 48]]
const LENTILHA = [112, 138, 66]
const BARRO = [[196, 162, 112], [164, 126, 84]]
const CAPIM_SECO = [186, 166, 92]
const BRUMA = [206, 214, 206]
/** Lado de cada placa do chão rachado, em quadrados. */
const PLACA = 1.7

/** A pedra e o metal são os mesmos do chão da cidade: `chao/materiais.js`. */
const DE_MATERIAL = { pedra: numeroDoChao('pedra'), metal: numeroDoChao('metal') }

export function criarPintorDoCampo({ cor, daRua, materiais }) {
  let campo = null
  let hora = 'dia'
  return { trocarCena, pintarChao, pintarRuas, nevarNosTelhados, porCima }

  function trocarCena(cena) {
    campo = cena.campo || null
    hora = cena.hora || 'dia'
  }

  /** `pisadaEm(x, y)`: quanto a cidade pisa aqui. Na rua e na porta de casa a neve derrete e a poça não junta. */
  function pintarChao(T, pisadaEm) {
    if (DE_MATERIAL[campo.qual]) {
      deMaterial(T, pisadaEm, DE_MATERIAL[campo.qual])
      return
    }
    const pinta = { neve, mata, pantano, seca }[campo.qual]
    const o = campo.onde * 7.3
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const c = q * 3
        const luz = cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11
        pinta(c, x, y, x + o, y - o, luz, pisadaEm(x, y), T.passo)
      }
    }
  }

  function deMaterial(T, pisadaEm, qual) {
    materiais.abrir(T, new Set([qual]), campo.onde, hora)
    const { P } = materiais
    for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
      const [x, y] = [T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo]
      materiais.pintar(qual, q, x, y, pisadaEm(x, y), campo)
      for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = P[k]
    }
  }

  function por(c, tinta, a, f = 1) {
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k] * f, a)
  }

  function neve(c, x, y, u, v, luz, pisada, passo) {
    const larga = ruido(u * 0.045, v * 0.045)
    const meia = ruido(u * 0.21, v * 0.21)
    por(c, DEGELO, 0.5 + pisada * 0.2, 0.62 + luz / 260)
    const cobre = suave(-0.32, 0.12, campo.camada * 1.5 - 0.75 + larga * 0.6 + meia * 0.4 + ruido(x * 1.4, y * 1.4) * 0.12 - pisada * (1.25 - campo.camada * 0.55))
    if (cobre <= 0) return
    // O monte de neve tem um lado na luz e outro na sombra; o relevo sai da mesma conta das manchas.
    const monte = (meia - ruido(u * 0.21 + 0.16, v * 0.21 + 0.24)) * 1.7 + (passo < 0.2 ? (ruido(u * 0.9, v * 0.9) - ruido(u * 0.9 + 0.2, v * 0.9 + 0.3)) * 0.5 : 0)
    const sol = entre(0.72 - monte + (luz - 112) / 420, 0, 1)
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(NEVE_NA_SOMBRA[k], NEVE[k], sol), cobre * 0.96)
  }

  function mata(c, x, y, u, v, luz, pisada) {
    const n = ruido(u * 0.13, v * 0.13) * 0.7 + ruido(u * 0.7, v * 0.7) * 0.4
    const folha = entre(0.42 + n, 0, 1)
    const [a, b] = FOLHAS
    const f = 0.6 + luz / 250
    const quanto = 0.74 * (1 - pisada * 0.7)
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(a[k], b[k], folha) * f, quanto)
  }

  function pantano(c, x, y, u, v, luz, pisada, passo) {
    const n = ruido(u * 0.1, v * 0.1) * 0.6 + ruido(u * 0.5, v * 0.5) * 0.4
    const [a, b] = LODO
    const f = 0.62 + luz / 260
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(a[k], b[k], entre(0.5 + n, 0, 1)) * f, 0.78 * (1 - pisada * 0.6))
    // A poça segue o fundo do terreno: braços compridos, não moedas.
    const fundo = 0.22 - Math.abs(ruido(u * 0.035, v * 0.035) + ruido(u * 0.11, v * 0.11) * 0.35) + (campo.pocas - 0.5) * 0.34 + ruido(u * 0.6, v * 0.6) * 0.05 - pisada * 1.6
    const beira = suave(-0.05, 0.02, fundo)
    if (beira <= 0) return
    por(c, [58, 56, 38], beira * 0.55)
    const nitido = Math.max(0.008, passo * 0.02)
    const agua = suave(0.02 - nitido, 0.02 + nitido, fundo)
    if (agua <= 0) return
    const p = suave(0.02, 0.2, fundo)
    const brilho = 1 + ruido(u * 0.4, v * 2.2) * 0.1
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(AGUA_PARADA[0][k], AGUA_PARADA[1][k], p) * brilho, agua * 0.94)
    const verde = suave(0.12, 0.3, ruido(u * 0.33 + 9, v * 0.33) + ruido(u * 2.4, v * 2.4) * 0.35 - p * 0.25)
    if (verde > 0) por(c, LENTILHA, verde * agua * 0.8, 0.85 + ruido(u * 5, v * 5) * 0.22)
  }

  function seca(c, x, y, u, v, luz, pisada, passo) {
    const n = ruido(u * 0.07, v * 0.07) * 0.7 + ruido(u * 0.42, v * 0.42) * 0.4
    const [a, b] = BARRO
    const f = 0.72 + luz / 420
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(a[k], b[k], entre(0.5 + n, 0, 1)) * f, 0.92 - pisada * 0.35)
    const tufo = suave(0.16, 0.42, ruido(u * 0.09 + 31, v * 0.09) + ruido(u * 1.3, v * 1.3) * 0.4 + campo.capim * 0.5 - 0.3)
    if (tufo > 0) por(c, CAPIM_SECO, tufo * 0.6 * (1 - pisada), 0.86 + ruido(u * 6, v * 6) * 0.24)
    if (passo > 0.2) return
    const onde = suave(-0.05, 0.2, campo.rachado * 0.9 - 0.42 - n * 0.7 - tufo * 0.4 - pisada)
    if (onde > 0) por(c, [92, 68, 46], onde * (1 - suave(0.03, 0.06 + passo, naFenda(u, v))) * 0.75)
  }

  /** Quanto falta até a fenda mais perto: a divisa entre duas placas de barro. */
  function naFenda(x, y) {
    const [i, j] = [Math.floor(x / PLACA), Math.floor(y / PLACA)]
    let [d1, d2] = [9, 9]
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
      const dx = (i + a + 0.5 + (sorte(571, i + a, j + b) - 0.5) * 0.9) * PLACA - x
      const dy = (j + b + 0.5 + (sorte(572, i + a, j + b) - 0.5) * 0.9) * PLACA - y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < d1) [d1, d2] = [d, d1]
      else if (d < d2) d2 = d
    }
    return d2 - d1
  }

  /** A neve que fica na beira da calçada e a poeira na rua do lugar seco. */
  function pintarRuas(T) {
    if (campo.qual !== 'neve' && campo.qual !== 'seca') return
    const [tinta, quanto] = campo.qual === 'neve' ? [NEVE, campo.camada * 0.8] : [BARRO[0], 0.42]
    for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
      const d = daRua[q]
      if (d > 0.5) continue
      const [x, y] = [T.x0 + px * T.passo, T.y0 + py * T.passo]
      const f = suave(-1.1, 0.1, d + ruido(x * 0.6, y * 0.6) * 0.9 + ruido(x * 3, y * 3) * 0.2) * quanto * 0.75
      if (f > 0) por(q * 3, tinta, f)
    }
  }

  function nevarNosTelhados(T) {
    if (campo.qual !== 'neve' || campo.telhados <= 0) return
    for (const t of T.telhados) {
      if (t.aberta) continue
      const P = t.cantos
      const meu = sorte(573, Math.round(P[0][0] * 4), Math.round(P[0][1] * 4)) * 0.5 - 0.25
      cadaPixel(T, caixaDosPontos(P), (q, x, y) => {
        for (let i = 0; i < P.length; i += 1) {
          const [a, b] = [P[i], P[(i + 1) % P.length]]
          if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return
        }
        const c = q * 3
        const luz = cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11
        // No lado da sombra ela demora a derreter.
        const cobre = suave(-0.12, 0.2, campo.telhados * 1.5 - 0.72 + meu + (96 - luz) / 260 + ruido(x * 0.7, y * 0.7) * 0.55 + ruido(x * 2.6, y * 2.6) * 0.16)
        if (cobre > 0) por(c, NEVE, cobre * 0.9, 0.7 + luz / 380)
      })
    }
  }

  function porCima(T) {
    if (campo.qual !== 'pantano' || campo.bruma <= 0) return
    for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
      const [x, y] = [T.x0 + px * T.passo + campo.onde, T.y0 + py * T.passo]
      const f = suave(0.02, 0.6, ruido(x * 0.03, y * 0.045) + ruido(x * 0.1, y * 0.14) * 0.4 + campo.bruma * 0.5 - 0.2)
      if (f > 0) por(q * 3, BRUMA, f * campo.bruma * 0.62)
    }
  }
}
