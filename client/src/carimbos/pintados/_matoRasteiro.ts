/**
 * O RETALHO visto de cima (não é carimbo): a mancha de beira torta das ilhas de mato e da folhagem escura, os lugares da
 * beira onde nasce cada folha e a lâmina rente ao chão.
 *
 * A mancha é uma soma de LÓBULOS (discos que se puxam), menos os FUROS. Com ela pronta, a beira se acha sozinha: os pontos
 * onde a distância é zero, com um vão mínimo entre dois e fora de ordem. Folha a passo certo em volta fazia uma coroa.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import type { Caixa, Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type OpcoesDaPeca, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { formaDaFolha, LUZ_X, LUZ_Y, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** Um disco da mancha, em px do protótipo, já girado. */
export interface Lobulo {
  readonly x: number
  readonly y: number
  readonly raio: number
}

export interface Mancha extends Forma {
  /** Se ali a beira mais perto é a de um furo. */
  noFuro(x: number, y: number): boolean
}

export interface JeitoDaMancha {
  readonly semente: number
  /** Até quantos px de distância um lóbulo puxa o outro. */
  readonly liga: number
  /** Quanto a beira anda para dentro e para fora (px), e quantos px tem cada onda. */
  readonly torta: number
  readonly onda: number
}

/** A segunda onda da beira, mais miúda: o tamanho e a força dela em frações da primeira. */
const MIUDA = 0.42
const FORCA_DA_MIUDA = 0.4
/** Quanto a onda do furo é menor que a da beira. */
const TORTA_DO_FURO = 0.7

/** Passo da grade em que a mancha é medida (px): entre dois nós, a distância é a média deles. */
const PASSO = 1.5

/**
 * A mancha é medida uma vez, numa grade, e lida dali: o pintor pergunta a distância de cada texel várias vezes (a forma, a
 * sombra, o vão), e refazer a conta dos lóbulos em todos custava mais que as lâminas.
 */
export function mancha(lobulos: readonly Lobulo[], furos: readonly Lobulo[], j: JeitoDaMancha): Mancha {
  const caixa: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  const folga = j.torta * 0.5 + j.liga * 0.25 + PASSO
  for (const l of lobulos) {
    caixa[0] = Math.min(caixa[0], l.x - l.raio - folga)
    caixa[1] = Math.min(caixa[1], l.y - l.raio - folga)
    caixa[2] = Math.max(caixa[2], l.x + l.raio + folga)
    caixa[3] = Math.max(caixa[3], l.y + l.raio + folga)
  }
  const [x0, y0, x1, y1] = caixa
  const sx = hash(j.semente, 1, 31) * 200
  const sy = hash(j.semente, 2, 31) * 200
  const deFora = (x: number, y: number): number => {
    let d = Infinity
    for (const l of lobulos) {
      const e = Math.hypot(x - l.x, y - l.y) - l.raio
      const h = Math.max(0, j.liga - Math.abs(d - e)) / j.liga
      d = Math.min(d, e) - (h * h * j.liga) / 4
    }
    return d + ruido(x / j.onda + sx, y / j.onda + sy) * j.torta + ruido(x / (j.onda * MIUDA) + sy, y / (j.onda * MIUDA) + sx) * j.torta * FORCA_DA_MIUDA
  }
  const doFuro = (x: number, y: number): number => {
    let d = Infinity
    for (const f of furos) d = Math.min(d, Math.hypot(x - f.x, y - f.y) - f.raio)
    return d + ruido(x / j.onda + sy, y / j.onda + sx) * j.torta * TORTA_DO_FURO
  }
  const nx = Math.ceil((x1 - x0) / PASSO) + 2
  const ny = Math.ceil((y1 - y0) / PASSO) + 2
  const grade = new Float32Array(nx * ny)
  for (let i = 0; i < grade.length; i += 1) {
    const x = x0 + (i % nx) * PASSO
    const y = y0 + Math.floor(i / nx) * PASSO
    grade[i] = furos.length === 0 ? deFora(x, y) : Math.max(deFora(x, y), -doFuro(x, y))
  }
  const d = (x: number, y: number): number => {
    const gx = (x - x0) / PASSO
    const gy = (y - y0) / PASSO
    if (gx < 0 || gy < 0 || gx >= nx - 1 || gy >= ny - 1) return folga
    const i = Math.floor(gx)
    const k = Math.floor(gy) * nx + i
    const tx = gx - i
    const ty = gy - Math.floor(gy)
    const cima = grade[k] + (grade[k + 1] - grade[k]) * tx
    const baixo = grade[k + nx] + (grade[k + nx + 1] - grade[k + nx]) * tx
    return cima + (baixo - cima) * ty
  }
  return { b: caixa as Caixa, d, noFuro: (x, y) => furos.length > 0 && -doFuro(x, y) > deFora(x, y) }
}

/** Um lugar da beira: o ponto e para onde fica o lado de fora, em radianos. */
export interface Lugar {
  readonly x: number
  readonly y: number
  readonly fora: number
  /** O número dele no sorteio. */
  readonly numero: number
}

