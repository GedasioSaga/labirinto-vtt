/**
 * APOIO DAS TEIAS (22/12/2026): o fio de seda que a teia de canto, os fios esticados e o casulo dividem. Não é um
 * objeto: não tem registro nem ficha.
 *
 * Um fio é uma linha de pontos, com a meia grossura e a força de cada lugar. Os fios de uma peça viram uma TRAMA: os
 * trechos guardados por quadrado de 3 px, então cada pixel só mede os que passam perto dele. Sem os quadrados, uma teia
 * de quarenta fios media todos eles em todo pixel e passava de 60 ms.
 *
 * A trama inteira é UMA peça do motor, com textura própria: a sombra fina, o véu de pó e o fio, de baixo para cima; o
 * resto sai transparente. Os fios que se cruzam não somam (fica o mais forte), e o feixe junto do nó fecha num branco só.
 */
import { hash, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { ruido, type MaterialDaPeca, type Textura } from './motor'

/** A seda: branco acinzentado, nunca branco puro. */
export const FIO_DA_TEIA: Rgb = [0xe8, 0xea, 0xe5]
/** O pó velho entre os fios: um cinza médio, que escurece a pedra clara e acinzenta a terra. */
export const VEU_DA_TEIA: Rgb = [0xa9, 0xa8, 0x9f]
/** O fundo da dobra do véu, do lado da sombra. */
const DOBRA_DO_VEU: Rgb = [0x6c, 0x6c, 0x65]
const SOMBRA_DO_FIO: Rgb = [0x2e, 0x2c, 0x2a]
/** O material de toda trama: a cor sai da textura. */
export const SEDA: MaterialDaPeca = { classe: 'liso', rgb: FIO_DA_TEIA }
/** O escuro em que o pixel escuro demais é levantado: cinza. O da nogueira amarronzava a seda na sombra. */
export const ESCURO_DA_SEDA: Rgb = [0x4c, 0x4a, 0x46]

/** Um valor em `t`, de 0 no começo do fio a 1 na ponta; número solto = igual de ponta a ponta. */
export type AoLongo = number | ((t: number) => number)

export interface FioDeTeia {
  readonly pontos: readonly Ponto[]
  /** Meia grossura, em px do protótipo. */
  readonly meia: AoLongo
  /** Opacidade, de 0 a 1. */
  readonly forca: AoLongo
}

/** ax, ay, dx, dy, 1 / comprimento², meia grossura no começo e o quanto muda, força no começo e o quanto muda. */
const POR_TRECHO = 9
const LADO_DO_QUADRADO = 3
/** Até onde, da beira do fio, um pixel ainda o vê (px): a borda macia da sombra no nível mais baixo da imagem. */
const ALCANCE = 2.2

export interface Trama {
  readonly caixa: Caixa
  readonly trechos: Float64Array
  readonly colunas: number
  readonly linhas: number
  /** Os trechos que passam perto de cada quadrado, pelo começo deles em `trechos`. */
  readonly quadrados: readonly (readonly number[])[]
}

function em(v: AoLongo, t: number): number {
  return typeof v === 'number' ? v : v(t)
}

function limitar(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

/** Os trechos de um fio, com `t` medido pelo caminho andado. */
function porTrechos(saida: number[], fio: FioDeTeia): void {
  const andado = [0]
  for (let i = 1; i < fio.pontos.length; i += 1) {
    const [ax, ay] = fio.pontos[i - 1]
    const [bx, by] = fio.pontos[i]
    andado.push(andado[i - 1] + Math.hypot(bx - ax, by - ay))
  }
  const total = andado[andado.length - 1] || 1
  for (let i = 1; i < fio.pontos.length; i += 1) {
    const [ax, ay] = fio.pontos[i - 1]
    const [bx, by] = fio.pontos[i]
    const t0 = andado[i - 1] / total
    const t1 = andado[i] / total
    const m0 = em(fio.meia, t0)
    const f0 = em(fio.forca, t0)
    saida.push(ax, ay, bx - ax, by - ay, 1 / ((bx - ax) ** 2 + (by - ay) ** 2 || 1e-9), m0, em(fio.meia, t1) - m0, f0, em(fio.forca, t1) - f0)
  }
}

function distanciaAoTrecho(T: Float64Array, i: number, x: number, y: number): number {
  const px = x - T[i]
  const py = y - T[i + 1]
  const h = limitar((px * T[i + 2] + py * T[i + 3]) * T[i + 4], 0, 1)
  return Math.hypot(px - T[i + 2] * h, py - T[i + 3] * h)
}

/** Guarda os fios por quadrado. Devolve também a caixa deles, com a folga da borda e da sombra. */
export function tecerTrama(fios: readonly FioDeTeia[]): Trama {
  const lista: number[] = []
  for (const fio of fios) porTrechos(lista, fio)
  const trechos = Float64Array.from(lista)
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < trechos.length; i += POR_TRECHO) {
    const folga = Math.max(trechos[i + 5], trechos[i + 5] + trechos[i + 6]) + ALCANCE
    const [ax, ay, bx, by] = [trechos[i], trechos[i + 1], trechos[i] + trechos[i + 2], trechos[i + 1] + trechos[i + 3]]
    x0 = Math.min(x0, ax - folga, bx - folga)
    y0 = Math.min(y0, ay - folga, by - folga)
    x1 = Math.max(x1, ax + folga, bx + folga)
    y1 = Math.max(y1, ay + folga, by + folga)
  }
  const colunas = Math.max(1, Math.ceil((x1 - x0) / LADO_DO_QUADRADO))
  const linhas = Math.max(1, Math.ceil((y1 - y0) / LADO_DO_QUADRADO))
  const quadrados: number[][] = Array.from({ length: colunas * linhas }, () => [])
  const meiaDiagonal = (LADO_DO_QUADRADO * Math.SQRT2) / 2
  for (let i = 0; i < trechos.length; i += POR_TRECHO) {
    const perto = Math.max(trechos[i + 5], trechos[i + 5] + trechos[i + 6]) + ALCANCE
    const bx = trechos[i] + trechos[i + 2]
    const by = trechos[i + 1] + trechos[i + 3]
    const c0 = Math.max(0, Math.floor((Math.min(trechos[i], bx) - perto - x0) / LADO_DO_QUADRADO))
    const c1 = Math.min(colunas - 1, Math.floor((Math.max(trechos[i], bx) + perto - x0) / LADO_DO_QUADRADO))
    const l0 = Math.max(0, Math.floor((Math.min(trechos[i + 1], by) - perto - y0) / LADO_DO_QUADRADO))
    const l1 = Math.min(linhas - 1, Math.floor((Math.max(trechos[i + 1], by) + perto - y0) / LADO_DO_QUADRADO))
    for (let l = l0; l <= l1; l += 1) {
      for (let c = c0; c <= c1; c += 1) {
        if (distanciaAoTrecho(trechos, i, x0 + (c + 0.5) * LADO_DO_QUADRADO, y0 + (l + 0.5) * LADO_DO_QUADRADO) <= perto + meiaDiagonal) quadrados[l * colunas + c].push(i)
      }
    }
  }
  return { caixa: [x0, y0, x1, y1], trechos, colunas, linhas, quadrados }
}

/** A distância de mentira de quem está bem dentro ou bem fora da forma da trama (px). */
const LONGE = 9

/**
 * A forma da peça que pinta a trama: só os quadrados com fio ou véu, dentro do `limite`. O motor pula o resto antes de
 * chamar a textura, e numa teia o resto é metade da imagem.
 */
export function formaDaTrama(trama: Trama, limite: Caixa, veu?: (x: number, y: number) => number): Forma {
  const { caixa: [x0, y0], colunas, linhas, quadrados } = trama
  const tem = quadrados.map((trechos, i) => {
    if (trechos.length > 0) return true
    if (veu === undefined) return false
    const x = x0 + (i % colunas) * LADO_DO_QUADRADO
    const y = y0 + Math.floor(i / colunas) * LADO_DO_QUADRADO
    return [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].some(([a, b]) => veu(x + a * LADO_DO_QUADRADO, y + b * LADO_DO_QUADRADO) > 0)
  })
  const [lx0, ly0, lx1, ly1] = limite
  return {
    b: [Math.max(x0, lx0), Math.max(y0, ly0), Math.min(trama.caixa[2], lx1), Math.min(trama.caixa[3], ly1)],
    d: (x, y) => {
      if (x < lx0 || x > lx1 || y < ly0 || y > ly1) return LONGE
      const c = Math.floor((x - x0) / LADO_DO_QUADRADO)
      const l = Math.floor((y - y0) / LADO_DO_QUADRADO)
      return c >= 0 && l >= 0 && c < colunas && l < linhas && tem[l * colunas + c] ? -LONGE : LONGE
    },
  }
}

/** Abaixo disto, em pixels da imagem, o fio sumiria no tamanho de mesa. */
const MEIA_MINIMA_EM_PIXELS = 0.5

/**
 * O quanto os fios cobrem o ponto, de 0 a 1. `macio` = a largura da borda, em pixels da imagem. É a conta que pesa: roda
 * duas vezes em cada pixel, então o trecho longe demais sai pelo quadrado da distância, sem raiz.
 */
export function medirTrama(trama: Trama, x: number, y: number, escala: number, macio: number): number {
  const c = Math.floor((x - trama.caixa[0]) / LADO_DO_QUADRADO)
  const l = Math.floor((y - trama.caixa[1]) / LADO_DO_QUADRADO)
  if (c < 0 || l < 0 || c >= trama.colunas || l >= trama.linhas) return 0
  const T = trama.trechos
  let melhor = 0
  for (const i of trama.quadrados[l * trama.colunas + c]) {
    const px = x - T[i]
    const py = y - T[i + 1]
    const h = limitar((px * T[i + 2] + py * T[i + 3]) * T[i + 4], 0, 1)
    const fx = (px - T[i + 2] * h) * escala
    const fy = (py - T[i + 3] * h) * escala
    const meia = Math.max((T[i + 5] + T[i + 6] * h) * escala, MEIA_MINIMA_EM_PIXELS)
    const longe = fx * fx + fy * fy
    if (longe >= (meia + macio / 2) * (meia + macio / 2)) continue
    const cobre = 0.5 + (meia - Math.sqrt(longe)) / macio
    const forca = (cobre < 1 ? cobre : 1) * (T[i + 7] + T[i + 8] * h)
    if (forca > melhor) melhor = forca
  }
  return melhor
}

/**
 * O deslocamento no desenho que cai em (dx, dy) NA TELA depois do quarto de volta (`giro`, em graus) que o programa
 * pinta no móvel. Sem ele, a sombra e a luz pintadas na textura giravam junto com a peça.
 */
export function naTelaDoGiro(dx: number, dy: number, giro: number): Ponto {
  const quartos = ((Math.round(giro / 90) % 4) + 4) % 4
  return quartos === 1 ? [dy, -dx] : quartos === 2 ? [-dx, -dy] : quartos === 3 ? [-dy, dx] : [dx, dy]
}

/** Quanto a sombra do fio cai para baixo e para a direita (px), a força dela e a borda, mais larga que a do fio. */
const SOMBRA_X = 1.05
const SOMBRA_Y = 0.85
const FORCA_DA_SOMBRA = 0.5
const BORDA_DA_SOMBRA = 1.9
/** O fio velho não é igual de ponta a ponta: a força cai até esta fração em uns trechos. */
const FIO_FALHADO = 0.74

export interface PinturaDaTrama {
  readonly trama: Trama
  /** A força do véu de pó no ponto, de 0 a 1. */
  readonly veu?: (x: number, y: number) => number
  /** O véu mais claro (1: a cor do fio) ou mais escuro (-1: a dobra na sombra) que o pó, ponto a ponto. */
  readonly tomDoVeu?: (x: number, y: number) => number
  /** O quarto de volta do móvel, em graus: a sombra continua caindo para baixo e para a direita na tela. */
  readonly giro?: number
  readonly forcaDaSombra?: number
}

/** A sombra fina, o véu e o fio, de baixo para cima. */
export function texturaDaTrama({ trama, veu, tomDoVeu, giro = 0, forcaDaSombra = FORCA_DA_SOMBRA }: PinturaDaTrama): Textura {
  const [ox, oy] = naTelaDoGiro(SOMBRA_X, SOMBRA_Y, giro)
  return (_u, _v, x, y, p, s, escala) => {
    const sombra = medirTrama(trama, x - ox, y - oy, escala, BORDA_DA_SOMBRA) * forcaDaSombra
    const cobre = medirTrama(trama, x, y, escala, 1)
    const fio = cobre <= 0 ? 0 : cobre * (FIO_FALHADO + (1 - FIO_FALHADO) * limitar(0.5 + ruido(x * 0.22 + p.su, y * 0.22 + p.sv) * 1.6, 0, 1))
    const po = veu === undefined ? 0 : limitar(veu(x, y), 0, 1)
    const semVeu = 1 - po
    const semFio = 1 - fio
    const a = fio + (po + sombra * semVeu) * semFio
    s[5] = a
    if (a <= 0) return
    const tom = po === 0 || tomDoVeu === undefined ? 0 : limitar(tomDoVeu(x, y), -1, 1)
    const alvo = tom < 0 ? DOBRA_DO_VEU : FIO_DA_TEIA
    for (let q = 0; q < 3; q += 1) {
      const corDoVeu = VEU_DA_TEIA[q] + (alvo[q] - VEU_DA_TEIA[q]) * Math.abs(tom)
      s[q] = (FIO_DA_TEIA[q] * fio + (corDoVeu * po + SOMBRA_DO_FIO[q] * sombra * semVeu) * semFio) / a
    }
  }
}

/**
 * A mesma função lida de uma grade de 1 em 1 px, com média entre os quatro vizinhos. Para o que muda devagar (a dobra do
 * véu, a mancha de pó): a conta sai uma vez por px do protótipo, e não por pixel da imagem, que são de três a sete vezes mais.
 */
export function emGrade(f: (x: number, y: number) => number, [x0, y0, x1, y1]: Caixa): (x: number, y: number) => number {
  const W = Math.ceil(x1 - x0) + 2
  const H = Math.ceil(y1 - y0) + 2
  const v = new Float32Array(W * H)
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) v[j * W + i] = f(x0 + i, y0 + j)
  return (x, y) => {
    const a = limitar(x - x0, 0, W - 1.001)
    const b = limitar(y - y0, 0, H - 1.001)
    const i = Math.floor(a)
    const j = Math.floor(b)
    const [fa, fb, o] = [a - i, b - j, j * W + i]
    return (v[o] * (1 - fa) + v[o + 1] * fa) * (1 - fb) + (v[o + W] * (1 - fa) + v[o + W + 1] * fa) * fb
  }
}

