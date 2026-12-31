import type { Agua, RegionPoint } from '../../types/map'
import { caixaDosAneis, indiceGuardado, type Aneis, type IndiceDosAneis } from './aneis'
import { larguraDoRio } from './dados'

/**
 * ÁGUA: a forma de cada água, em px de mundo. O traço da mão vira curva suave
 * (Catmull-Rom pelos pontos de controle), como no protótipo
 * (`docs/design/agua/prototipo-agua.html`, `curva`). O rio é aberto; o lago e o
 * mar fecham. É daqui que saem o clique que escolhe, a regra do passo e o
 * corte do jogador; o campo do desenho (`campo.ts`) usa a mesma curva.
 */

/** Distância entre amostras da curva, em frações da casa (6 px numa casa de 40, como no protótipo). */
export const AMOSTRA_DA_CURVA = 0.15

/** A curva pelos pontos de controle, amostrada a cada `amostra` px: [x, y, x, y...]. */
export function curvaPelosPontos(ctrl: readonly RegionPoint[], fechada: boolean, amostra: number): number[] {
  const n = ctrl.length
  if (n === 0) return []
  if (n === 1) return [ctrl[0].x, ctrl[0].y]
  const pega = (i: number): RegionPoint => (fechada ? ctrl[((i % n) + n) % n] : ctrl[Math.min(n - 1, Math.max(0, i))])
  const vaos = fechada ? n : n - 1
  const out: number[] = []
  const passo = Math.max(0.5, amostra)
  for (let i = 0; i < vaos; i += 1) {
    const p0 = pega(i - 1)
    const p1 = pega(i)
    const p2 = pega(i + 1)
    const p3 = pega(i + 2)
    const k = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / passo))
    for (let j = 0; j < k; j += 1) {
      const t = j / k
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y))
    }
  }
  if (!fechada) out.push(ctrl[n - 1].x, ctrl[n - 1].y)
  return out
}

/** A linha reta de ponto a ponto, amostrada a cada `amostra` px, no formato de `curvaPelosPontos` (cada canto é uma amostra). */
function retaPelosPontos(ctrl: readonly RegionPoint[], fechada: boolean, amostra: number): number[] {
  const n = ctrl.length
  if (n === 0) return []
  if (n === 1) return [ctrl[0].x, ctrl[0].y]
  const vaos = fechada ? n : n - 1
  const out: number[] = []
  const passo = Math.max(0.5, amostra)
  for (let i = 0; i < vaos; i += 1) {
    const a = ctrl[i]
    const b = ctrl[(i + 1) % n]
    const k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
    for (let j = 0; j < k; j += 1) out.push(a.x + ((b.x - a.x) * j) / k, a.y + ((b.y - a.y) * j) / k)
  }
  if (!fechada) out.push(ctrl[n - 1].x, ctrl[n - 1].y)
  return out
}

/**
 * A curva desta água em px de mundo (o rio aberto; o lago e o mar fechados, sem repetir o primeiro ponto).
 * Lago e mar com `reto` (retângulo, ponto a ponto): linha reta entre os pontos, sem a curva que viraria bolha.
 */
export function curvaDaAgua(agua: Pick<Agua, 'tipo' | 'pontos' | 'reto'>, grid: number): number[] {
  if (agua.tipo !== 'rio' && agua.reto === true) return retaPelosPontos(agua.pontos, true, grid * AMOSTRA_DA_CURVA)
  return curvaPelosPontos(agua.pontos, agua.tipo !== 'rio', grid * AMOSTRA_DA_CURVA)
}

/** O traço da mão, sem um ponto por pixel: um ponto a cada `passo` px, e o último. */
export function decimarTraco(bruto: readonly RegionPoint[], passo: number): RegionPoint[] {
  if (bruto.length === 0) return []
  const out: RegionPoint[] = [bruto[0]]
  for (const p of bruto) {
    const u = out[out.length - 1]
    if (Math.hypot(p.x - u.x, p.y - u.y) >= passo) out.push(p)
  }
  const fim = bruto[bruto.length - 1]
  const u = out[out.length - 1]
  if (u !== fim && Math.hypot(fim.x - u.x, fim.y - u.y) > passo * 0.35) out.push(fim)
  return out
}

