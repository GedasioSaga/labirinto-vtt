/**
 * APOIO DOS PORTAIS DE LUZ (22/12/2026, família "Portais de luz" do item 16 do goal): as tintas da luz e os jeitos de a
 * pintar que o portal de parede, o rasgo no ar e o anel de teletransporte dividem.
 *
 * Luz pintada tem três perigos, e cada ajuda daqui cuida de um:
 * - SOME na laje e no assoalho claros. Por isso o traço claro sempre tem a beira na tinta viva ou funda (`TintaDaLuz`): o
 *   claro acende no chão escuro, e a beira segura a forma no chão claro.
 * - Vira BORRÃO. O tom anda em degraus de cor parada, com a passagem curta (`tomDaLuz`), e só o clarão que cai no piso é
 *   macio de ponta a ponta.
 * - Lê como FITA COLADA quando a força é a mesma em todo lugar. O traço é um `fuso`: nasce e morre em ponta.
 *
 * Nada aqui pega a luz do mapa nem faz sombra: a cor é toda emitida (o 5º número da textura do motor).
 */
import { rgb, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { elipse, type Forma, type Ponto } from './formas'
import type { Cena, Textura } from './motor'
import { liso } from './apoioDosLivrosEPapeis'
import { passo } from './fossoDeArena'

export const VOLTA = Math.PI * 2

// ---------- as tintas ----------

/** A luz de uma cor, do escuro do fundo ao quase branco do meio. */
export interface TintaDaLuz {
  /** O escuro de dentro do portal, onde a luz não chega. */
  readonly miolo: Rgb
  readonly funda: Rgb
  readonly viva: Rgb
  readonly clara: Rgb
  readonly alva: Rgb
}

const tinta = (miolo: string, funda: string, viva: string, clara: string, alva: string): TintaDaLuz => ({ miolo: rgb(miolo), funda: rgb(funda), viva: rgb(viva), clara: rgb(clara), alva: rgb(alva) })

export const CIANO = tinta('#2a4b5c', '#3a7389', '#5fb0c4', '#a6e4ee', '#e8f4f3')
export const VIOLETA = tinta('#453962', '#6f5a92', '#a08cb8', '#cdb2ee', '#efe8f4')
/** O claro puxa para a brasa: no rosado, a boca deitada lia como um par de lábios. */
export const RUBRO = tinta('#4c2e34', '#8f383a', '#cc6652', '#eec6a8', '#f4eadc')
/** O miolo é cinza, e não marrom: com o marrom, o redemoinho dourado lia como creme no café. */
export const DOURADO = tinta('#4a4642', '#ac8646', '#dcb25c', '#eddb9e', '#f4eed8')
export const VERDE_AGUA = tinta('#2c5450', '#468284', '#74beb6', '#ace2d6', '#ecf5f0')
export const AMBAR = tinta('#6a4a2c', '#a87a40', '#dca755', '#ecd99a', '#f4eed8')
export const AZUL = tinta('#2c4a66', '#3a74a4', '#5b9fd0', '#a6e4ee', '#eaf2f0')
export const LARANJA = tinta('#6e4430', '#b5602f', '#e08a52', '#eac78a', '#f5eddc')

/** Entre que frações do degrau a cor passa de um tom ao outro: o resto é cor parada, como na tinta. */
const PASSA_DE = 0.26
const PASSA_ATE = 0.74

/** Escreve a cor da luz no tom de 0 (o miolo escuro) a 1 (o quase branco), em quatro degraus. */
export function tomDaLuz(s: Float32Array, { miolo, funda, viva, clara, alva }: TintaDaLuz, tom: number): void {
  const k = tom <= 0 ? 0 : tom >= 1 ? 3.9999 : tom * 4
  const i = Math.floor(k)
  const a = i === 0 ? miolo : i === 1 ? funda : i === 2 ? viva : clara
  const b = i === 0 ? funda : i === 1 ? viva : i === 2 ? clara : alva
  const f = passo(PASSA_DE, PASSA_ATE, k - i)
  s[0] = a[0] + (b[0] - a[0]) * f
  s[1] = a[1] + (b[1] - a[1]) * f
  s[2] = a[2] + (b[2] - a[2]) * f
}

export const entre = (a: Rgb, b: Rgb, t: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]

// ---------- as formas ----------

/**
 * O fuso: o traço que nasce no ponto `a` e morre no ponto `b`, em ponta, com `meia` px de meia largura na barriga. `arco`:
 * quanto ele entorta no caminho (px; positivo = para a direita de quem vai de `a` a `b` na tela).
 */
export function fuso([ax, ay]: Ponto, [bx, by]: Ponto, meia: number, arco = 0): Forma {
  const [dx, dy] = [bx - ax, by - ay]
  const longe = Math.hypot(dx, dy) || 1
  const folga = meia + Math.abs(arco)
  return {
    b: [Math.min(ax, bx) - folga, Math.min(ay, by) - folga, Math.max(ax, bx) + folga, Math.max(ay, by) + folga],
    d(x, y) {
      const t = ((x - ax) * dx + (y - ay) * dy) / (longe * longe)
      if (t <= 0) return Math.sqrt((x - ax) * (x - ax) + (y - ay) * (y - ay))
      if (t >= 1) return Math.sqrt((x - bx) * (x - bx) + (y - by) * (y - by))
      return Math.abs(((y - ay) * dx - (x - ax) * dy) / longe - arco * 4 * t * (1 - t)) - meia * Math.sin(Math.PI * t)
    },
  }
}

// ---------- as peças de luz ----------

/**
 * A opção `alfa` das peças de luz. A sombra do pé dos móveis e a vista 3/4 contam como corpo toda peça com `alfa` cheio, e
 * luz não é corpo: com ele, o leque de luz do portal virava uma sombra no chão. A textura devolve a força que ele tira.
 */
const NAO_E_CORPO = 0.45

/** Uma peça só de luz: sem chanfro, sem contorno, sem sombra. A textura diz a cor e o quanto ela cobre. */
export function porLuz(c: ContextoDoMovel, cena: Cena, forma: Forma, cor: Rgb, sem: number, pintar: Textura, suave = 0): void {
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    pintar(u, v, x, y, p, s, escala)
    s[5] /= NAO_E_CORPO
  }
  cena.partes.push(c.peca(forma, liso(cor), { bisel: 0, contorno: 0, tabua: 0, alfa: NAO_E_CORPO, semente: sem, suave, textura }))
}

