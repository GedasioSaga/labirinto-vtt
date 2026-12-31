/**
 * O PINTOR DOS CAMPOS (P66): a neve, a mata fechada, o pântano e a terra seca em volta da cidade, com as contas do protótipo aprovado
 * (`docs/design/cidades/fonte/terreno/pintorDoCampo.js`). Ali eles se pintam por cima da grama; aqui a grama é uma textura à parte, e o grão dela
 * nasce junto. Quem decide onde há campo e corta a beira é `pintorDoTerreno.ts`.
 */
import { entre, mistura, sorte, suave, type Blocos, type Cantos, type Ponto } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { ruido } from '../../../regras/cidade/mar/curvas'
import type { CampoVisto, QualCampo } from '../../../types/mapa/terrenoDaCidade'
import type { Azulejo } from '../pintor'
import type { FerramentasDoPintor } from '../pintorDaMuralha'

const GRAMA: Cor = [122, 146, 88]
const NEVE: Cor = [232, 237, 243]
const NEVE_NA_SOMBRA: Cor = [176, 192, 216]
const DEGELO: Cor = [122, 113, 98]
const FOLHAS: readonly [Cor, Cor] = [[62, 76, 42], [98, 86, 52]]
const LODO: readonly [Cor, Cor] = [[88, 94, 56], [66, 74, 50]]
const BEIRA_DO_LODO: Cor = [58, 56, 38]
const AGUA_PARADA: readonly [rasa: Cor, funda: Cor] = [[62, 80, 66], [36, 50, 48]]
const LENTILHA: Cor = [112, 138, 66]
const BARRO: readonly [Cor, Cor] = [[196, 162, 112], [164, 126, 84]]
const FENDA: Cor = [92, 68, 46]
const CAPIM_SECO: Cor = [186, 166, 92]
const BRUMA: Cor = [206, 214, 206]
/** Lado de cada placa do chão rachado, em casas. */
const PLACA = 1.7
/** De longe a fenda é mais fina que um ponto da tela. */
const PASSO_DA_FENDA = 0.2
/** De um lugar ao outro dos 64, em casas. */
const DE_LUGAR_EM_LUGAR = 7.3
const LARGURA_DA_BEIRA = 0.5

interface PontoDoChao {
  readonly c: number
  readonly x: number
  readonly y: number
  /** O mesmo ponto no ruído, que começa num lugar diferente em cada cidade. */
  readonly u: number
  readonly v: number
  /** A luz do grão da grama, de 0 a 255. */
  readonly luz: number
  /** Quanto a cidade pisa aqui, de 0 a 1: ali a neve derrete e a poça não junta. */
  readonly pisada: number
  readonly passo: number
}

export interface PintorDoCampo {
  pintarChao: (T: Azulejo, campo: CampoVisto, pisadaEm: (x: number, y: number) => number) => void
  /** A neve na beira da calçada, a poeira na rua do lugar seco e a bruma que passa por cima dela. */
  naRua: (T: Azulejo, campo: CampoVisto, ruas: Blocos<TrechoDaRua>) => void
  nosTelhados: (T: Azulejo, campo: CampoVisto, casas: Blocos<Cantos>) => void
}

export interface TrechoDaRua {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
}

