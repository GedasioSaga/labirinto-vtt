/**
 * A LINHA DO TRILHO (28/12/2026): a curva suave pelos pontos do mestre, medida em casas ao longo dela. É o que o desenho, o clique e,
 * depois, o trem leem: a distância andada (`s`, em px do mundo) dá o lugar e o ângulo, e a posição na lista de pontos (`pos`, índice e
 * fração) é a régua dos trechos. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'

/** Entre duas amostras da curva, em casas, no máximo. */
export const AMOSTRA_DA_LINHA = 0.25

export type FormaDoTrilho = Pick<Trilho, 'pontos' | 'anel'>

export interface LinhaDoTrilho {
  /** x e y de cada amostra. */
  readonly xy: readonly number[]
  /** A distância andada até cada amostra, em px. */
  readonly s: readonly number[]
  /** O lugar de cada amostra na lista de pontos: índice e fração. Na volta fechada vai até o número de pontos. */
  readonly pos: readonly number[]
  /** O ângulo da linha em cada amostra, no sentido de ida. */
  readonly ang: readonly number[]
  readonly total: number
  readonly fechada: boolean
  /** O `pos` do fim da linha. */
  readonly fim: number
}

export interface LugarNaLinha {
  x: number
  y: number
  /** No sentido de ida, em radianos. */
  ang: number
}

/** A volta só fecha com três pontos: com dois, ida e volta seriam a mesma reta. */
export function ehVolta(forma: FormaDoTrilho): boolean {
  return forma.anel === true && forma.pontos.length >= 3
}

function curva(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
}

/** Um ponto da curva entre os pontos `i` e `i + 1`. */
export function pontoDaCurva(pontos: readonly RegionPoint[], fechada: boolean, i: number, t: number): RegionPoint {
  const n = pontos.length
  const pega = (k: number): RegionPoint => (fechada ? pontos[((k % n) + n) % n] : pontos[Math.min(n - 1, Math.max(0, k))])
  const [a, b, c, d] = [pega(i - 1), pega(i), pega(i + 1), pega(i + 2)]
  return { x: curva(a.x, b.x, c.x, d.x, t), y: curva(a.y, b.y, c.y, d.y, t) }
}

function medir(forma: FormaDoTrilho, grid: number): LinhaDoTrilho {
  const { pontos } = forma
  const n = pontos.length
  const fechada = ehVolta(forma)
  const vaos = fechada ? n : Math.max(0, n - 1)
  const xy: number[] = []
  const pos: number[] = []
  for (let i = 0; i < vaos; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % n]
    // Sempre um número par: o desenho lê uma amostra sim, outra não, e as dos pontos entram sempre.
    const k = 2 * Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (2 * AMOSTRA_DA_LINHA * grid)))
    for (let j = 0; j < k; j += 1) {
      const p = pontoDaCurva(pontos, fechada, i, j / k)
      xy.push(p.x, p.y)
      pos.push(i + j / k)
    }
  }
  if (n > 0) {
    const ultimo = fechada ? pontos[0] : pontos[n - 1]
    xy.push(ultimo.x, ultimo.y)
    pos.push(vaos)
  }
  const s = [0]
  for (let i = 1; i < pos.length; i += 1) s.push(s[i - 1] + Math.hypot(xy[i * 2] - xy[i * 2 - 2], xy[i * 2 + 1] - xy[i * 2 - 1]))
  const m = pos.length
  const ang = pos.map((_, i) => {
    // Na volta fechada a última amostra repete a primeira: o vizinho dela é o segundo ponto da volta.
    const antes = i > 0 ? i - 1 : fechada ? m - 2 : 0
    const depois = i < m - 1 ? i + 1 : fechada ? 1 : m - 1
    return Math.atan2(xy[depois * 2 + 1] - xy[antes * 2 + 1], xy[depois * 2] - xy[antes * 2])
  })
  return { xy, s, pos, ang, total: s[s.length - 1] ?? 0, fechada, fim: vaos }
}

/** Pela lista de pontos, que é outra a cada mudança de forma: trocar o nome ou marcar uma ponte não mede de novo. */
const medidas = new WeakMap<readonly RegionPoint[], { grid: number; fechada: boolean; linha: LinhaDoTrilho }>()

export function linhaDoTrilho(forma: FormaDoTrilho, grid: number): LinhaDoTrilho {
  const antes = medidas.get(forma.pontos)
  if (antes !== undefined && antes.grid === grid && antes.fechada === ehVolta(forma)) return antes.linha
  const linha = medir(forma, grid)
  medidas.set(forma.pontos, { grid, fechada: linha.fechada, linha })
  return linha
}

/** A amostra em que o valor cai (`lista` crescente) e quanto falta até a seguinte. */
function achar(lista: readonly number[], v: number): { i: number; t: number } {
  let de = 0
  let ate = lista.length - 1
  while (ate - de > 1) {
    const meio = (de + ate) >> 1
    if (lista[meio] <= v) de = meio
    else ate = meio
  }
  const vao = (lista[ate] ?? 0) - (lista[de] ?? 0)
  return { i: de, t: vao > 0 ? Math.min(1, Math.max(0, (v - lista[de]) / vao)) : 0 }
}

/** `s` de volta para dentro da linha: a volta fechada recomeça, a aberta para na ponta. */
export function naLinha(linha: LinhaDoTrilho, s: number): number {
  if (!linha.fechada) return Math.min(linha.total, Math.max(0, s))
  return linha.total > 0 ? ((s % linha.total) + linha.total) % linha.total : 0
}

