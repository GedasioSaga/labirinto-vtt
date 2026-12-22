/**
 * AJUDANTE DA FAMÍLIA "Tapetes e peles" (22/12/2026): o que o tapete redondo, o liso e o rasgado dividem.
 *
 * - O PANO DE UMA COR SÓ. Sem desenho para segurar o olho, quem diz que aquilo é pano é a luz: as ondas largas de um
 *   tapete que não ficou bem esticado, as faixas de meada (cada novelo pegou a tinta um pouco diferente) e a trama, que
 *   só aparece de perto. Trama forte vira xadrez no zoom de jogo; onda nenhuma vira cartolina.
 * - O FILETE corre a uma distância fixa da beira, em px: esticar o tapete não o engorda nem o afasta.
 * - O VINCO é a dobra mansa de quem ficou enrolado: um lado pega a luz, o outro fica na sombra.
 * - A FRANJA é risquinho por risquinho, com o chão aparecendo no meio, e vai por baixo do corpo.
 * - A FORMA GUARDADA: a beira rasgada e o pelo custam caro por ponto. A grade mede cada ponto uma vez só, quando o
 *   pintor passa por ele, e o corpo, o fiapo e a sombra leem a mesma conta.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { Forma } from './formas'
import { contato, luminanciaLinear, ruido, type Cena } from './motor'
import { cobre, SOMBRA_DO_TAPETE, tingir } from './tapete'

/** Para que lado do chão está a luz: em cima à esquerda, a mesma do motor. */
export const LUZ_X = -0.79
export const LUZ_Y = -0.61
export const VOLTA = Math.PI * 2

const CREME: Rgb = [232, 223, 202]

export interface TonsDoPano {
  readonly campo: Rgb
  /** O filete e o emblema: o mesmo pano, um tom mais claro. */
  readonly fio: Rgb
  /** A bainha e os sulcos: o mesmo pano, um tom mais fundo. */
  readonly fundo: Rgb
  /** O lado de baixo, que não pegou sol nem sapato. */
  readonly avesso: Rgb
  readonly franja: Rgb
}

export function escalar(c: Rgb, k: number): Rgb {
  return [c[0] * k, c[1] * k, c[2] * k]
}

export function tonsDoPano(base: Rgb): TonsDoPano {
  return {
    campo: base,
    fio: misturar(base, CREME, 0.42),
    fundo: escalar(base, 0.74),
    avesso: misturar(base, CREME, 0.34),
    franja: misturar(base, CREME, 0.4),
  }
}

const FORCA_DO_CONTATO = 0.2

/** O pano no chão: a sombra dos outros tapetes e um contato rente, que o assenta na laje clara. */
export function assentarPano(cena: Cena, forma: Forma): void {
  cena.sombras.push({ forma, ...SOMBRA_DO_TAPETE }, contato(forma, FORCA_DO_CONTATO))
}

/** A luz do tom em que o escuro do pano é levantado: um nada acima do piso do motor, que mistura pouco. */
const LUZ_DO_ESCURO = 0.066
/** A curva que liga o canal de 8 bits à luz: escurecer a cor por `k` escurece a luz por `k` a esta potência. */
const CURVA_DO_CANAL = 2.2

/** A luminância linear de uma cor que saiu de uma mistura (o motor só lê canal inteiro). */
export function luzDaCor(c: Rgb): number {
  return luminanciaLinear(Math.round(c[0]), Math.round(c[1]), Math.round(c[2]))
}

/** O escuro deste pano: a própria cor, mais funda. Com o marrom da nogueira o azul e o roxo saíam com contorno ferrugem. */
export function escuroDoPano(base: Rgb): Rgb {
  const k = Math.min(1, (LUZ_DO_ESCURO / luzDaCor(base)) ** (1 / CURVA_DO_CANAL))
  return [Math.round(base[0] * k), Math.round(base[1] * k), Math.round(base[2] * k)]
}

/** O canal mais claro que o pano pode ter antes do chanfro: a quina virada para a luz ainda o clareia um quinto. */
export const TETO_COM_CHANFRO = 190
/** O mesmo, na peça sem chanfro. */
export const TETO_SEM_CHANFRO = 243
/** A parte da luz que o motor soma em vez de multiplicar (`LUZ_SOMADA`). */
const LUZ_SOMADA = 22

/** Segura a luz do ponto: a cor clara para antes do branco, senão o fio e o pelo liam como plástico. */
export function segurarLuz(s: Float32Array, teto: number): void {
  const maior = Math.max(s[0], s[1], s[2])
  s[3] = Math.min(s[3], (teto - maior) / (maior + LUZ_SOMADA))
}

/** Abaixo desta escala (px da imagem por px) a trama cai em menos de dois pixels e só faria chuvisco. */
const ESCALA_DA_TRAMA = 1.4
const TRAMA_DE_LONGE = 0.35

/** Quanto a luz do pano muda no ponto: ondas largas, faixas de meada e a trama. */
export function luzDoPano(x: number, y: number, semente: number, escala: number): number {
  const trama = escala < ESCALA_DA_TRAMA ? TRAMA_DE_LONGE : 1
  const ondas = ruido(x * 0.042 + semente * 1.7, y * 0.042 + 5) * 0.13
  const meadas = ruido(semente * 3.1 + x * 0.006, y * 0.19) * 0.06
  const fio = ruido(x * 0.5 + semente, y * 1.45) * 0.085 + Math.sin(y * 2.5) * 0.016
  return ondas + meadas + fio * trama
}

