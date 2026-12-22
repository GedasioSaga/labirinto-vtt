/**
 * O FIO DE CAPIM visto de cima (não é carimbo): a peça das touceiras, do capim seco, da franja do barranco e do capim de
 * margem. A lâmina de `_capimETufos.ts` é larga no meio e fina nas duas pontas, como folha; o fio corre com a mesma largura
 * quase até o fim, e a ponta cai de lado. Com a lâmina, a touceira de quarenta folhas lia como suculenta.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

export interface Fio {
  /** O pé, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Do pé para a ponta, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  /** A largura no trecho cheio, em px. */
  readonly largura: number
  /** Quanto a barriga sai de lado, em fração do comprimento. */
  readonly arco: number
  /** Quanto a ponta sai de lado, na mesma medida: o fio que cai. */
  readonly gancho: number
  /** A largura no pé, em fração da cheia. */
  readonly pe: number
  /** Como afina: 0 = lança, que afina por igual; 1 = fita, que só afina no fim. */
  readonly fita: number
  /** Só um pedaço do fio, de `de` a `ate` (frações do comprimento), cortado reto: é como se faz o fio partido. */
  readonly de?: number
  readonly ate?: number
}

const PASSOS_DA_CAIXA = 10
/** De onde (fração do comprimento) o fio já tem a largura cheia. */
const ENCHE_ATE = 0.3
/** A meia largura da ponta, em px: mais fina que isto ela cai entre dois pontos da arte e vira pontilhado. */
const PONTA_MINIMA = 0.15
/** De onde a ponta já some no chão, e com quanta força ela acaba: sem isto o fio terminava cortado, como palito. */
const PONTA_SOME = 0.8
const PONTA_ACABA = 0.25

function meiaLargura(f: Fio, t: number): number {
  const enche = t >= ENCHE_ATE ? 1 : f.pe + ((1 - f.pe) * t) / ENCHE_ATE
  return Math.max(PONTA_MINIMA, (f.largura / 2) * enche * (1 - t * (1 - f.fita + f.fita * t * t)))
}

/** Quanto o meio do fio sai de lado a `t` do comprimento, em px. */
function desvio(f: Fio, t: number): number {
  return f.comprimento * (4 * f.arco * t * (1 - t) + f.gancho * t * t * t)
}

export function formaDoFio(f: Fio): Forma {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const { de = 0, ate = 1 } = f
  for (let i = 0; i <= PASSOS_DA_CAIXA; i += 1) {
    const t = de + ((ate - de) * i) / PASSOS_DA_CAIXA
    const meio = desvio(f, t)
    // Um pouco mais que a meia largura: entre dois passos a borda passa dela.
    const w = M * 1.1 + 0.2
    for (const v of [meio - w, meio + w]) {
      const x = f.x + t * L * co - v * si
      const y = f.y + t * L * si + v * co
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      const dx = x - f.x
      const dy = y - f.y
      const u = dx * co + dy * si
      const v = -dx * si + dy * co
      if (u <= 0 && de === 0) return Math.hypot(u, v) - M * f.pe
      if (u >= L && ate === 1) return Math.hypot(u - L, v - f.gancho * L) - PONTA_MINIMA
      const t = Math.min(ate, Math.max(de, u / L))
      const e = v - desvio(f, t)
      const m = 4 * f.arco * (1 - 2 * t) + 3 * f.gancho * t * t
      const doLado = (Math.abs(e) - meiaLargura(f, t)) / Math.sqrt(1 + m * m)
      const doCorte = Math.max(de * L - u, u - ate * L)
      return (de > 0 || ate < 1) && doCorte > doLado ? doCorte : doLado
    },
  }
}

/**
 * O fio PARTIDO: o mesmo fio em dois pedaços, com o de fora virado `vira` radianos em volta do vinco (a `em` do
 * comprimento). Os dois guardam a largura e a cor do fio inteiro, e por isso o vinco não tem degrau.
 */
export function partido(f: Fio, em: number, vira: number): readonly [Fio, Fio] {
  const L = f.comprimento
  const v = desvio(f, em)
  const emX = f.x + em * L * Math.cos(f.rumo) - v * Math.sin(f.rumo)
  const emY = f.y + em * L * Math.sin(f.rumo) + v * Math.cos(f.rumo)
  const rumo = f.rumo + vira
  return [
    { ...f, ate: em },
    { ...f, de: em, rumo, x: emX - em * L * Math.cos(rumo) + v * Math.sin(rumo), y: emY - em * L * Math.sin(rumo) - v * Math.cos(rumo) },
  ]
}

export interface TintaDoFio {
  readonly cor: Rgb
  /** O risco claro no meio dele, e quanto ele cobre (0 a 1). */
  readonly fio: Rgb
  readonly forcaDoFio: number
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  /** A cor do pé, no fundo da planta; até onde ela cobre e onde acaba (frações do comprimento). */
  readonly fundo: Rgb
  readonly pe: number
  readonly peCheio: number
  readonly peFim: number
  /** Até onde o fio ainda está nascendo (do chão, ou de onde o pedaço começa): ali ele aparece aos poucos. 0 = inteiro. */
  readonly nasce?: number
  /** A cor da ponta, de onde ela começa e quanto cobre. */
  readonly ponta?: { readonly cor: Rgb; readonly desde: number; readonly forca: number }
  /** O vinco do fio partido (fração do comprimento): um risco escuro atravessado. */
  readonly vinco?: number
}