/** O fio frouxo entre dois pontos: a barriga (px) cai para (`bx`, `by`), o lado para onde ele pende. */
export function fioFrouxo(a: Ponto, b: Ponto, bx: number, by: number, trechos = 6): Ponto[] {
  return Array.from({ length: trechos + 1 }, (_, i): Ponto => {
    const t = i / trechos
    const cai = 4 * t * (1 - t)
    return [a[0] + (b[0] - a[0]) * t + bx * cai, a[1] + (b[1] - a[1]) * t + by * cai]
  })
}

/** A ponta solta do fio que rompeu: sai de `de` no rumo dado e se enrola, cada passo virando mais (`vira`, em radianos). */
export function pontaSolta(de: Ponto, rumo: number, comprimento: number, vira: number, trechos = 7): Ponto[] {
  const pontos: Ponto[] = [de]
  let a = rumo
  for (let i = 1; i <= trechos; i += 1) {
    a += (vira * i * 2) / (trechos * (trechos + 1))
    const passo = (comprimento / trechos) * (1.25 - (0.5 * i) / trechos)
    const [x, y] = pontos[i - 1]
    pontos.push([x + Math.cos(a) * passo, y + Math.sin(a) * passo])
  }
  return pontos
}

/** A cada quantos px a lanugem solta um fiapo, a meia grossura dele e a força onde ele nasce. */
const PASSO_DA_LANUGEM = 1.7
const MEIA_DA_LANUGEM = 0.24
const FORCA_DA_LANUGEM = 0.4

