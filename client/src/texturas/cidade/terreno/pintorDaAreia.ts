/**
 * O CHÃO DE AREIA: pinta o azulejo inteiro com as dunas do terreno, no lugar da grama. A altura sai de `relevoDaAreia.js`
 * numa grade de poucos pixels; a inclinação dá a face clara e a face na sombra, e uma varredura no rumo do sol dá a sombra
 * que uma duna joga na outra. As ondas do vento, o cascalho e o brilho do metal são ponto a ponto.
 */
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { entre, mistura, sorte, suave, type Ponto } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { arcoNoPonto, type Ima } from '../../../regras/cidade/emVolta/magnetismo'
import { criarDunas, lerCampoDaAreia, type CampoDaAreia, type Dunas } from '../../../regras/cidade/emVolta/relevoDaAreia'
import { ruido } from '../../../regras/cidade/mar/curvas'
import type { QualTerreno, TerrenoVisto } from '../../../types/mapa/terrenoDaCidade'
import type { Azulejo } from '../pintor'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const VOLTA = Math.PI * 2
/** Quadrados de sombra por quadrado de altura, com o sol do meio do dia. */
const DEITADA = 1.05
/** Areia clara, areia no sol, areia na sombra, o fundo entre as dunas e o chão pisado em volta da cidade. */
interface TintasDaAreia {
  readonly base: Cor
  readonly sol: Cor
  readonly sombra: Cor
  readonly vale: Cor
  readonly pisada: Cor
  readonly funda: Cor
}
export const TINTAS_DA_AREIA: Readonly<Record<QualTerreno, TintasDaAreia>> = {
  deserto: { base: [214, 178, 130], sol: [240, 212, 164], sombra: [160, 116, 84], vale: [196, 160, 120], pisada: [190, 160, 124], funda: [70, 46, 52] },
  ferro: { base: [70, 69, 75], sol: [116, 119, 130], sombra: [27, 27, 35], vale: [57, 54, 57], pisada: [86, 78, 77], funda: [10, 10, 16] },
}
/** A ferrugem dos vales: a beira do veio e o miolo dele. */
export const [FERRUGEM_FUNDA, FERRUGEM]: readonly [Cor, Cor] = [[96, 56, 42], [176, 104, 60]]
const LUZ_DO_METAL: Cor = [214, 221, 232]
const CANAIS = [0, 1, 2] as const // as const: o índice de cada cor da tinta

export interface PintorDaAreia {
  /** `estica`: quantas vezes a sombra das dunas passa da do meio-dia. */
  trocar: (terreno: TerrenoVisto, vento: Ponto, campo: CampoDaAreia, estica: number) => void
  /** Cobre o azulejo inteiro, em cor cheia. `pisada`: de 0 a 1, o quanto se anda ali. `imas`: as pedras magnéticas ao alcance dele. */
  pintar: (T: Azulejo, pisada: (x: number, y: number) => number, imas: readonly Ima[]) => void
  /** Para onde o vento sopra. */
  rumo: () => Ponto
}