export function lugarNaLinha(linha: LinhaDoTrilho, s: number): LugarNaLinha {
  const { i, t } = achar(linha.s, naLinha(linha, s))
  const j = Math.min(i + 1, linha.s.length - 1)
  const { xy, ang } = linha
  const gira = Math.atan2(Math.sin(ang[j] - ang[i]), Math.cos(ang[j] - ang[i]))
  return { x: xy[i * 2] + (xy[j * 2] - xy[i * 2]) * t, y: xy[i * 2 + 1] + (xy[j * 2 + 1] - xy[i * 2 + 1]) * t, ang: ang[i] + gira * t }
}

export function posDoS(linha: LinhaDoTrilho, s: number): number {
  const { i, t } = achar(linha.s, Math.min(linha.total, Math.max(0, s)))
  const j = Math.min(i + 1, linha.pos.length - 1)
  return linha.pos[i] + (linha.pos[j] - linha.pos[i]) * t
}

export function sDaPos(linha: LinhaDoTrilho, pos: number): number {
  const { i, t } = achar(linha.pos, Math.min(linha.fim, Math.max(0, pos)))
  const j = Math.min(i + 1, linha.s.length - 1)
  return linha.s[i] + (linha.s[j] - linha.s[i]) * t
}

/** O lugar da linha mais perto do ponto; `null` = linha sem trecho nenhum. */
export function maisPerto(linha: LinhaDoTrilho, p: RegionPoint): { s: number; distancia: number } | null {
  const { xy, s } = linha
  let melhor: { s: number; distancia: number } | null = null
  for (let i = 0; i + 1 < s.length; i += 1) {
    const vx = xy[i * 2 + 2] - xy[i * 2]
    const vy = xy[i * 2 + 3] - xy[i * 2 + 1]
    const l2 = vx * vx + vy * vy
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((p.x - xy[i * 2]) * vx + (p.y - xy[i * 2 + 1]) * vy) / l2)) : 0
    const distancia = Math.hypot(p.x - xy[i * 2] - vx * t, p.y - xy[i * 2 + 1] - vy * t)
    if (melhor === null || distancia < melhor.distancia) melhor = { s: s[i] + (s[i + 1] - s[i]) * t, distancia }
  }
  return melhor
}

/** A caixa da linha, com `folga` em volta. */
export function caixaDaLinha(linha: LinhaDoTrilho, folga: number): { minX: number; minY: number; maxX: number; maxY: number } {
  const caixa = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (let i = 0; i + 1 < linha.xy.length; i += 2) {
    caixa.minX = Math.min(caixa.minX, linha.xy[i] - folga)
    caixa.minY = Math.min(caixa.minY, linha.xy[i + 1] - folga)
    caixa.maxX = Math.max(caixa.maxX, linha.xy[i] + folga)
    caixa.maxY = Math.max(caixa.maxY, linha.xy[i + 1] + folga)
  }
  return caixa
}

/** O corpo do vagão que o dono aprovou no protótipo: o comprimento é 8/3 da largura, e a largura sai da bitola. */
const LARGURA_PELA_BITOLA = 2.15
const COMPRIMENTO_PELA_LARGURA = 8 / 3

/**
 * O raio que o vagão desta bitola pede, em casas: numa curva mais fechada os cantos de dois vagões vizinhos encostam. Medido no
 * protótipo do movimento: bitola 1,4 (vagão de 3 por 8 casas) pede cerca de 11.
 */
export function raioPedido(bitola: number): number {
  const largura = LARGURA_PELA_BITOLA * bitola
  const comprimento = COMPRIMENTO_PELA_LARGURA * largura
  return (comprimento + 1) / (2 * Math.asin(Math.min(1, 0.95 / Math.max(0.01, largura - 0.6))))
}

export interface CurvaFechada {
  /** Em px ao longo da linha. */
  de: number
  ate: number
  /** O raio no ponto mais fechado, em casas. */
  raio: number
}

/** Metade da corda em que o raio é medido, em casas: mais curta, o tremor da mão viraria curva. */
const MEIA_CORDA = 1

/** Onde a linha dobra mais do que o raio (em casas) deixa. Os pedaços que se encostam viram um só. */
export function curvasFechadas(linha: LinhaDoTrilho, raio: number, grid: number): CurvaFechada[] {
  const passo = (MEIA_CORDA * grid) / 2
  const meia = MEIA_CORDA * grid
  const saida: CurvaFechada[] = []
  const [de, ate] = linha.fechada ? [0, linha.total] : [meia, linha.total - meia]
  for (let s = de; s <= ate; s += passo) {
    const a = lugarNaLinha(linha, s - meia)
    const b = lugarNaLinha(linha, s)
    const c = lugarNaLinha(linha, s + meia)
    const area = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y))
    if (area < 1e-6) continue
    const aqui = (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y) * Math.hypot(a.x - c.x, a.y - c.y)) / (2 * area) / grid
    if (aqui >= raio) continue
    const ultima = saida[saida.length - 1]
    if (ultima !== undefined && s - passo <= ultima.ate) {
      ultima.ate = Math.min(linha.total, s + passo)
      ultima.raio = Math.min(ultima.raio, aqui)
    } else saida.push({ de: Math.max(0, s - passo), ate: Math.min(linha.total, s + passo), raio: aqui })
  }
  return saida
}