/** Meia grossura do risco do vinco, em px, e quanto ele escurece. */
const VINCO = 0.55
const VINCO_ESCURO = 0.2

const MEIA_DA_DOBRA = 0.5
/** Quanto a ponta do lado da luz clareia, e a do outro lado escurece. */
const VIRADA_DA_PONTA = 0.13
/** Quanto a luz lava a cor onde bate: só clareando, o verde da ponta ia a neon. */
const LAVA = 1.1

function pintar(s: Float32Array, cor: Rgb, k: number): void {
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
}

function preso(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

export function texturaDoFio(f: Fio, tinta: TintaDoFio): Textura {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  // Quanto a metade de v > 0 olha para a luz, e quanto a ponta dele olha.
  const metade = -si * LUZ_X + co * LUZ_Y
  const virada = co * LUZ_X + si * LUZ_Y
  const { ponta, nasce = 0, vinco } = tinta
  const comeco = f.de ?? 0
  return (_u, _v, x, y, p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const t = (dx * co + dy * si) / f.comprimento
    const e = -dx * si + dy * co - desvio(f, preso(t))
    const lado = e > MEIA_DA_DOBRA ? 1 : e < -MEIA_DA_DOBRA ? -1 : e / MEIA_DA_DOBRA
    if (ponta !== undefined && t > ponta.desde) pintar(s, ponta.cor, Math.min(1, ((t - ponta.desde) / (1 - ponta.desde)) * 1.6) * ponta.forca)
    const w = meiaLargura(f, preso(t))
    // O risco é um terço do fio, nunca mais fino que o que ainda aparece, e some perto do pé e da ponta.
    const meia = Math.max(0.26, w * 0.32)
    const risco = preso((meia - Math.abs(e)) / 0.3 + 0.5) * preso((t - 0.14) * 4) * preso((0.97 - t) * 5)
    if (risco > 0) pintar(s, tinta.fio, risco * tinta.forcaDoFio)
    if (t > PONTA_SOME) s[5] = 1 - (1 - PONTA_ACABA) * preso((t - PONTA_SOME) / (1 - PONTA_SOME)) ** 2
    if (nasce > comeco && t < nasce) {
      const n = preso((t - comeco) / (nasce - comeco))
      s[5] = n * n * (3 - 2 * n)
    }
    const q = preso((tinta.peFim - t) / (tinta.peFim - tinta.peCheio))
    if (q > 0) pintar(s, tinta.fundo, q * q * (3 - 2 * q) * tinta.pe)
    const luz = tinta.dobra * metade * lado + VIRADA_DA_PONTA * virada * preso(t)
    if (luz > 0) {
      const cinza = (s[0] + s[1] + s[2]) / 3
      for (let i = 0; i < 3; i += 1) s[i] += (cinza - s[i]) * luz * LAVA
    }
    if (vinco !== undefined) s[3] -= VINCO_ESCURO * preso(1.5 - (Math.abs(t - vinco) * f.comprimento) / VINCO)
    s[3] += luz + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.06
  }
}

export interface PoseDoFio {
  readonly semente: number
  /** Quantos px a barriga (`alto`) e a ponta (`solta`) estão acima do chão: é o que solta a sombra. */
  readonly alto?: number
  readonly solta?: number
  /** A força da sombra no chão; 0 = nenhuma. */
  readonly sombra: number
  readonly bisel?: number
  readonly contorno?: number
  /** A sombra dele nos de baixo. */
  readonly projeta?: number
  readonly alfa?: number
}

/** A sombra do fio no chão: o mesmo pé; a barriga e a ponta andam para o lado contrário da luz, cada uma pela sua altura. */
export function sombraDoFio(f: Fio, alto: number, solta: number): Forma {
  // O deslocamento da ponta, em px do chão, e a parte dele ao longo do fio e de lado.
  const sx = -LUZ_X * solta
  const sy = -LUZ_Y * solta
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const px = co * f.comprimento + sx
  const py = si * f.comprimento + sy
  const deLado = si * LUZ_X - co * LUZ_Y
  return formaDoFio({ ...f, rumo: Math.atan2(py, px), comprimento: Math.hypot(px, py), arco: f.arco + (alto * deLado) / f.comprimento })
}

/** Põe o fio na cena, por cima do que já está lá, com a sombra dele no chão. */
export function porFio(c: ContextoDoCarimbo, cena: Cena, f: Fio, tinta: TintaDoFio, o: PoseDoFio): void {
  if (o.sombra > 0) cena.sombras.push({ forma: sombraDoFio(f, o.alto ?? 0, o.solta ?? 0), z: 1.6, suave: 1.1, forca: o.sombra })
  cena.partes.push(
    c.peca(formaDoFio(f), { classe: 'folha', rgb: tinta.cor }, {
      textura: texturaDoFio(f, tinta),
      bisel: o.bisel ?? 0.45,
      contorno: o.contorno ?? 0.08,
      alfa: o.alfa ?? 1,
      semente: o.semente,
      projeta: { dist: 1.2, forca: o.projeta ?? 0.28, suave: 0.9 },
    }),
  )
}