export interface Vinco {
  /** O meio da dobra, em px. */
  readonly x: number
  readonly y: number
  /** Para onde ela corre, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  /** A meia largura da dobra (px). */
  readonly largura: number
  /** Positiva = o pano sobe; negativa = afunda. */
  readonly forca: number
}

/** Do meio da dobra até aqui, em meias larguras, ela ainda muda a luz. */
const ALCANCE_DO_VINCO = 2.6

/** A luz das dobras no ponto: o lado que sobe de frente para a luz clareia, o outro escurece. */
export function luzDosVincos(vincos: readonly Vinco[], x: number, y: number): number {
  let luz = 0
  for (const v of vincos) {
    const co = Math.cos(v.rumo)
    const si = Math.sin(v.rumo)
    const dx = x - v.x
    const dy = y - v.y
    const aoLongo = (2 * (dx * co + dy * si)) / v.comprimento
    if (aoLongo <= -1 || aoLongo >= 1) continue
    const q = (-dx * si + dy * co) / v.largura
    if (q <= -ALCANCE_DO_VINCO || q >= ALCANCE_DO_VINCO) continue
    const some = 1 - aoLongo * aoLongo
    luz += v.forca * some * q * Math.exp(-0.5 * q * q) * (-si * LUZ_X + co * LUZ_Y)
  }
  return luz
}

export interface Filete {
  /** A distância da beira ao meio do filete (px). */
  readonly a: number
  readonly meia: number
  /** De 0 a 1: quanto ele puxa para o tom do fio. */
  readonly forca: number
}

/** Os filetes de um ponto a `dentro` px da beira. O fio falha um pouco: linha de mão, não risco de régua. */
export function pintarFiletes(s: Float32Array, filetes: readonly Filete[], cor: Rgb, dentro: number, falha: number, escala: number): void {
  for (const f of filetes) tingir(s, cor, cobre(Math.abs(dentro - f.a) - f.meia, escala) * f.forca * (0.86 + falha * 0.5))
}

/** A distância entre dois risquinhos da franja (px) e a meia largura de um deles, no pé. */
export const PASSO_DA_FRANJA = 2.7
const MEIO_RISCO = 1
/** Quanto a ponta do risquinho sai do lugar (px). */
const TORTO = 2

/**
 * A franja no ponto: `fora` px além da ponta do corpo, `ao` px ao longo dela. `voltas` é quantos risquinhos fecham o
 * círculo (0 = franja reta).
 */
export function pintarFranja(s: Float32Array, fora: number, ao: number, comprimento: number, voltas: number, semente: number, escala: number): void {
  const k = Math.floor(ao / PASSO_DA_FRANJA)
  const id = voltas > 0 ? ((k % voltas) + voltas) % voltas : k
  const t = Math.max(0, fora / comprimento)
  const meio = (k + 0.5) * PASSO_DA_FRANJA + (hash(id, semente, 611) - 0.5) * TORTO * t
  const ate = comprimento * (0.7 + 0.3 * hash(id, semente, 612))
  s[5] = fora < 0 ? 1 : cobre(Math.abs(ao - meio) - MEIO_RISCO * (1 - 0.35 * t), escala) * cobre(fora - ate, escala)
  // O pé fica na sombra da bainha, e cada fio pegou a tinta de um jeito.
  s[3] += (hash(id, semente, 613) - 0.5) * 0.2 - 0.2 * Math.max(0, 1 - fora / 1.6)
}

/** O passo da grade da forma guardada (px): com 0,6 a quina do fiapo ainda sai firme no nível 3. */
const PASSO_DA_GRADE = 0.6

/** A forma medida uma vez por ponto da grade, na primeira leitura; entre os pontos, a distância é interpolada. */
export function formaGuardada(f: Forma, passo = PASSO_DA_GRADE): Forma {
  const x0 = f.b[0] - 2
  const y0 = f.b[1] - 2
  const colunas = Math.ceil((f.b[2] + 2 - x0) / passo) + 2
  const linhas = Math.ceil((f.b[3] + 2 - y0) / passo) + 2
  const grade = new Float32Array(colunas * linhas).fill(NaN)
  const medir = (k: number, i: number, j: number): number => {
    const d = f.d(x0 + i * passo, y0 + j * passo)
    grade[k] = d
    return d
  }
  return {
    b: f.b,
    d(x, y) {
      const u = (x - x0) / passo
      const v = (y - y0) / passo
      const i = Math.floor(u)
      const j = Math.floor(v)
      if (i < 0 || j < 0 || i >= colunas - 1 || j >= linhas - 1) return f.d(x, y)
      const fu = u - i
      const fv = v - j
      const k = j * colunas + i
      let a = grade[k]
      let b = grade[k + 1]
      let c = grade[k + colunas]
      let d = grade[k + colunas + 1]
      if (Number.isNaN(a)) a = medir(k, i, j)
      if (Number.isNaN(b)) b = medir(k + 1, i + 1, j)
      if (Number.isNaN(c)) c = medir(k + colunas, i, j + 1)
      if (Number.isNaN(d)) d = medir(k + colunas + 1, i + 1, j + 1)
      return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv
    },
  }
}

/** A mesma forma com a beira mole: mão nenhuma corta uma reta perfeita, e o pano cede. */
export function beiraMole(f: Forma, forca: number, semente: number): Forma {
  const folga = forca / 2
  return {
    b: [f.b[0] - folga, f.b[1] - folga, f.b[2] + folga, f.b[3] + folga],
    d: (x, y) => f.d(x, y) + ruido(x * 0.075 + semente, y * 0.075) * forca,
  }
}