/** O halo: uma elipse de luz que some do meio para fora, sem linha nenhuma. */
export function halo(c: ContextoDoMovel, cena: Cena, [x0, y0]: Ponto, rx: number, ry: number, alfa: number, cor: Rgb, sem: number): void {
  porLuz(c, cena, elipse(x0, y0, rx, ry), cor, sem, (_u, _v, x, y, _p, s) => {
    const t = Math.min(1, ((x - x0) / rx) ** 2 + ((y - y0) / ry) ** 2)
    s[4] = 1
    s[5] = alfa * (1 - t) * (1 - t)
  })
}

/** A cor parada, acesa, com `alfa` de cobertura. */
export const acesa = (alfa: number): Textura => (_u, _v, _x, _y, _p, s) => {
  s[4] = 1
  s[5] = alfa
}

/** Um traço de luz em fuso: a beira na tinta viva e, por dentro, o fio claro. */
export function tracoDeLuz(c: ContextoDoMovel, cena: Cena, a: Ponto, b: Ponto, meia: number, { viva, alva }: TintaDaLuz, sem: number, alfa = 1, arco = 0): void {
  porLuz(c, cena, fuso(a, b, meia + 0.75, arco), viva, sem, acesa(0.72 * alfa), 1.2)
  porLuz(c, cena, fuso(a, b, meia, arco), alva, sem + 1, acesa(alfa))
}
