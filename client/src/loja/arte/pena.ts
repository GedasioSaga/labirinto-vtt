/**
 * A PENA DA LOJA: tudo o que se vê no palco é desenhado por aqui, em curvas, com a receita do estilo da casa: cor em massa, luz de cima à
 * esquerda, sombra embaixo à direita e contorno no tom escuro da própria cor, nunca preto. O desenho vira uma lista de passos, pintada no
 * canvas do pintor (`palco/pintor.worker.ts`), fora da thread da tela.
 */
import type { Sorte } from '../../regras/loja/sorteio'

export type Ctx = OffscreenCanvasRenderingContext2D
type Lab = [number, number, number]
export type Pontos = readonly (readonly number[])[]
type Paradas = readonly (readonly [number, string])[]
export type Tinta = string | { g: 'l'; p: [number, number, number, number]; s: Paradas } | { g: 'r'; p: [number, number, number]; s: Paradas }

export type Passo =
  | { t: 'c'; d: string; tinta: Tinta; op: number; borrao: number; modo?: GlobalCompositeOperation }
  | { t: 't'; d: string; tinta: Tinta; esp: number; op: number; ponta: CanvasLineCap; trace?: number[]; borrao: number; modo?: GlobalCompositeOperation; dx: number; dy: number }
  | { t: 'g'; x: number; y: number; giro: number; ex: number; ey: number; px: number; py: number; op: number; corta?: string }
  | { t: 'f' }

interface JeitoDoCheio {
  op?: number
  borrao?: number
  modo?: GlobalCompositeOperation
}
interface JeitoDoTraco extends JeitoDoCheio {
  ponta?: CanvasLineCap
  trace?: number[]
  dx?: number
  dy?: number
}
interface JeitoDoGrupo {
  x?: number
  y?: number
  giro?: number
  ex?: number
  ey?: number
  px?: number
  py?: number
  op?: number
  corta?: string
}
interface JeitoDoVolume {
  forca?: number
  larg?: number
  esp?: number
  contorno?: string
  dentro?: (p: Pena) => void
}
export interface Pena {
  passos: Passo[]
  cheio(d: string, tinta: Tinta, o?: JeitoDoCheio): Pena
  traco(d: string, cor: Tinta, esp: number, o?: JeitoDoTraco): Pena
  grupo(o: JeitoDoGrupo, fn: (p: Pena) => void): Pena
  /** A massa da casa: gradiente do claro para o escuro, fio de luz dentro da borda de cima e contorno na própria cor. */
  volume(d: string, cor: string, o?: JeitoDoVolume): Pena
  /** Sombra que a coisa deita embaixo dela. */
  chao(cx: number, cy: number, rx: number, ry: number, op?: number): Pena
  /** Brilho curto de coisa polida. */
  brilho(d: string, esp?: number, op?: number, cor?: string): Pena
}

// ---------------------------------------------------------------- cor, em OKLab: clarear e escurecer sem sujar
const paraLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const deLinear = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const guardadas = new Map<string, Lab>()