export function criarPintorDaAreia(cor: Float32Array, S: number): PintorDaAreia {
  let atual: { readonly t: TerrenoVisto; readonly campo: CampoDaAreia; readonly dunas: Dunas } | null = null
  /** Grade do azulejo: altura, sombra e luz de cada ponto. Cresce uma vez e fica. */
  let H = new Float32Array(0)
  let teto = H
  let luz = H
  let deitada = DEITADA

  return { trocar, pintar, rumo: () => atual?.dunas.rumo ?? [1, 0] }

  function trocar(t: TerrenoVisto, vento: Ponto, campo: CampoDaAreia, estica: number): void {
    deitada = DEITADA * estica
    atual = { t, campo, dunas: criarDunas(t, vento) }
  }

  /** A grade: `n` pontos de lado a cada `cada` pixels, com folga em cima e à esquerda, de onde a sombra vem. */
  function erguer(T: Azulejo, dunas: Dunas, campo: CampoDaAreia): { readonly cada: number; readonly folga: number; readonly n: number } {
    const cada = T.nivel <= 1 ? 4 : 2
    const g = cada * T.passo
    const folga = Math.min(96, Math.ceil((dunas.maior * deitada) / g) + 2)
    const n = S / cada + folga + 3
    if (H.length < n * n) {
      H = new Float32Array(n * n)
      teto = new Float32Array(n * n)
      luz = new Float32Array(n * n)
    }
    for (let j = 0, q = 0; j < n; j += 1) {
      const y = T.y0 + (j - folga) * g
      for (let i = 0; i < n; i += 1, q += 1) {
        const x = T.x0 + (i - folga) * g
        H[q] = dunas.altura(x, y, lerCampoDaAreia(campo, 'longe', x, y))
      }
    }
    // Cada fila herda da de cima a altura da sombra, já descida o quanto o sol desce nesse passo.
    const [desvio, desce] = [SX / SY, g / SY / deitada]
    const [d0, f] = [Math.ceil(desvio), Math.ceil(desvio) - desvio]
    for (let j = 0, q = 0; j < n; j += 1) for (let i = 0; i < n; i += 1, q += 1) {
      const deCima = j > 0 && i >= d0 ? teto[q - n - d0] * (1 - f) + teto[q - n - d0 + 1] * f - desce : 0
      teto[q] = Math.max(H[q], deCima)
    }
    for (let j = 0; j < n - 1; j += 1) for (let i = 0; i < n - 1; i += 1) {
      const q = j * n + i
      const gx = (H[q + 1] - H[q] + H[q + n + 1] - H[q + n]) / (2 * g)
      const gy = (H[q + n] - H[q] + H[q + n + 1] - H[q + 1]) / (2 * g)
      luz[q] = (gx * SX + gy * SY) / Math.sqrt(1 + gx * gx + gy * gy)
    }
    return { cada, folga, n }
  }

  /** Em volta das pedras a onda larga o vento e segue o campo delas. */
  function pintar(T: Azulejo, pisada: (x: number, y: number) => number, imas: readonly Ima[]): void {
    if (atual === null) return
    const { t, campo, dunas } = atual
    const { cada, folga, n } = erguer(T, dunas, campo)
    const deFerro = t.qual === 'ferro'
    const C = TINTAS_DA_AREIA[t.qual]
    // De longe a onda fina é menor que o pixel: some antes de virar chuvisco.
    const finas = entre(1.25 - T.passo * 9, 0, 1)
    const largas = entre(1.3 - T.passo * 3, 0, 1)
    const graos = entre(1.4 - T.passo * 12, 0, 1)
    const { ferrugem = 0, brilho = 0 } = t
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      const v = (py + 0.5) / cada + folga
      const [j, fv] = [Math.floor(v), v - Math.floor(v)]
      // A luz mora no meio de cada casa da grade.
      const [jl, gv] = [Math.floor(v - 0.5), v - 0.5 - Math.floor(v - 0.5)]
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const u = (px + 0.5) / cada + folga
        const [i, fu] = [Math.floor(u), u - Math.floor(u)]
        const k = j * n + i
        const h = mistura(mistura(H[k], H[k + 1], fu), mistura(H[k + n], H[k + n + 1], fu), fv)
        const cima = mistura(mistura(teto[k], teto[k + 1], fu), mistura(teto[k + n], teto[k + n + 1], fu), fv)
        const [il, gu] = [Math.floor(u - 0.5), u - 0.5 - Math.floor(u - 0.5)]
        const l = jl * n + il
        let s = mistura(mistura(luz[l], luz[l + 1], gu), mistura(luz[l + n], luz[l + n + 1], gu), gv)
        const chato = 1 - suave(0.04, 0.75, h)
        const largo = ruido(x * 0.045 + 9, y * 0.045)
        const medio = ruido(x * 0.23, y * 0.23 + 60)
        const pisado = pisada(x, y)
        // A face abrigada é lisa: a areia escorrega nela e apaga a onda.
        const lisa = 1 - suave(0.1, 0.34, Math.abs(s)) * 0.75
        const ao = dunas.aoVento(x, y) + medio * 2.6 + h * 1.1
        let [puxa, arco, aberto] = [0, 0, 0]
        for (const ima of imas) {
          const p = arcoNoPonto(ima, x, y)
          if (p !== null && p.forca > puxa) [puxa, arco, aberto] = [p.forca, p.arco, p.aberto]
        }
        const doVento = (1 - suave(0.12, 0.34, puxa)) * lisa * (1 - pisado * 0.85)
        let fina = 0
        if (finas > 0 && doVento > 0) fina = Math.sin(ao * (VOLTA / 0.56) + ruido(x * 1.3, y * 1.3) * 2.4) * (deFerro ? 0.05 : 0.07) * finas * doVento
        if (largas > 0 && doVento > 0) fina += Math.sin(ao * (VOLTA / 2.7) + largo * 9) * 0.045 * largas * doVento
        if (puxa > 0.12) fina += (Math.sin(arco * VOLTA * 3.1 + medio * 2.6) * 0.12 + Math.sin(arco * VOLTA * 8.3 + medio * 4) * 0.06 * finas) * suave(0.12, 0.4, puxa) * aberto * (0.75 + largo) * Math.max(largas, 0.5)
        s += fina
        const claro = suave(0, 0.36, s)
        const escuro = suave(0.02, 0.4, -s)
        const mancha = 1 + largo * 0.13 + medio * 0.05 + ruido(x * 7, y * 7) * 0.05 * graos + ruido(x * 19, y * 19) * 0.07 * graos
        const o = q * 3
        const doVale = chato * entre(0.5 + largo * 1.1 + medio * 0.5, 0, 1)
        for (const e of CANAIS) {
          let c = mistura(C.base[e], C.vale[e], doVale)
          c = mistura(c, C.sol[e], claro)
          c = mistura(c, C.sombra[e], escuro)
          c = mistura(c, C.pisada[e], pisado * 0.7)
          cor[o + e] = c * mancha
        }
        if (deFerro) metal(o, x, y, s, h, T.passo, ferrugem * (1 - pisado * 0.5), brilho)
        else if (graos > 0 && chato > 0.2) cascalho(o, x, y, chato * graos)
        const naSombra = suave(0.02, 0.3, cima - h)
        if (naSombra > 0) for (const e of CANAIS) cor[o + e] = mistura(cor[o + e], C.funda[e], naSombra * (deFerro ? 0.42 : 0.36))
      }
    }
  }

  /** Pedrinhas soltas onde o vento limpou a areia. */
  function cascalho(o: number, x: number, y: number, quanto: number): void {
    const [a, b] = [Math.floor(x * 3.1), Math.floor(y * 3.1)]
    const h = sorte(521, a, b)
    if (h > 0.2 + ruido(x * 0.12, y * 0.12 + 5) * 0.5) return
    const [dx, dy] = [x * 3.1 - a - 0.25 - sorte(522, a, b) * 0.5, y * 3.1 - b - 0.25 - sorte(523, a, b) * 0.5]
    const r = 0.1 + h * 0.6
    const d = Math.sqrt(dx * dx + dy * dy * 1.5)
    if (d > r + 0.12) return
    const f = d < r ? 0.72 - (dx * SX + dy * SY) / r * 0.24 : 0.8 + (d - r) * 1.6
    for (const e of CANAIS) cor[o + e] *= mistura(1, f, quanto)
  }

  /** Ferrugem no fundo dos vales, o fio de luz na costa das dunas e os grãos que faíscam. */
  function metal(o: number, x: number, y: number, s: number, h: number, passo: number, ferrugem: number, brilho: number): void {
    let v = 0
    if (ferrugem > 0) {
      const torce = ruido(x * 0.11, y * 0.11) * 7
      // A beira esfarela: lisa, ela parece mangueira.
      const esfarela = ruido(x * 0.9 + 60, y * 0.9) * 0.05 + ruido(x * 3.3, y * 3.3 + 60) * 0.045
      const a = Math.abs(ruido(x * 0.06 + torce * 0.05 + 20, y * 0.06 + torce * 0.04)) * 2 + esfarela
      // O veio nasce e morre: sem isto ele fecha em laço, como rabisco.
      const vive = suave(-0.2, 0.1, ruido(x * 0.05 + 130, y * 0.05) + ruido(x * 0.2, y * 0.2 + 130) * 0.4)
      const b = Math.abs(ruido(x * 0.15 + 70, y * 0.15 + torce * 0.06)) * 2 + esfarela * 1.6
      const fio = Math.max(1 - a / (0.03 + ferrugem * 0.11), (1 - b / (0.02 + ferrugem * 0.07)) * 0.75 * vive)
      v = entre(fio, 0, 1) * (1 - suave(0.25, 1.1, h)) * entre(0.55 + ferrugem * 0.7, 0, 1) * (0.45 + vive * 0.55)
      // Em volta do veio a areia inteira fica parda.
      const parda = entre(0.55 - a * 1.1, 0, 1) * ferrugem * (1 - suave(0.4, 1.6, h)) * 0.6
      const poro = 0.88 + ruido(x * 2.3, y * 2.3) * 0.34 + ruido(x * 13, y * 13) * 0.2 * entre(1.4 - passo * 12, 0, 1)
      for (const e of CANAIS) {
        cor[o + e] = mistura(cor[o + e], FERRUGEM_FUNDA[e], parda)
        cor[o + e] = mistura(cor[o + e], mistura(FERRUGEM_FUNDA[e], FERRUGEM[e], v) * poro, suave(0, 0.55, v) * 0.88)
      }
    }
    // O metal não clareia por igual: ele acende numa inclinação só, em faixa.
    const faixa = Math.exp(-(((s - 0.24) / 0.05) ** 2)) * 0.42 + Math.exp(-(((s - 0.47) / 0.1) ** 2)) * 0.5
    let f = faixa * brilho * (1 - v * 0.8) * (0.75 + ruido(x * 0.7, y * 0.7) * 0.7)
    if (passo < 0.12) {
      const [a, b] = [Math.floor(x * 13), Math.floor(y * 13)]
      const g = sorte(531, a, b)
      if (g < 0.012 * brilho * entre(s * 4, 0.08, 1)) f = Math.max(f, 0.25 + g * 30)
    }
    if (f > 0) for (const e of CANAIS) cor[o + e] = mistura(cor[o + e], LUZ_DO_METAL[e], Math.min(0.85, f))
  }
}
