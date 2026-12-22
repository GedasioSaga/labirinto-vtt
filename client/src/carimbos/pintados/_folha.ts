/**
 * A FOLHA vista de cima, a peça de toda planta pintada (não é carimbo): uma forma por distância, da folha gorda da copa
 * à lâmina fina do capim, e a textura dela, dobrada pela nervura. A metade virada para a luz clareia e a outra
 * escurece, então a folha lê de qualquer lado sem risco de contorno.
 */
import { hash, misturar, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import type { ContextoDoCarimbo } from './pintura'

/** De onde vem a luz no chão, de cima à esquerda: a mesma dos móveis. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61
export const VOLTA = Math.PI * 2

export interface Folha {
  /** O pé da folha, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  readonly largura: number
  /** Quanto a ponta sai de lado, em fração do comprimento: 0 = reta. */
  readonly curva: number
  /** De 0 (mais larga no meio) a 1 (mais larga perto do pé). */
  readonly bojo: number
  /** De 0 (ponta fina) a 0,8 (ponta gorda). */
  readonly cheia: number
}

const PASSOS_DA_CAIXA = 8

/** Meia largura da folha a `t` do comprimento (0 = pé, 1 = ponta). */
function meiaLargura(f: Folha, t: number): number {
  const s = t + f.bojo * t * (1 - t)
  const q = 4 * s * (1 - s)
  return (f.largura / 2) * q * (1 + f.cheia * (1 - q))
}

export function formaDaFolha(f: Folha): Forma {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const M = f.largura / 2
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i <= PASSOS_DA_CAIXA; i += 1) {
    const t = i / PASSOS_DA_CAIXA
    const meio = f.curva * L * t * t
    // Um pouco mais que a meia largura: entre dois passos a borda passa dela.
    const w = meiaLargura(f, t) * 1.06 + 0.2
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
      if (u <= 0) return Math.hypot(u, v)
      if (u >= L) return Math.hypot(u - L, v - f.curva * L)
      const t = u / L
      const e = v - f.curva * L * t * t
      const s = t + f.bojo * t * (1 - t)
      const q = 4 * s * (1 - s)
      const w = M * q * (1 + f.cheia * (1 - q))
      const dw = (M * (1 + f.cheia * (1 - 2 * q)) * 4 * (1 - 2 * s) * (1 + f.bojo * (1 - 2 * t))) / L
      const m = 2 * f.curva * t + (e >= 0 ? dw : -dw)
      return (Math.abs(e) - w) / Math.sqrt(1 + m * m)
    },
  }
}

/** Meia largura, em px, da passagem entre as duas metades. */
const MEIA_DA_DOBRA = 0.55

/** A folha dobrada: a metade que olha para a luz clareia `dobra`, a outra escurece o mesmo tanto. */
export function texturaDaFolha(f: Folha, dobra: number, nervura: number): Textura {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  // Quanto a metade de v > 0 olha para a luz.
  const paraALuz = -si * LUZ_X + co * LUZ_Y
  return (_u, _v, x, y, p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const t = (dx * co + dy * si) / f.comprimento
    const e = -dx * si + dy * co - f.curva * f.comprimento * t * t
    const lado = e > MEIA_DA_DOBRA ? 1 : e < -MEIA_DA_DOBRA ? -1 : e / MEIA_DA_DOBRA
    s[3] += dobra * paraALuz * lado + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.05
    const perto = 1 - Math.abs(e) / 0.5
    if (perto > 0 && t > 0.06 && t < 0.88) s[3] -= nervura * perto
  }
}

/** Um tom de uma escada de cores (`k` de 0 à última), misturado entre os dois degraus vizinhos. */
export function tomDaEscada(escada: readonly Rgb[], k: number): Rgb {
  const preso = Math.min(escada.length - 1, Math.max(0, k))
  const i = Math.min(escada.length - 2, Math.floor(preso))
  return misturar(escada[i], escada[i + 1], preso - i)
}

export interface PinturaDaFolha extends OpcoesDaPeca {
  readonly dobra?: number
  readonly nervura?: number
}

/** Põe a folha na cena, por cima do que já está lá. */
export function porFolha(c: ContextoDoCarimbo, cena: Cena, f: Folha, cor: Rgb, o: PinturaDaFolha): void {
  const { dobra = 0.08, nervura = 0.05, ...resto } = o
  cena.partes.push(c.peca(formaDaFolha(f), { classe: 'folha', rgb: cor }, { textura: texturaDaFolha(f, dobra, nervura), ...resto }))
}

/** O sorteio de uma peça: sempre o mesmo para o mesmo desenho. */
export function sorteioDaPeca(semente: number, salto: number): (i: number, k: number) => number {
  return (i, k) => hash(i, k, salto + semente * 97)
}
