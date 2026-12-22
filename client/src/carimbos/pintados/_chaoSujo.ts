/**
 * O CHÃO SUJO E FALHADO visto de cima (não é carimbo): o que a mancha, a falha de terra, o rombo e a sujeira de canto têm
 * em comum, que é a BEIRA. Cada uma é uma forma escrita à mão (discos que se puxam, ou um polígono) com a beira comida
 * pelo ruído, medida uma vez numa grade.
 *
 * A grade existe porque o pintor pergunta a distância de cada texel várias vezes (a cobertura, a faixa da beira, a sombra
 * de dentro): refazer a conta dos discos em todas elas custava dez vezes mais que o resto da peça.
 */
import { hash } from '../../texturas/ruido'
import type { Caixa, Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido } from '../../texturas/meioTermo/moveis/motor'

/** Um disco do desenho, antes do giro: o lugar e o raio em frações do meio lado do quadro. */
export type Disco = readonly [x: number, y: number, raio: number]

/** O disco em px do protótipo, já no giro do carimbo. */
export interface Redondo {
  readonly x: number
  readonly y: number
  readonly raio: number
}

export type Campo = (x: number, y: number) => number

export function noGiro(discos: readonly Disco[], giro: number, meio: number): Redondo[] {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return discos.map(([x, y, raio]) => ({ x: (x * co - y * si) * meio, y: (x * si + y * co) * meio, raio: raio * meio }))
}

/** A distância até a soma dos discos; a até `liga` px um do outro, eles se puxam e a cintura entre os dois some. */
export function juntos(discos: readonly Redondo[], liga: number): Campo {
  return (x, y) => {
    let d = Infinity
    for (const l of discos) {
      const e = Math.hypot(x - l.x, y - l.y) - l.raio
      const h = Math.max(0, liga - Math.abs(d - e)) / liga
      d = Math.min(d, e) - (h * h * liga) / 4
    }
    return d
  }
}

/** A caixa dos discos com `folga` px em volta. */
export function caixaDe(discos: readonly Redondo[], folga: number): Caixa {
  return [
    Math.min(...discos.map((l) => l.x - l.raio)) - folga,
    Math.min(...discos.map((l) => l.y - l.raio)) - folga,
    Math.max(...discos.map((l) => l.x + l.raio)) + folga,
    Math.max(...discos.map((l) => l.y + l.raio)) + folga,
  ]
}

export interface Grade extends Forma {
  /** Tira uma forma da grade: só os nós da caixa dela são refeitos. */
  tirar(f: Forma): void
}

/** O campo medido uma vez, a cada `passo` px, e lido dali: entre dois nós vale a média deles. */
export function emGrade(caixa: Caixa, passo: number, conta: Campo): Grade {
  const [x0, y0, x1, y1] = caixa
  const nx = Math.ceil((x1 - x0) / passo) + 2
  const ny = Math.ceil((y1 - y0) / passo) + 2
  const nos = new Float32Array(nx * ny)
  for (let j = 0, k = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1, k += 1) nos[k] = conta(x0 + i * passo, y0 + j * passo)
  return {
    b: caixa,
    d(x, y) {
      // Fora da caixa vale o nó mais perto da beira dela: quem lê a sombra um pouco para o lado acha chão, não um buraco.
      const gx = Math.min(nx - 1.001, Math.max(0, (x - x0) / passo))
      const gy = Math.min(ny - 1.001, Math.max(0, (y - y0) / passo))
      const i = Math.floor(gx)
      const j = Math.floor(gy)
      const tx = gx - i
      const ty = gy - j
      const k = j * nx + i
      const cima = nos[k] + (nos[k + 1] - nos[k]) * tx
      const baixo = nos[k + nx] + (nos[k + nx + 1] - nos[k + nx]) * tx
      return cima + (baixo - cima) * ty
    },
    tirar(f) {
      const i0 = Math.max(0, Math.floor((f.b[0] - x0) / passo) - 1)
      const j0 = Math.max(0, Math.floor((f.b[1] - y0) / passo) - 1)
      const i1 = Math.min(nx - 1, Math.ceil((f.b[2] - x0) / passo) + 1)
      const j1 = Math.min(ny - 1, Math.ceil((f.b[3] - y0) / passo) + 1)
      for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) nos[j * nx + i] = Math.max(nos[j * nx + i], -f.d(x0 + i * passo, y0 + j * passo))
    },
  }
}

/** Um lugar da beira: o ponto e para onde fica o lado de fora, em radianos. */
export interface Lugar {
  readonly x: number
  readonly y: number
  readonly fora: number
}

/** O passo da procura e o da diferença que diz para que lado a beira olha (px). */
const PASSO_DA_PROCURA = 1.4
const DIFERENCA = 1