/** O passo da diferença que diz para que lado a beira olha (px). */
const DIFERENCA = 0.8

/** Os pontos em que a mancha tem `fundo` px (0 = a beira), sorteados, com pelo menos `vao` px entre dois. */
export function naBeira(m: Mancha, fundo: number, vao: number, semente: number): Lugar[] {
  const [x0, y0, x1, y1] = m.b
  const nx = Math.ceil((x1 - x0) / PASSO) + 1
  const ny = Math.ceil((y1 - y0) / PASSO) + 1
  const campo = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) campo[j * nx + i] = m.d(x0 + i * PASSO, y0 + j * PASSO) + fundo
  const achados: { x: number; y: number; ordem: number }[] = []
  const cruza = (i: number, j: number, di: number, dj: number): void => {
    if (i + di >= nx || j + dj >= ny) return
    const a = campo[j * nx + i]
    const b = campo[(j + dj) * nx + i + di]
    if (a < 0 === b < 0) return
    const t = a / (a - b)
    achados.push({ x: x0 + (i + di * t) * PASSO, y: y0 + (j + dj * t) * PASSO, ordem: hash(j * nx + i, di, semente) })
  }
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      cruza(i, j, 1, 0)
      cruza(i, j, 0, 1)
    }
  }
  achados.sort((p, q) => p.ordem - q.ordem)
  const lugares: Lugar[] = []
  for (const { x, y } of achados) {
    if (lugares.some((l) => Math.hypot(l.x - x, l.y - y) < vao)) continue
    const gx = m.d(x + DIFERENCA, y) - m.d(x - DIFERENCA, y)
    const gy = m.d(x, y + DIFERENCA) - m.d(x, y - DIFERENCA)
    lugares.push({ x, y, fora: Math.atan2(gy, gx), numero: lugares.length })
  }
  return lugares
}

/** Os pontos do miolo, com pelo menos `fundo` px até a beira e `vao` px entre dois. */
export function noMiolo(m: Mancha, fundo: number, vao: number, semente: number): Lugar[] {
  const [x0, y0, x1, y1] = m.b
  const tentativas = Math.ceil((((x1 - x0) * (y1 - y0)) / (vao * vao)) * 5)
  const lugares: Lugar[] = []
  for (let i = 0; i < tentativas; i += 1) {
    const x = x0 + hash(i, 1, semente) * (x1 - x0)
    const y = y0 + hash(i, 2, semente) * (y1 - y0)
    if (m.d(x, y) > -fundo) continue
    if (lugares.some((l) => Math.hypot(l.x - x, l.y - y) < vao)) continue
    lugares.push({ x, y, fora: hash(i, 3, semente) * Math.PI * 2, numero: lugares.length })
  }
  return lugares
}

/** A cor de uma lâmina rente ao chão, do pé para a ponta. */
export interface TonsDaLamina {
  readonly pe: Rgb
  readonly corpo: Rgb
  readonly ponta: Rgb
}

export interface PinturaDaRente extends OpcoesDaPeca {
  /** Quanto a metade virada para a luz clareia, e a outra escurece. */
  readonly dobra: number
  /** Até onde a lâmina ainda está saindo do capim, em fração do comprimento: ali ela aparece aos poucos. */
  readonly nasce: number
}

/** Meia largura, em px, da passagem entre a metade clara e a escura. */
const MEIA_DA_DOBRA = 0.7

/**
 * A lâmina rente: sem chanfro e sem risco em volta, como as do chão de capim. Quem a separa das vizinhas é o pé escuro, a
 * ponta clara e a sombra curta na de baixo. O pé some no capim: à vista, ele fazia da lâmina uma folha solta.
 */
export function porRente(c: ContextoDoCarimbo, cena: Cena, f: Folha, tons: TonsDaLamina, o: PinturaDaRente): void {
  const { dobra, nasce, ...resto } = o
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const paraALuz = -si * LUZ_X + co * LUZ_Y
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const t = Math.min(1, Math.max(0, (dx * co + dy * si) / f.comprimento))
    const e = -dx * si + dy * co - f.curva * f.comprimento * t * t
    const de = t < 0.5 ? tons.pe : tons.corpo
    const a = t < 0.5 ? tons.corpo : tons.ponta
    const k = t < 0.5 ? t * 2 : t * 2 - 1
    s[0] = de[0] + (a[0] - de[0]) * k
    s[1] = de[1] + (a[1] - de[1]) * k
    s[2] = de[2] + (a[2] - de[2]) * k
    s[3] += dobra * paraALuz * Math.min(1, Math.max(-1, e / MEIA_DA_DOBRA))
    if (t < nasce) s[5] = (t / nasce) * (t / nasce) * (3 - (2 * t) / nasce)
  }
  cena.partes.push(c.peca(formaDaFolha(f), { classe: 'folha', rgb: tons.corpo }, { textura, bisel: 0, contorno: 0, ...resto }))
}