export function criarPintorDoCampo({ cor, alfa, lado: S, cadaPixel, pintar }: Pick<FerramentasDoPintor, 'lado' | 'cadaPixel'> & {
  readonly cor: Float32Array
  readonly alfa: Float32Array
  readonly pintar: (q: number, tinta: Cor, a: number, f?: number) => void
}): PintorDoCampo {
  const daRua = new Float32Array(S * S)

  function por(c: number, tinta: Cor, a: number, f = 1): void {
    cor[c] = mistura(cor[c], tinta[0] * f, a)
    cor[c + 1] = mistura(cor[c + 1], tinta[1] * f, a)
    cor[c + 2] = mistura(cor[c + 2], tinta[2] * f, a)
  }
  function porEntre(c: number, [de, ate]: readonly [Cor, Cor], t: number, a: number, f = 1): void {
    cor[c] = mistura(cor[c], mistura(de[0], ate[0], t) * f, a)
    cor[c + 1] = mistura(cor[c + 1], mistura(de[1], ate[1], t) * f, a)
    cor[c + 2] = mistura(cor[c + 2], mistura(de[2], ate[2], t) * f, a)
  }

  function neve({ c, x, y, u, v, luz, pisada, passo }: PontoDoChao, { camada = 0 }: CampoVisto): void {
    const [larga, meia] = [ruido(u * 0.045, v * 0.045), ruido(u * 0.21, v * 0.21)]
    por(c, DEGELO, 0.5 + pisada * 0.2, 0.62 + luz / 260)
    const cobre = suave(-0.32, 0.12, camada * 1.5 - 0.75 + larga * 0.6 + meia * 0.4 + ruido(x * 1.4, y * 1.4) * 0.12 - pisada * (1.25 - camada * 0.55))
    if (cobre <= 0) return
    // O monte de neve tem um lado na luz e outro na sombra; o relevo sai da mesma conta das manchas.
    const monte = (meia - ruido(u * 0.21 + 0.16, v * 0.21 + 0.24)) * 1.7 + (passo < 0.2 ? (ruido(u * 0.9, v * 0.9) - ruido(u * 0.9 + 0.2, v * 0.9 + 0.3)) * 0.5 : 0)
    porEntre(c, [NEVE_NA_SOMBRA, NEVE], entre(0.72 - monte + (luz - 112) / 420, 0, 1), cobre * 0.96)
  }

  function mata({ c, u, v, luz, pisada }: PontoDoChao): void {
    const n = ruido(u * 0.13, v * 0.13) * 0.7 + ruido(u * 0.7, v * 0.7) * 0.4
    porEntre(c, FOLHAS, entre(0.42 + n, 0, 1), 0.74 * (1 - pisada * 0.7), 0.6 + luz / 250)
  }

  function pantano({ c, u, v, luz, pisada, passo }: PontoDoChao, { pocas = 0, bruma = 0 }: CampoVisto): void {
    const n = ruido(u * 0.1, v * 0.1) * 0.6 + ruido(u * 0.5, v * 0.5) * 0.4
    porEntre(c, LODO, entre(0.5 + n, 0, 1), 0.78 * (1 - pisada * 0.6), 0.62 + luz / 260)
    // A poça segue o fundo do terreno: braços compridos, não moedas.
    const fundo = 0.22 - Math.abs(ruido(u * 0.035, v * 0.035) + ruido(u * 0.11, v * 0.11) * 0.35) + (pocas - 0.5) * 0.34 + ruido(u * 0.6, v * 0.6) * 0.05 - pisada * 1.6
    const beira = suave(-0.05, 0.02, fundo)
    if (beira > 0) {
      por(c, BEIRA_DO_LODO, beira * 0.55)
      const nitido = Math.max(0.008, passo * 0.02)
      const agua = suave(0.02 - nitido, 0.02 + nitido, fundo)
      if (agua > 0) {
        const p = suave(0.02, 0.2, fundo)
        porEntre(c, AGUA_PARADA, p, agua * 0.94, 1 + ruido(u * 0.4, v * 2.2) * 0.1)
        const verde = suave(0.12, 0.3, ruido(u * 0.33 + 9, v * 0.33) + ruido(u * 2.4, v * 2.4) * 0.35 - p * 0.25)
        if (verde > 0) por(c, LENTILHA, verde * agua * 0.8, 0.85 + ruido(u * 5, v * 5) * 0.22)
      }
    }
    const nevoa = daBruma(u, v, bruma)
    if (nevoa > 0) por(c, BRUMA, nevoa)
  }

  /** Quanto a bruma cobre este ponto, de 0 a 1. */
  function daBruma(u: number, v: number, bruma: number): number {
    return bruma <= 0 ? 0 : suave(0.02, 0.6, ruido(u * 0.03, v * 0.045) + ruido(u * 0.1, v * 0.14) * 0.4 + bruma * 0.5 - 0.2) * bruma * 0.62
  }

  function seca({ c, u, v, luz, pisada, passo }: PontoDoChao, { rachado = 0, capim = 0 }: CampoVisto): void {
    const n = ruido(u * 0.07, v * 0.07) * 0.7 + ruido(u * 0.42, v * 0.42) * 0.4
    porEntre(c, BARRO, entre(0.5 + n, 0, 1), 0.92 - pisada * 0.35, 0.72 + luz / 420)
    const tufo = suave(0.16, 0.42, ruido(u * 0.09 + 31, v * 0.09) + ruido(u * 1.3, v * 1.3) * 0.4 + capim * 0.5 - 0.3)
    if (tufo > 0) por(c, CAPIM_SECO, tufo * 0.6 * (1 - pisada), 0.86 + ruido(u * 6, v * 6) * 0.24)
    if (passo > PASSO_DA_FENDA) return
    const onde = suave(-0.05, 0.2, rachado * 0.9 - 0.42 - n * 0.7 - tufo * 0.4 - pisada)
    if (onde > 0) por(c, FENDA, onde * (1 - suave(0.03, 0.06 + passo, ateAFenda(u, v))) * 0.75)
  }

  const PINTAM: Readonly<Record<QualCampo, (p: PontoDoChao, campo: CampoVisto) => void>> = { neve, mata, pantano, seca }

  return {
    pintarChao(T, campo, pisadaEm) {
      const pinta = PINTAM[campo.qual]
      const o = campo.onde * DE_LUGAR_EM_LUGAR
      for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
        const [x, y] = [T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo]
        const grao = 1 + ruido(x * 0.31, y * 0.31) * 0.1 + ruido(x * 2.3, y * 2.3) * 0.12 + ruido(x * 7, y * 7) * 0.1
        const c = q * 3
        cor[c] = GRAMA[0] * grao
        cor[c + 1] = GRAMA[1] * grao
        cor[c + 2] = GRAMA[2] * grao
        pinta({ c, x, y, u: x + o, v: y - o, luz: cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11, pisada: pisadaEm(x, y), passo: T.passo }, campo)
      }
    },
    naRua(T, campo, ruas) {
      if (campo.qual === 'mata') return
      const [tinta, quanto]: readonly [Cor, number] = campo.qual === 'neve' ? [NEVE, (campo.camada ?? 0) * 0.6] : [BARRO[0], 0.32]
      const o = campo.onde * DE_LUGAR_EM_LUGAR
      daRua.fill(9)
      for (const { a, b, r } of ruas.perto(T.caixa)) {
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
        const l2 = dx * dx + dy * dy
        const m = r + LARGURA_DA_BEIRA
        cadaPixel(T, [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m], (q, x, y) => {
          const t = l2 === 0 ? 0 : entre(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1)
          const d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - r
          if (d < daRua[q]) daRua[q] = d
        })
      }
      for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) {
        const d = daRua[q]
        if (d > LARGURA_DA_BEIRA) continue
        const [x, y] = [T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo]
        if (campo.qual === 'pantano') {
          const nevoa = d > 0 ? 0 : daBruma(x + o, y - o, campo.bruma ?? 0)
          if (nevoa > 0) pintar(q, BRUMA, nevoa)
          continue
        }
        const f = suave(-1.1, 0.1, d + ruido(x * 0.6, y * 0.6) * 0.9 + ruido(x * 3, y * 3) * 0.2) * quanto
        if (f > 0) pintar(q, tinta, f)
      }
    },
    nosTelhados(T, campo, casas) {
      const { telhados = 0 } = campo
      if (campo.qual !== 'neve' || telhados <= 0) return
      for (const P of casas.perto(T.caixa)) {
        const [[ax, ay], [bx, by], , [dx, dy]] = P
        const [ux, uy, vx, vy] = [bx - ax, by - ay, dx - ax, dy - ay]
        const [l, p] = [ux * ux + uy * uy, vx * vx + vy * vy]
        const meu = sorte(573, Math.round(ax * 4), Math.round(ay * 4)) * 0.5 - 0.25
        const [xs, ys] = [P.map(([x]) => x), P.map(([, y]) => y)]
        cadaPixel(T, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], (q, x, y) => {
          if (alfa[q] < 0.5) return
          const [s, t] = [((x - ax) * ux + (y - ay) * uy) / l, ((x - ax) * vx + (y - ay) * vy) / p]
          if (s < 0 || s > 1 || t < 0 || t > 1) return
          const c = q * 3
          const luz = (cor[c] * 0.3 + cor[c + 1] * 0.59 + cor[c + 2] * 0.11) / alfa[q]
          // No lado da sombra ela demora a derreter.
          const cobre = suave(-0.12, 0.2, telhados * 1.5 - 0.72 + meu + (96 - luz) / 260 + ruido(x * 0.7, y * 0.7) * 0.55 + ruido(x * 2.6, y * 2.6) * 0.16)
          if (cobre > 0) por(c, NEVE, cobre * 0.9, (0.7 + luz / 380) * alfa[q])
        })
      }
    },
  }
}

/** Quanto falta até a fenda mais perto: a divisa entre duas placas de barro. */
function ateAFenda(x: number, y: number): number {
  const [i, j] = [Math.floor(x / PLACA), Math.floor(y / PLACA)]
  let [d1, d2] = [9, 9]
  for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) {
    const dx = (i + a + 0.5 + (sorte(571, i + a, j + b) - 0.5) * 0.9) * PLACA - x
    const dy = (j + b + 0.5 + (sorte(572, i + a, j + b) - 0.5) * 0.9) * PLACA - y
    const d = Math.hypot(dx, dy)
    if (d < d1) [d1, d2] = [d, d1]
    else if (d < d2) d2 = d
  }
  return d2 - d1
}