/**
 * O ponto da polilinha aberta [x, y, ...] mais perto de (x, y): o índice fracionário, a distância ao longo dela e até
 * ela. `null` sem ponto nenhum. Sem objeto por trecho: o `pontoNaAgua` passa aqui a cada ponto testado.
 */
export function pontoMaisPerto(xy: readonly number[], x: number, y: number): { indice: number; s: number; distancia: number } | null {
  if (xy.length < 2) return null
  if (xy.length < 4) return { indice: 0, s: 0, distancia: Math.hypot(x - xy[0], y - xy[1]) }
  let indice = 0
  let s = 0
  let distancia = Infinity
  let andado = 0
  for (let i = 0; i + 3 < xy.length; i += 2) {
    const ax = xy[i]
    const ay = xy[i + 1]
    const vx = xy[i + 2] - ax
    const vy = xy[i + 3] - ay
    const l2 = vx * vx + vy * vy
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / l2)) : 0
    const d = Math.hypot(x - ax - vx * t, y - ay - vy * t)
    const l = Math.sqrt(l2)
    if (d < distancia) {
      indice = i / 2 + t
      s = andado + l * t
      distancia = d
    }
    andado += l
  }
  return { indice, s, distancia }
}

/** Distância do ponto à polilinha aberta [x, y, ...] (`Infinity` sem ponto nenhum). */
export function distanciaAoTraco(xy: readonly number[], x: number, y: number): number {
  return pontoMaisPerto(xy, x, y)?.distancia ?? Infinity
}