/** Os pontos em que a forma tem `fundo` px (0 = a beira), fora de ordem e com pelo menos `vao` px entre dois. */
export function lugaresDaBeira(f: Forma, fundo: number, vao: number, semente: number): Lugar[] {
  const [x0, y0, x1, y1] = f.b
  const nx = Math.ceil((x1 - x0) / PASSO_DA_PROCURA) + 1
  const ny = Math.ceil((y1 - y0) / PASSO_DA_PROCURA) + 1
  const campo = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) campo[j * nx + i] = f.d(x0 + i * PASSO_DA_PROCURA, y0 + j * PASSO_DA_PROCURA) + fundo
  const achados: { x: number; y: number; ordem: number }[] = []
  const cruza = (i: number, j: number, di: number, dj: number): void => {
    if (i + di >= nx || j + dj >= ny) return
    const a = campo[j * nx + i]
    const b = campo[(j + dj) * nx + i + di]
    if (a < 0 === b < 0) return
    const t = a / (a - b)
    achados.push({ x: x0 + (i + di * t) * PASSO_DA_PROCURA, y: y0 + (j + dj * t) * PASSO_DA_PROCURA, ordem: hash(j * nx + i, di, semente) })
  }
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    cruza(i, j, 1, 0)
    cruza(i, j, 0, 1)
  }
  achados.sort((p, q) => p.ordem - q.ordem)
  const lugares: Lugar[] = []
  for (const { x, y } of achados) {
    if (lugares.some((l) => Math.hypot(l.x - x, l.y - y) < vao)) continue
    lugares.push({ x, y, fora: Math.atan2(f.d(x, y + DIFERENCA) - f.d(x, y - DIFERENCA), f.d(x + DIFERENCA, y) - f.d(x - DIFERENCA, y)) })
  }
  return lugares
}

/** Uma folha em branco do tamanho da caixa: a peça que se pinta toda pela textura, com a beira que a textura quiser. */
export function folha(b: Caixa): Forma {
  return { b, d: () => -99 }
}

/** Um lugar fixo no ruído para cada desenho: o mesmo sorteio em toda tela. */
export function salto(semente: number, k: number): number {
  return hash(semente, k, 31) * 200
}

/** O ruído a `onda` px por volta, de -1 a 1. */
export function vai(x: number, y: number, onda: number, onde: number): number {
  return ruido(x / onda + onde, y / onda + onde * 0.61) * 2
}

/**
 * A beira em LÓBULOS: a mancha que seca faz barrigas para fora e bicos para dentro. É o ruído dobrado no zero, de 0 (no
 * bico) a 1; o ruído inteiro fazia onda para os dois lados e a mancha lia como nuvem.
 */
export function barriga(x: number, y: number, onda: number, onde: number): number {
  return Math.min(1, Math.abs(vai(x, y, onda, onde)) * 1.5)
}

/** Para onde a forma cresce em (x, y): um passo para fora dela. Na grade, a conta sai de quatro leituras. */
export function paraFora(f: Forma, x: number, y: number): readonly [number, number] {
  const gx = f.d(x + DIFERENCA, y) - f.d(x - DIFERENCA, y)
  const gy = f.d(x, y + DIFERENCA) - f.d(x, y - DIFERENCA)
  const m = Math.hypot(gx, gy) + 1e-6
  return [gx / m, gy / m]
}

/** Um pedaço do chão rachado: um número só dele e o do vizinho mais perto (0 a 1), e a distância até a racha entre os dois, em px. */
export interface Pedaco {
  readonly numero: number
  readonly vizinho: number
  readonly beira: number
}

/** O pedaço em que o ponto cai, num chão rachado em pedaços de `lado` px. */
export function pedaco(x: number, y: number, lado: number, semente: number): Pedaco {
  const ci = Math.floor(x / lado)
  const cj = Math.floor(y / lado)
  let d1 = Infinity
  let d2 = Infinity
  let [ax, ay, bx, by, numero, vizinho] = [0, 0, 0, 0, 0, 0]
  for (let j = cj - 1; j <= cj + 1; j += 1) for (let i = ci - 1; i <= ci + 1; i += 1) {
    const px = (i + 0.12 + 0.76 * hash(i, j, semente)) * lado
    const py = (j + 0.12 + 0.76 * hash(i, j, semente + 1)) * lado
    const d = (px - x) ** 2 + (py - y) ** 2
    if (d < d1) {
      d2 = d1
      bx = ax
      by = ay
      vizinho = numero
      d1 = d
      ax = px
      ay = py
      numero = hash(i, j, semente + 2)
    } else if (d < d2) {
      d2 = d
      bx = px
      by = py
      vizinho = hash(i, j, semente + 2)
    }
  }
  return { numero, vizinho, beira: (d2 - d1) / (2 * Math.hypot(ax - bx, ay - by) + 1e-6) }
}

/** O tabuleiro dos grãos anda virado e torto em relação ao piso: alinhado com ele, o grão lia como retícula de jornal. */
const TORTO_CO = 0.83
const TORTO_SI = 0.56
/** Quanto ele entorta, em px: mais que isto e o grão redondo estica em risco. */
const ENTORTA = 3.4

/** O grão que cai em (x, y), de 0 a 1 com a beira macia, num chão com um grão possível a cada `lado` px. `chance` = quantos lugares têm grão. */
export function graoEm(x: number, y: number, lado: number, semente: number, chance: number): number {
  const a = x * TORTO_CO + y * TORTO_SI + ruido(x * 0.13, y * 0.13 + semente) * ENTORTA
  const b = y * TORTO_CO - x * TORTO_SI + ruido(x * 0.13 + semente, y * 0.13) * ENTORTA
  const i = Math.floor(a / lado)
  const j = Math.floor(b / lado)
  if (hash(i, j, semente) > chance) return 0
  // Quase todos miúdos e um ou outro grande: do mesmo tamanho, eles viravam bolinhas de renda.
  const h = hash(i, j, semente + 1)
  const raio = lado * (0.13 + 0.33 * h * h)
  const solto = lado - 2 * raio
  const cx = i * lado + raio + solto * hash(i, j, semente + 2)
  const cy = j * lado + raio + solto * hash(i, j, semente + 3)
  const t = 0.5 - (Math.hypot(a - cx, b - cy) - raio) / 0.7
  return t < 0 ? 0 : t > 1 ? 1 : t
}