/**
 * A lanugem do fio velho: fibras de 2 a 4 px que se descolam dele quase paralelas e se curvam para fora; `tamanho`
 * encurta todas. Retas e de través, elas liam como espinho de roseira.
 */
export function lanugem(pontos: readonly Ponto[], semente: number, tamanho = 1): FioDeTeia[] {
  const fiapos: FioDeTeia[] = []
  let n = 0
  for (let i = 1; i < pontos.length; i += 1) {
    const [ax, ay] = pontos[i - 1]
    const [bx, by] = pontos[i]
    const quantos = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / PASSO_DA_LANUGEM))
    for (let k = 0; k < quantos; k += 1, n += 1) {
      const t = (k + hash(n, 1, semente)) / quantos
      const lado = hash(n, 2, semente) < 0.5 ? 1 : -1
      const rumo = Math.atan2(by - ay, bx - ax) + (hash(n, 5, semente) < 0.3 ? Math.PI : 0) + lado * (0.14 + 0.3 * hash(n, 3, semente))
      const longe = (2 + 2.6 * hash(n, 4, semente) ** 1.6) * tamanho
      fiapos.push({ pontos: pontaSolta([ax + (bx - ax) * t, ay + (by - ay) * t], rumo, longe, lado * (0.5 + 0.9 * hash(n, 6, semente)), 3), meia: MEIA_DA_LANUGEM, forca: (u) => FORCA_DA_LANUGEM * (1 - 0.55 * u) })
    }
  }
  return fiapos
}

/** O pingo de seda onde um fio se prende no outro. */
export function pingo(x: number, y: number, meia: number, forca: number): FioDeTeia {
  return { pontos: [[x, y], [x + 0.01, y]], meia, forca }
}