/** O ponto está dentro do polígono fechado [x, y, ...]? (par ou ímpar) */
export function dentroDoContorno(xy: readonly number[], x: number, y: number): boolean {
  let dentro = false
  const n = xy.length / 2
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const xi = xy[i * 2]
    const yi = xy[i * 2 + 1]
    const xj = xy[j * 2]
    const yj = xy[j * 2 + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/** Um número da água como vai no fio: em décimos de px. */
export const noFioDaAgua = (v: number): number => Math.round(v * 10) / 10

/**
 * A curva amostrada de uma água, guardada pela própria água (o objeto muda quando ela muda). Já em décimos de px, como a
 * jogadora a recebe (`recorte.ts`): com os pontos exatos aqui e os arredondados lá, o bote encostado na margem cabia na tela dela
 * e não cabia no mestre, e ao soltar perdia o caminho todo (27/12/2026).
 */
const curvas = new WeakMap<Agua, { grid: number; xy: number[] }>()
export function curvaGuardada(agua: Agua, grid: number): number[] {
  const guardada = curvas.get(agua)
  if (guardada !== undefined && guardada.grid === grid) return guardada.xy
  const xy = curvaDaAgua(agua, grid).map(noFioDaAgua)
  curvas.set(agua, { grid, xy })
  return xy
}

/** O contorno como lista de um anel só, sempre a mesma: é por ela que o índice dele fica guardado. */
const contornos = new WeakMap<readonly number[], Aneis>()
/** A margem de uma cidade tem milhares de pontos, e as luzes das ruas perguntam milhares de vezes: sem o índice, cada mudança no mapa parava a tela à noite. */
function indiceDoContorno(xy: readonly number[], grid: number): IndiceDosAneis {
  const aneis = contornos.get(xy) ?? [xy]
  contornos.set(xy, aneis)
  return indiceGuardado(aneis, grid)
}

/** Os números do fio (x, y, x, y…) em pontos. */
export const pontosDoFio = (xy: readonly number[]): RegionPoint[] => Array.from({ length: Math.floor(xy.length / 2) }, (_, i) => ({ x: xy[i * 2], y: xy[i * 2 + 1] }))

/** O rio de que só vai um pedaço: o inteiro, quantos pontos da curva dele ficaram antes, e onde o pedaço começa e acaba nela, em px. */
export interface PedacoDoRio {
  readonly inteiro: Agua
  readonly tirados: number
  readonly de: number
  readonly ate: number
}
const pedacos = new WeakMap<Agua, PedacoDoRio>()
export const pedacoDoRio = (agua: Agua): PedacoDoRio | undefined => pedacos.get(agua)

function comprimento(xy: readonly number[]): number {
  let total = 0
  for (let i = 2; i + 1 < xy.length; i += 2) total += Math.hypot(xy[i] - xy[i - 2], xy[i + 1] - xy[i - 1])
  return total
}

/**
 * A água com esta curva já pronta, ponto por ponto: a margem que sobra do corte (`lib/nevoa/formaNoLugar.ts`) é a mesma de antes. `corte`:
 * de que água ela saiu, e quantos pontos da curva dela ficaram de fora no começo.
 */
export function aguaComEstaCurva(agua: Agua, xy: number[], grid: number, corte?: { readonly inteira: Agua; readonly tirados: number }): Agua {
  const nova: Agua = corte === undefined ? { ...agua } : { ...agua, pontos: pontosDoFio(xy), ...(agua.tipo === 'rio' ? {} : { reto: true }) }
  curvas.set(nova, { grid, xy })
  if (corte !== undefined && agua.tipo === 'rio') {
    const { inteira, tirados } = corte
    const antes = curvaGuardada(inteira, grid).slice(0, (tirados + 1) * 2)
    // O pedaço começa entre o último ponto tirado e o primeiro que ficou.
    const de = tirados === 0 ? 0 : comprimento(antes) - Math.hypot(xy[2] - xy[0], xy[3] - xy[1])
    pedacos.set(nova, { inteiro: inteira, tirados, de, ate: de + comprimento(xy) })
  }
  return nova
}

/** `nova` é a mesma água com outro campo: a curva e o pedaço de `agua` valem nela. */
export function comACurvaDe<A extends Agua>(nova: A, agua: Agua): A {
  const [curva, pedaco] = [curvas.get(agua), pedacos.get(agua)]
  if (curva !== undefined) curvas.set(nova, curva)
  if (pedaco !== undefined) pedacos.set(nova, pedaco)
  return nova
}

/** O ponto (px de mundo) está na água? O rio pela largura; o lago e o mar pelo contorno, fora da terra (`Agua.ilhas`) e da areia pintada (`Agua.bancos`). */
export function pontoNaAgua(agua: Agua, grid: number, x: number, y: number): boolean {
  const xy = curvaGuardada(agua, grid)
  if (agua.tipo === 'rio') return distanciaAoTraco(xy, x, y) <= (larguraDoRio(agua) * grid) / 2
  if (xy.length < 6 || !indiceDoContorno(xy, grid).dentro(x, y)) return false
  if (agua.ilhas !== undefined && indiceGuardado(agua.ilhas, grid).dentro(x, y)) return false
  return agua.bancos === undefined || !indiceGuardado(agua.bancos, grid).dentro(x, y)
}

/** A caixa da água em px de mundo: o rio com a meia largura; o lago e o mar com a areia pintada, que pode passar da beira. */
export function caixaDaAgua(agua: Agua, grid: number): { x0: number; y0: number; x1: number; y1: number } {
  const xy = curvaGuardada(agua, grid)
  const folga = agua.tipo === 'rio' ? (larguraDoRio(agua) * grid) / 2 : 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i + 1 < xy.length; i += 2) {
    x0 = Math.min(x0, xy[i])
    y0 = Math.min(y0, xy[i + 1])
    x1 = Math.max(x1, xy[i])
    y1 = Math.max(y1, xy[i + 1])
  }
  const areia = agua.bancos === undefined ? null : caixaDosAneis(agua.bancos)
  if (areia !== null) return { x0: Math.min(x0, areia.x0), y0: Math.min(y0, areia.y0), x1: Math.max(x1, areia.x1), y1: Math.max(y1, areia.y1) }
  return { x0: x0 - folga, y0: y0 - folga, x1: x1 + folga, y1: y1 + folga }
}

/** A água de cima (a última da lista) que tem o ponto, ou `null`. */
export function aguaNoPonto(aguas: readonly Agua[], grid: number, x: number, y: number): Agua | null {
  for (let i = aguas.length - 1; i >= 0; i -= 1) if (pontoNaAgua(aguas[i], grid, x, y)) return aguas[i]
  return null
}