function lab(cor: string): Lab {
  const guardada = guardadas.get(cor)
  if (guardada !== undefined) return guardada
  const canal = (i: number): number => paraLinear(parseInt(cor.slice(i, i + 2), 16) / 255)
  const [r, g, b] = [canal(1), canal(3), canal(5)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x: Lab = [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  guardadas.set(cor, x)
  return x
}
function hex([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, deLinear(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('')}`
}

const TONS_GUARDADOS = 6000
const tons = new Map<string, string>()
/** A mesma cor mais clara (d > 0, puxando para o quente) ou mais escura (d < 0, puxando para o frio). */
export function tom(cor: string, d: number): string {
  const chave = `${cor}${d}`
  const guardado = tons.get(chave)
  if (guardado !== undefined) return guardado
  const [L, a, b] = lab(cor)
  const x = hex([Math.min(0.985, Math.max(0.13, L + d)), a * (d < 0 ? 1.04 : 0.95) + (d > 0 ? 0.004 : 0.002), b * (d < 0 ? 0.92 : 1) + d * 0.045])
  if (tons.size > TONS_GUARDADOS) tons.clear()
  tons.set(chave, x)
  return x
}
export function mistura(de: string, para: string, t: number): string {
  const [x, y] = [lab(de), lab(para)]
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t])
}
/** O contorno: a própria cor com 58% da luz, e nunca abaixo do piso do estilo. */
export function contorno(cor: string): string {
  const [L, a, b] = lab(cor)
  return hex([Math.max(0.24, L * 0.58), a * 0.95 + 0.004, b * 0.85])
}
export const alfa = (cor: string, a: number): string => `${cor}${Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0')}`

// ---------------------------------------------------------------- formas, sempre em curvas absolutas
const n = (v: number): number => Math.round(v * 100) / 100
export const pol = (pontos: Pontos, fecha = true): string => `M${pontos.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${fecha ? 'Z' : ''}`
export function liso(p: Pontos, fecha = true, tensao = 1): string {
  const m = p.length
  const pega = (i: number): readonly number[] => (fecha ? p[(i + m) % m] : p[Math.min(m - 1, Math.max(0, i))])
  let d = `M${n(p[0][0])} ${n(p[0][1])}`
  for (let i = 0; i < (fecha ? m : m - 1); i++) {
    const [a, b, c, e] = [pega(i - 1), pega(i), pega(i + 1), pega(i + 2)]
    const k = tensao / 6
    d += `C${n(b[0] + (c[0] - a[0]) * k)} ${n(b[1] + (c[1] - a[1]) * k)} ${n(c[0] - (e[0] - b[0]) * k)} ${n(c[1] - (e[1] - b[1]) * k)} ${n(c[0])} ${n(c[1])}`
  }
  return d + (fecha ? 'Z' : '')
}
export function elipse(cx: number, cy: number, rx: number, ry = rx, giro = 0): string {
  const k = 0.5523
  const [co, se] = [Math.cos((giro * Math.PI) / 180), Math.sin((giro * Math.PI) / 180)]
  const q = (x: number, y: number): string => `${n(cx + x * rx * co - y * ry * se)} ${n(cy + x * rx * se + y * ry * co)}`
  return `M${q(1, 0)}C${q(1, k)} ${q(k, 1)} ${q(0, 1)}C${q(-k, 1)} ${q(-1, k)} ${q(-1, 0)}C${q(-1, -k)} ${q(-k, -1)} ${q(0, -1)}C${q(k, -1)} ${q(1, -k)} ${q(1, 0)}Z`
}
/** Retângulo com cantos redondos; `r` é um número ou os quatro cantos (cima-esquerda, cima-direita, baixo-direita, baixo-esquerda). */
export function ret(x: number, y: number, w: number, h: number, r: number | readonly [number, number, number, number] = 0): string {
  const [a, b, c, d] = (typeof r === 'number' ? [r, r, r, r] : r).map((v) => Math.min(v, w / 2, h / 2))
  const k = 0.45
  return `M${n(x + a)} ${n(y)}L${n(x + w - b)} ${n(y)}C${n(x + w - b * k)} ${n(y)} ${n(x + w)} ${n(y + b * k)} ${n(x + w)} ${n(y + b)}L${n(x + w)} ${n(y + h - c)}C${n(x + w)} ${n(y + h - c * k)} ${n(x + w - c * k)} ${n(y + h)} ${n(x + w - c)} ${n(y + h)}L${n(x + d)} ${n(y + h)}C${n(x + d * k)} ${n(y + h)} ${n(x)} ${n(y + h - d * k)} ${n(x)} ${n(y + h - d)}L${n(x)} ${n(y + a)}C${n(x)} ${n(y + a * k)} ${n(x + a * k)} ${n(y)} ${n(x + a)} ${n(y)}Z`
}
/** Espelha uma metade (pontos do eixo de cima para o de baixo, pela direita) em volta de x = `eixo`. */
export const espelhar = (metade: Pontos, eixo = 50): Pontos => [...metade, ...[...metade].reverse().filter(([x]) => Math.abs(x - eixo) > 0.01).map(([x, y]) => [2 * eixo - x, y])]

function caixa(d: string): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  let i = 0
  for (const v of d.match(/-?\d+(?:\.\d+)?/g) ?? []) {
    const num = Number(v)
    if (i++ % 2 === 0) {
      if (num < x0) x0 = num
      if (num > x1) x1 = num
    } else {
      if (num < y0) y0 = num
      if (num > y1) y1 = num
    }
  }
  return [x0, y0, x1, y1]
}

// ---------------------------------------------------------------- a pena
const SOMBRA = '#2c1f1c'

export function criarPena(): Pena {
  const passos: Passo[] = []
  const pena: Pena = {
    passos,
    cheio(d, tinta, o = {}) {
      passos.push({ t: 'c', d, tinta, op: o.op ?? 1, borrao: o.borrao ?? 0, modo: o.modo })
      return pena
    },
    traco(d, cor, esp, o = {}) {
      passos.push({ t: 't', d, tinta: cor, esp, op: o.op ?? 1, ponta: o.ponta ?? 'round', trace: o.trace, borrao: o.borrao ?? 0, modo: o.modo, dx: o.dx ?? 0, dy: o.dy ?? 0 })
      return pena
    },
    grupo(o, fn) {
      passos.push({ t: 'g', x: o.x ?? 0, y: o.y ?? 0, giro: o.giro ?? 0, ex: o.ex ?? 1, ey: o.ey ?? o.ex ?? 1, px: o.px ?? 0, py: o.py ?? 0, op: o.op ?? 1, corta: o.corta })
      fn(pena)
      passos.push({ t: 'f' })
      return pena
    },
    volume(d, cor, o = {}) {
      const [x0, y0, x1, y1] = caixa(d)
      const f = o.forca ?? 1
      const larg = o.larg ?? Math.min(6, Math.max(1.4, Math.min(x1 - x0, y1 - y0) * 0.13))
      pena.cheio(d, linear(x0, y0, x0 + (x1 - x0) * 0.75, y1, [[0, tom(cor, 0.055 * f)], [0.5, cor], [1, tom(cor, -0.075 * f)]]))
      if (o.dentro !== undefined || larg > 0) {
        pena.grupo({ corta: d }, () => {
          o.dentro?.(pena)
          if (larg <= 0) return
          pena.traco(d, tom(cor, -0.15), larg * 1.7, { op: 0.42 * f, dx: -larg * 0.42, dy: -larg * 0.5 })
          pena.traco(d, tom(cor, 0.17), larg * 0.9, { op: 0.6 * f, dx: larg * 0.42, dy: larg * 0.45 })
        })
      }
      if (o.esp !== 0) pena.traco(d, o.contorno ?? contorno(cor), o.esp ?? 1.7)
      return pena
    },
    chao: (cx, cy, rx, ry, op = 0.3) => pena.cheio(elipse(cx, cy, rx, ry), radial(cx, cy, rx, [[0, alfa(SOMBRA, op)], [0.6, alfa(SOMBRA, op * 0.6)], [1, alfa(SOMBRA, 0)]])),
    brilho: (d, esp = 1.6, op = 0.7, cor = '#fffaf0') => pena.traco(d, cor, esp, { op }),
  }
  return pena
}
export const linear = (x1: number, y1: number, x2: number, y2: number, paradas: Paradas): Tinta => ({ g: 'l', p: [x1, y1, x2, y2], s: paradas })
export const radial = (cx: number, cy: number, r: number, paradas: Paradas): Tinta => ({ g: 'r', p: [cx, cy, r], s: paradas })

/** Veio de madeira dentro de uma forma: riscos compridos, quase paralelos, com um nó de vez em quando. */
export function veios(pena: Pena, x: number, y: number, w: number, h: number, cor: string, r: Sorte, o: { deitado?: boolean; n?: number; no?: number } = {}): void {
  const deitado = o.deitado ?? w > h
  const [comp, larg] = deitado ? [w, h] : [h, w]
  const quantos = o.n ?? Math.max(2, Math.round(larg / 9))
  for (let i = 0; i < quantos; i++) {
    const base = ((i + 0.5 + (r() - 0.5) * 0.7) / quantos) * larg
    const pts: number[][] = []
    for (let k = 0; k <= 5; k++) {
      const ao = (k / 5) * comp
      const de = base + (r() - 0.5) * larg * 0.06
      pts.push(deitado ? [x + ao, y + de] : [x + de, y + ao])
    }
    pena.traco(liso(pts, false), tom(cor, r() < 0.6 ? -0.09 : 0.06), 0.8 + r() * 1.3, { op: 0.25 + r() * 0.3 })
  }
  if (r() < (o.no ?? 0.35)) {
    const [cx, cy] = [x + w * (0.2 + r() * 0.6), y + h * (0.25 + r() * 0.5)]
    const [rx, ry] = deitado ? [7, 3.2] : [3.2, 7]
    pena.traco(elipse(cx, cy, rx, ry), tom(cor, -0.12), 1.1, { op: 0.5 }).cheio(elipse(cx, cy, rx * 0.45, ry * 0.45), tom(cor, -0.13), { op: 0.55 })
  }
}

// ---------------------------------------------------------------- a saída
const CAMINHOS_GUARDADOS = 3000
const caminhos = new Map<string, Path2D>()
function caminho(d: string): Path2D {
  const guardado = caminhos.get(d)
  if (guardado !== undefined) return guardado
  const c = new Path2D(d)
  if (caminhos.size > CAMINHOS_GUARDADOS) caminhos.clear()
  caminhos.set(d, c)
  return c
}
function tintaDoCanvas(ctx: Ctx, t: Tinta): string | CanvasGradient {
  if (typeof t === 'string') return t
  const g = t.g === 'l' ? ctx.createLinearGradient(...t.p) : ctx.createRadialGradient(t.p[0], t.p[1], 0, t.p[0], t.p[1], t.p[2])
  for (const [onde, cor] of t.s) g.addColorStop(onde, cor)
  return g
}
/** Pinta os passos num canvas. As curvas ficam guardadas: quase tudo se pinta mais de uma vez. */
export function noCanvas(ctx: Ctx, passos: readonly Passo[]): void {
  const pilha: number[] = []
  let op = 1
  for (const p of passos) {
    if (p.t === 'g') {
      pilha.push(op)
      op *= p.op
      ctx.save()
      ctx.translate(p.x + p.px, p.y + p.py)
      if (p.giro !== 0) ctx.rotate((p.giro * Math.PI) / 180)
      if (p.ex !== 1 || p.ey !== 1) ctx.scale(p.ex, p.ey)
      ctx.translate(-p.px, -p.py)
      if (p.corta !== undefined) ctx.clip(caminho(p.corta))
      continue
    }
    if (p.t === 'f') {
      ctx.restore()
      op = pilha.pop() ?? 1
      continue
    }
    ctx.globalAlpha = op * p.op
    if (p.modo !== undefined) ctx.globalCompositeOperation = p.modo
    if (p.borrao > 0) ctx.filter = `blur(${p.borrao}px)`
    const c = caminho(p.d)
    if (p.t === 'c') {
      ctx.fillStyle = tintaDoCanvas(ctx, p.tinta)
      ctx.fill(c)
    } else {
      ctx.strokeStyle = tintaDoCanvas(ctx, p.tinta)
      ctx.lineWidth = p.esp
      ctx.lineCap = p.ponta
      ctx.lineJoin = 'round'
      if (p.trace !== undefined) ctx.setLineDash(p.trace)
      ctx.translate(p.dx, p.dy)
      ctx.stroke(c)
      ctx.translate(-p.dx, -p.dy)
      if (p.trace !== undefined) ctx.setLineDash([])
    }
    if (p.modo !== undefined) ctx.globalCompositeOperation = 'source-over'
    if (p.borrao > 0) ctx.filter = 'none'
  }
  ctx.globalAlpha = 1
}
