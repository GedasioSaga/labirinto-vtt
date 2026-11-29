/**
 * AS 6 PINTURAS DE FÁBRICA da pintura de parede (folha aprovada em 28/11/2026, `docs/design/pintura-objeto/fonte/
 * desenho.js`, `camadasPaisagem` a `camadasAbstrato`), em camadas: cada camada é uma forma com a cor (ou o degradê
 * de cima para baixo), a transparência, a borda macia e o recorte de outra forma. As medidas são as da folha, em px
 * da janela (0..w, 0..h, y para baixo); `pintura.ts` põe a janela no lugar e recorta.
 *
 * A folha desenha com o `Path2D` do navegador; aqui o mesmo caminho vira pontos (`caminho()`), e as curvas viram
 * trechos retos curtos, para o pintor das peças (`motor.ts`) ler como polígono (preencher) ou como cadeia (traço).
 * As cores são as da folha; nenhum canal passa de 245.
 */
import type { Rgb } from '../../ruido'
import { caixa, cadeia, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'

/** Os pontos de um caminho da folha: cada trecho, aberto ou fechado. */
export interface Tracado {
  readonly subs: readonly (readonly Ponto[])[]
}

export type Desenho = Forma | Tracado

export interface Camada {
  readonly d: Desenho
  /** A cor chapada, ou o degradê de cima (`grad[2]` em y = `grad[0]`) para baixo (`grad[3]` em y = `grad[1]`). */
  readonly cor?: string
  readonly grad?: readonly [number, number, string, string]
  readonly alfa?: number
  /** A borda macia, em px da janela (o desfoque da folha). */
  readonly macio?: number
  /** O recorte: a camada só pinta dentro desta forma. */
  readonly clip?: Desenho
  /** Traço de `linha` px no lugar do preenchimento. */
  readonly linha?: number
}

export type PinturaDeFabrica = 'paisagem' | 'retrato' | 'naturezaMorta' | 'mar' | 'castelo' | 'abstrato'

/** Quantos trechos retos cada curva da folha vira. */
const PASSOS_DA_CURVA = 10

export function ehTracado(d: Desenho): d is Tracado {
  return 'subs' in d
}

/** O desenho como forma cheia: cada trecho fechado vira um polígono, e os trechos se juntam. */
export function formaCheia(d: Desenho): Forma | null {
  if (!ehTracado(d)) return d
  let forma: Forma | null = null
  for (const sub of d.subs) {
    if (sub.length < 3) continue
    const p = poligono(sub)
    forma = forma === null ? p : uniao(forma, p)
  }
  return forma
}

/** O desenho como traço de `largura` px (as linhas da folha, de ponta redonda). */
export function formaDoTraco(d: Desenho, largura: number): Forma | null {
  if (!ehTracado(d)) return d
  let forma: Forma | null = null
  for (const sub of d.subs) {
    if (sub.length < 2) continue
    const t = cadeia(sub, largura / 2)
    forma = forma === null ? t : uniao(forma, t)
  }
  return forma
}

/** O `Path2D` da folha, em pontos. */
export function caminho(): {
  moveTo: (x: number, y: number) => void
  lineTo: (x: number, y: number) => void
  quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => void
  ellipse: (cx: number, cy: number, rx: number, ry: number, giro: number, a0: number, a1: number, antiHorario?: boolean) => void
  arc: (cx: number, cy: number, r: number, a0: number, a1: number, antiHorario?: boolean) => void
  rect: (x: number, y: number, w: number, h: number) => void
  closePath: () => void
  tracado: () => Tracado
} {
  const subs: Ponto[][] = []
  let atual: Ponto[] | null = null
  let ultimo: Ponto = [0, 0]
  const por = (x: number, y: number): void => {
    if (atual === null) {
      atual = []
      subs.push(atual)
    }
    atual.push([x, y])
    ultimo = [x, y]
  }
  const ellipse = (cx: number, cy: number, rx: number, ry: number, giro: number, a0: number, a1Pedido: number, antiHorario = false): void => {
    let a1 = a1Pedido
    if (!antiHorario && a1 < a0) a1 += Math.PI * 2
    if (antiHorario && a1 > a0) a1 -= Math.PI * 2
    const passos = PASSOS_DA_CURVA * 2
    const cg = Math.cos(giro)
    const sg = Math.sin(giro)
    for (let i = 0; i <= passos; i += 1) {
      const a = a0 + ((a1 - a0) * i) / passos
      const ex = Math.cos(a) * rx
      const ey = Math.sin(a) * ry
      por(cx + ex * cg - ey * sg, cy + ex * sg + ey * cg)
    }
  }
  return {
    moveTo(x, y) {
      atual = [[x, y]]
      subs.push(atual)
      ultimo = [x, y]
    },
    lineTo: por,
    quadraticCurveTo(cx, cy, x, y) {
      const [x0, y0] = ultimo
      for (let i = 1; i <= PASSOS_DA_CURVA; i += 1) {
        const t = i / PASSOS_DA_CURVA
        const a = (1 - t) * (1 - t)
        const b = 2 * (1 - t) * t
        const c = t * t
        por(a * x0 + b * cx + c * x, a * y0 + b * cy + c * y)
      }
    },
    ellipse,
    arc(cx, cy, r, a0, a1, antiHorario) {
      ellipse(cx, cy, r, r, 0, a0, a1, antiHorario)
    },
    rect(x, y, w, h) {
      subs.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
      atual = null
    },
    closePath() {
      atual = null
    },
    tracado: () => ({ subs }),
  }
}

const ret = (x0: number, y0: number, x1: number, y1: number): Forma => caixa(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1))
const elip = (cx: number, cy: number, rx: number, ry: number = rx, giro = 0): Forma =>
  giro === 0 ? elipse(cx, cy, Math.abs(rx), Math.abs(ry)) : elipseGirada(cx, cy, Math.abs(rx), Math.abs(ry), giro)
const bolhas = (lista: readonly (readonly number[])[]): Forma => {
  let forma: Forma | null = null
  for (const [cx, cy, rx, ry, giro] of lista) {
    const e = elip(cx, cy, rx, ry, giro ?? 0)
    forma = forma === null ? e : uniao(forma, e)
  }
  return forma ?? caixa(0, 0, 0, 0)
}
const poli = (pontos: readonly Ponto[]): Forma => poligono(pontos)
const linha = (pontos: readonly Ponto[]): Tracado => ({ subs: [pontos] })

/** Contorno fechado e suave pelos pontos médios (`suave` da folha). */
function suave(pts: readonly Ponto[]): Tracado {
  const p = caminho()
  const n = pts.length
  const meio = (a: Ponto, b: Ponto): Ponto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const m0 = meio(pts[n - 1], pts[0])
  p.moveTo(m0[0], m0[1])
  for (let i = 0; i < n; i += 1) {
    const m = meio(pts[i], pts[(i + 1) % n])
    p.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1])
  }
  return p.tracado()
}

/** Beira de cima ondulada fechada pelo fundo (`morro` da folha). */
function morro(pts: readonly Ponto[], yFundo: number): Tracado {
  const p = caminho()
  const n = pts.length
  p.moveTo(pts[0][0], yFundo)
  p.lineTo(pts[0][0], pts[0][1])
  for (let i = 1; i < n - 1; i += 1) {
    const a = pts[i]
    const b = pts[i + 1]
    const fim: Ponto = i === n - 2 ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    p.quadraticCurveTo(a[0], a[1], fim[0], fim[1])
  }
  p.lineTo(pts[n - 1][0], yFundo)
  return p.tracado()
}

function curvaAberta(pts: readonly Ponto[]): Tracado {
  const p = caminho()
  const n = pts.length
  p.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < n - 1; i += 1) {
    const a = pts[i]
    const b = pts[i + 1]
    const fim: Ponto = i === n - 2 ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    p.quadraticCurveTo(a[0], a[1], fim[0], fim[1])
  }
  if (n === 2) p.lineTo(pts[1][0], pts[1][1])
  return p.tracado()
}

/** Sorteio fixo da folha (`acaso`): mesma semente, mesmas ondas. */
function acaso(semente: number): () => number {
  let s = semente >>> 0 || 1
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    s ^= s >>> 12
    return (s >>> 0) / 4294967296
  }
}

export function rgbDoHex(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function paisagem(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const m = Math.min(w, h)
  const e = Math.max(3, m * 0.03)
  const alto = h / w > 1.35
  const hy = h * (alto ? 0.5 : 0.47)
  L.push({ d: ret(-e, -e, w + e, hy + 2), grad: [0, hy, '#a3b6bf', '#dcd2b6'] })
  L.push({ d: elip(w * 0.66, hy * 0.82, m * 0.26, m * 0.15), cor: '#e8dec2', alfa: 0.6, macio: m * 0.09 })
  const nuvem = (cx: number, cy: number, k: number): Forma => bolhas([[cx - k, cy + k * 0.12, k * 0.55, k * 0.3], [cx - k * 0.3, cy - k * 0.1, k * 0.7, k * 0.42], [cx + k * 0.45, cy + k * 0.02, k * 0.6, k * 0.34], [cx + k * 1.02, cy + k * 0.16, k * 0.4, k * 0.24]])
  L.push({ d: nuvem(w * 0.28, hy * (alto ? 0.3 : 0.36), m * 0.12), cor: '#ece7d9', macio: m * 0.025 })
  if (alto) L.push({ d: nuvem(w * 0.72, hy * 0.62, m * 0.08), cor: '#e6e0d0', macio: m * 0.02 })
  const mm = m * 0.55
  L.push({
    d: poli([[-e, hy + 2], [-e, hy - mm * 0.14], [w * 0.1, hy - mm * 0.22], [w * 0.2, hy - mm * 0.1], [w * 0.36, hy - mm * 0.3], [w * 0.5, hy - mm * 0.12], [w * 0.63, hy - mm * 0.24], [w * 0.78, hy - mm * 0.08], [w * 0.9, hy - mm * 0.17], [w + e, hy - mm * 0.1], [w + e, hy + 2]]),
    grad: [hy - mm * 0.3, hy, '#8a98a3', '#a2acaf'],
    macio: m * 0.008,
  })
  L.push({ d: morro([[-e, hy + h * 0.03], [w * 0.25, hy - h * 0.02], [w * 0.55, hy + h * 0.045], [w * 0.82, hy + h * 0.0], [w + e, hy + h * 0.03]], h + e), grad: [hy, h, '#8aa074', '#71875e'] })
  const k = m * 0.05
  const cx = w * 0.2
  const cy = hy + h * 0.012
  L.push({ d: ret(cx - k * 0.7, cy - k * 0.55, cx + k * 0.7, cy + k * 0.35), cor: '#d6cab0' })
  L.push({ d: poli([[cx - k * 0.95, cy - k * 0.5], [cx, cy - k * 1.25], [cx + k * 0.95, cy - k * 0.5]]), cor: '#a26a52' })
  const yf = hy + (h - hy) * 0.38
  L.push({ d: morro([[-e, yf + h * 0.02], [w * 0.35, yf - h * 0.012], [w * 0.7, yf + h * 0.03], [w + e, yf]], h + e), grad: [yf, h, '#a4a46c', '#888c57'] })
  L.push({
    d: suave([[w * 0.3, h + e], [w * 0.4, h * 0.9], [w * 0.5, yf + (h - yf) * 0.35], [w * 0.62, hy + (h - hy) * 0.1], [w * 0.6, hy + (h - hy) * 0.1], [w * 0.47, yf + (h - yf) * 0.3], [w * 0.36, h * 0.9], [w * 0.5, h + e]]),
    grad: [hy, h, '#c9ad80', '#d3b98d'],
  })
  const tx = w * (alto ? 0.72 : 0.78)
  const tb = yf + (h - yf) * 0.3
  const th = m * (alto ? 0.36 : 0.32)
  L.push({ d: poli([[tx - th * 0.05, tb], [tx - th * 0.025, tb - th * 0.58], [tx + th * 0.025, tb - th * 0.58], [tx + th * 0.05, tb]]), cor: '#5e4a37' })
  const copa = bolhas([[tx - th * 0.19, tb - th * 0.64, th * 0.24, th * 0.2], [tx + th * 0.17, tb - th * 0.67, th * 0.25, th * 0.21], [tx, tb - th * 0.87, th * 0.26, th * 0.23]])
  L.push({ d: copa, cor: '#5d7c50' })
  L.push({ d: elip(tx + th * 0.2, tb - th * 0.58, th * 0.3, th * 0.16), cor: '#4c6943', clip: copa })
  L.push({ d: elip(tx - th * 0.12, tb - th * 0.95, th * 0.13, th * 0.08), cor: '#77955f', clip: copa, macio: th * 0.04 })
  return L
}

function retrato(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const e = Math.max(3, Math.min(w, h) * 0.03)
  const alto = h / w > 1.35
  const cx = w * 0.53
  const U = alto ? Math.min(w * 0.11, h * 0.052) : Math.min(w * 0.13, h * 0.15)
  const cy = alto ? h * 0.17 : h * 0.37
  L.push({ d: ret(-e, -e, w + e, h + e), grad: [0, h, '#4b4636', '#2c2920'] })
  L.push({ d: elip(cx, cy + U * 0.8, U * 3.6, U * 3.1), cor: '#5d5641', alfa: 0.6, macio: U * 1.2 })
  const cortina = caminho()
  cortina.moveTo(-e, -e)
  cortina.lineTo(w * 0.34, -e)
  cortina.quadraticCurveTo(w * 0.2, h * 0.18, w * 0.13, h * 0.36)
  cortina.quadraticCurveTo(w * 0.08, h * 0.52, w * 0.1, h * 0.64)
  cortina.lineTo(-e, h * 0.68)
  const panoDaCortina = cortina.tracado()
  L.push({ d: panoDaCortina, grad: [0, h * 0.68, '#743a3c', '#4c2528'] })
  L.push({ d: curvaAberta([[w * 0.2, -e], [w * 0.1, h * 0.25], [w * 0.05, h * 0.6]]), cor: '#3e1d20', linha: Math.max(0.8, U * 0.12), clip: panoDaCortina, macio: U * 0.1 })
  const pescoY = cy + U * 0.95
  const ombroY = cy + U * 1.9
  if (alto) {
    const piso = h * 0.9
    L.push({ d: ret(-e, piso, w + e, h + e), grad: [piso, h, '#3d372b', '#2b271f'] })
    L.push({ d: poli([[cx - U * 2.4, ombroY], [cx + U * 2.4, ombroY], [cx + U * 3.6, piso - U * 0.3], [cx - U * 3.6, piso - U * 0.3]]), grad: [ombroY, piso, '#5c2b2f', '#47211f'] })
    const joelho = h * 0.66
    L.push({ d: ret(cx - U * 1.15, h * 0.52, cx + U * 1.15, h * 0.69), cor: '#393c45' })
    for (const lado of [-1, 1]) {
      const x0 = lado < 0 ? cx - U * 1.05 : cx + U * 0.22
      L.push({ d: ret(x0, joelho, x0 + U * 0.83, piso - U * 0.25), cor: '#cbc1ab' })
      L.push({ d: elip(x0 + U * 0.42 + lado * U * 0.15, piso - U * 0.2, U * 0.62, U * 0.24), cor: '#2c241f' })
    }
    L.push({ d: poli([[cx - U * 0.7, pescoY], [cx - U * 2.6, ombroY + U * 0.3], [cx - U * 2.9, joelho - U * 0.2], [cx + U * 2.9, joelho - U * 0.2], [cx + U * 2.6, ombroY + U * 0.3], [cx + U * 0.7, pescoY]]), grad: [ombroY, joelho, '#323849', '#272b38'] })
    L.push({ d: ret(cx - U * 0.42, pescoY + U * 1.2, cx + U * 0.42, h * 0.53), cor: '#7a5b3e' })
    L.push({ d: ret(cx - U * 2.75, h * 0.49, cx + U * 2.75, h * 0.515), cor: '#4a3a2a' })
    L.push({ d: linha([[cx + U * 2.15, h * 0.5], [cx + U * 3.25, h * 0.82]]), cor: '#8e9196', linha: Math.max(0.8, U * 0.22) })
    L.push({ d: linha([[cx + U * 1.75, h * 0.505], [cx + U * 2.55, h * 0.485]]), cor: '#b89552', linha: Math.max(0.8, U * 0.2) })
    L.push({ d: elip(cx - U * 2.65, h * 0.47, U * 0.34, U * 0.42), cor: '#c99f82' })
    L.push({ d: elip(cx + U * 2.1, h * 0.5, U * 0.36, U * 0.32), cor: '#c99f82' })
  } else {
    L.push({ d: poli([[cx - U * 0.7, pescoY], [cx - U * 3.0, ombroY + U * 0.4], [cx - U * 3.7, h + e], [cx + U * 3.7, h + e], [cx + U * 3.0, ombroY + U * 0.4], [cx + U * 0.7, pescoY]]), grad: [ombroY, h, '#333a4b', '#262a36'] })
    L.push({ d: elip(cx - U * 2.0, ombroY + U * 0.7, U * 1.0, U * 0.5), cor: '#465066', alfa: 0.6, macio: U * 0.4 })
  }
  L.push({ d: ret(cx - U * 0.34, cy + U * 0.55, cx + U * 0.34, pescoY + U * 0.35), cor: '#c49a7c' })
  L.push({ d: poli([[cx - U * 0.88, pescoY + U * 0.05], [cx + U * 0.88, pescoY + U * 0.05], [cx + U * 0.46, pescoY + U * 1.5], [cx, pescoY + U * 1.9], [cx - U * 0.46, pescoY + U * 1.5]]), cor: '#ddd5c1' })
  const corrente = caminho()
  corrente.moveTo(cx - U * 1.9, ombroY + U * 0.15)
  corrente.quadraticCurveTo(cx, ombroY + U * 2.3, cx + U * 1.9, ombroY + U * 0.15)
  L.push({ d: corrente.tracado(), cor: '#b89552', linha: Math.max(0.8, U * 0.13) })
  L.push({ d: elip(cx, ombroY + U * 1.3, U * 0.24, U * 0.24), cor: '#c4a35e' })
  const rosto = elip(cx, cy, U * 0.74, U * 0.95)
  L.push({ d: rosto, cor: '#d3ac8d' })
  L.push({ d: elip(cx + U * 0.55, cy + U * 0.1, U * 0.5, U * 1.1), cor: '#bc9374', clip: rosto, macio: U * 0.15 })
  const cabelo = caminho()
  cabelo.moveTo(cx - U * 0.86, cy + U * 0.62)
  cabelo.quadraticCurveTo(cx - U * 1.0, cy - U * 1.2, cx, cy - U * 1.1)
  cabelo.quadraticCurveTo(cx + U * 1.0, cy - U * 1.2, cx + U * 0.86, cy + U * 0.62)
  cabelo.lineTo(cx + U * 0.62, cy + U * 0.5)
  cabelo.quadraticCurveTo(cx + U * 0.7, cy - U * 0.58, cx, cy - U * 0.64)
  cabelo.quadraticCurveTo(cx - U * 0.7, cy - U * 0.58, cx - U * 0.62, cy + U * 0.5)
  L.push({ d: cabelo.tracado(), cor: '#4a3628' })
  L.push({ d: bolhas([[cx - U * 0.28, cy - U * 0.06, U * 0.09, U * 0.06], [cx + U * 0.28, cy - U * 0.06, U * 0.09, U * 0.06]]), cor: '#3a2a20' })
  L.push({ d: linha([[cx + U * 0.03, cy + U * 0.02], [cx + U * 0.09, cy + U * 0.3], [cx - U * 0.04, cy + U * 0.33]]), cor: '#a2775c', linha: Math.max(0.6, U * 0.06) })
  L.push({ d: linha([[cx - U * 0.2, cy + U * 0.52], [cx + U * 0.2, cy + U * 0.52]]), cor: '#93635a', linha: Math.max(0.6, U * 0.07) })
  return L
}

function naturezaMorta(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const e = Math.max(3, Math.min(w, h) * 0.03)
  const alto = h / w > 1.35
  const tY = h * (alto ? 0.62 : 0.6)
  const K = Math.min(w * 0.2, tY * 0.5)
  L.push({ d: ret(-e, -e, w + e, h + e), grad: [0, h, '#4b4233', '#2d2821'] })
  L.push({ d: elip(w * 0.25, h * 0.2, w * 0.5, h * 0.35), cor: '#62583f', alfa: 0.55, macio: Math.min(w, h) * 0.2 })
  if (alto) {
    const yS = h * 0.32
    L.push({ d: ret(-e, yS + h * 0.016, w + e, yS + h * 0.05), cor: '#241f19', alfa: 0.5, macio: h * 0.012 })
    L.push({ d: ret(-e, yS, w + e, yS + h * 0.018), cor: '#5e4631' })
    const bx = w * 0.66
    const bh = K * 1.4
    const bw = K * 0.44
    const g = caminho()
    g.moveTo(bx - bw / 2, yS)
    g.lineTo(bx - bw / 2, yS - bh * 0.58)
    g.quadraticCurveTo(bx - bw / 2, yS - bh * 0.76, bx - bw * 0.16, yS - bh * 0.8)
    g.lineTo(bx - bw * 0.16, yS - bh)
    g.lineTo(bx + bw * 0.16, yS - bh)
    g.lineTo(bx + bw * 0.16, yS - bh * 0.8)
    g.quadraticCurveTo(bx + bw / 2, yS - bh * 0.76, bx + bw / 2, yS - bh * 0.58)
    g.lineTo(bx + bw / 2, yS)
    const garrafa = g.tracado()
    L.push({ d: garrafa, cor: '#4f6b55' })
    L.push({ d: ret(bx + bw * 0.12, yS - bh, bx + bw, yS), cor: '#3c5442', clip: garrafa })
    L.push({ d: ret(bx - bw * 0.36, yS - bh * 0.62, bx - bw * 0.22, yS - bh * 0.12), cor: '#86a08a', clip: garrafa, alfa: 0.8 })
    const cx = w * 0.32
    L.push({ d: ret(cx - K * 0.24, yS - K * 0.42, cx + K * 0.24, yS), cor: '#b6ad9b' })
    L.push({ d: ret(cx + K * 0.06, yS - K * 0.42, cx + K * 0.24, yS), cor: '#9a917f' })
  }
  L.push({ d: ret(-e, tY, w + e, tY + h * 0.09), grad: [tY, tY + h * 0.09, '#7f6042', '#6a4e35'] })
  L.push({ d: ret(-e, tY + h * 0.09, w + e, h + e), grad: [tY, h, '#4f3a28', '#3b2c1f'] })
  const yBeira = tY + h * 0.09
  const yQueda = Math.min(h * 0.97, yBeira + K * 0.95)
  const toalha = poli([[w * 0.04, tY + h * 0.015], [w * 0.52, tY + h * 0.01], [w * 0.47, yBeira], [w * 0.4, yQueda], [w * 0.2, yQueda - K * 0.12], [w * 0.11, yBeira]])
  L.push({ d: toalha, grad: [tY, yQueda, '#d6c9a8', '#bcae8c'] })
  L.push({ d: poli([[w * 0.11, yBeira], [w * 0.47, yBeira], [w * 0.4, yQueda], [w * 0.2, yQueda - K * 0.12]]), cor: '#b3a582', clip: toalha, alfa: 0.7 })
  if (alto) {
    L.push({ d: elip(w * 0.14, tY - K * 1.5, K * 0.5, K * 0.5), cor: '#f2dc96', alfa: 0.5, macio: K * 0.3 })
    L.push({ d: ret(w * 0.14 - K * 0.07, tY - K * 1.35, w * 0.14 + K * 0.07, tY - K * 0.4), cor: '#e3dbc6' })
    L.push({ d: poli([[w * 0.14 - K * 0.28, tY + h * 0.02], [w * 0.14 + K * 0.28, tY + h * 0.02], [w * 0.14 + K * 0.08, tY - K * 0.4], [w * 0.14 - K * 0.08, tY - K * 0.4]]), cor: '#a68848' })
    L.push({ d: elip(w * 0.14, tY - K * 1.45, K * 0.05, K * 0.1), cor: '#f0d07a' })
  }
  const jx = w * 0.3
  const jb = tY + h * 0.035
  const j = caminho()
  j.moveTo(jx - K * 0.5, jb)
  j.quadraticCurveTo(jx - K * 0.85, jb - K * 0.6, jx - K * 0.3, jb - K * 1.25)
  j.lineTo(jx - K * 0.34, jb - K * 1.5)
  j.lineTo(jx + K * 0.32, jb - K * 1.5)
  j.lineTo(jx + K * 0.28, jb - K * 1.25)
  j.quadraticCurveTo(jx + K * 0.85, jb - K * 0.6, jx + K * 0.5, jb)
  const jarra = j.tracado()
  const a = caminho()
  a.moveTo(jx + K * 0.3, jb - K * 1.3)
  a.quadraticCurveTo(jx + K * 0.95, jb - K * 1.3, jx + K * 0.6, jb - K * 0.55)
  L.push({ d: a.tracado(), cor: '#74493a', linha: Math.max(0.8, K * 0.12) })
  L.push({ d: jarra, cor: '#8a5a46' })
  L.push({ d: elip(jx + K * 0.42, jb - K * 0.6, K * 0.38, K * 0.9), cor: '#6f4637', clip: jarra, macio: K * 0.12 })
  L.push({ d: elip(jx - K * 0.32, jb - K * 0.72, K * 0.11, K * 0.28), cor: '#b07e63', clip: jarra, macio: K * 0.06 })
  const bx = w * 0.64
  const bb = tY + h * 0.045
  L.push({ d: elip(bx + K * 0.22, bb - K * 0.82, K * 0.24, K * 0.31), cor: '#b4a253' })
  L.push({ d: elip(bx - K * 0.3, bb - K * 0.66, K * 0.28, K * 0.26), cor: '#8f4a49' })
  L.push({ d: elip(bx + K * 0.0, bb - K * 0.8, K * 0.25, K * 0.25), cor: '#c48a45' })
  L.push({ d: elip(bx + K * 0.05, bb - K * 1.08, K * 0.12, K * 0.05, -0.5), cor: '#5d7c50' })
  const t = caminho()
  t.moveTo(bx - K * 0.78, bb - K * 0.48)
  t.ellipse(bx, bb - K * 0.48, K * 0.78, K * 0.46, 0, Math.PI, 0, true)
  const tigela = t.tracado()
  L.push({ d: tigela, cor: '#9aa09c' })
  L.push({ d: elip(bx + K * 0.45, bb - K * 0.3, K * 0.45, K * 0.4), cor: '#7d827f', clip: tigela, macio: K * 0.1 })
  L.push({ d: elip(bx, bb - K * 0.48, K * 0.78, K * 0.1), cor: '#b9beba' })
  const yp = tY + h * 0.055
  const pao = elip(w * 0.86, yp, K * 0.46, K * 0.22)
  L.push({ d: pao, cor: '#c49a62' })
  L.push({ d: curvaAberta([[w * 0.86 - K * 0.2, yp - K * 0.08], [w * 0.86 - K * 0.12, yp], [w * 0.86 - K * 0.18, yp + K * 0.1]]), cor: '#9e7546', linha: Math.max(0.6, K * 0.05), clip: pao })
  L.push({ d: curvaAberta([[w * 0.86 + K * 0.08, yp - K * 0.1], [w * 0.86 + K * 0.16, yp], [w * 0.86 + K * 0.1, yp + K * 0.12]]), cor: '#9e7546', linha: Math.max(0.6, K * 0.05), clip: pao })
  return L
}

/** As cristas de onda: 7 no traço firme e 5 mais fracas, como as do estilo Atual da folha. */
const CRISTAS = 12
const SEMENTE_DO_MAR = 31 + 5

function mar(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const m = Math.min(w, h)
  const e = Math.max(3, m * 0.03)
  const alto = h / w > 1.35
  const hy = h * (alto ? 0.56 : 0.5)
  const r = acaso(SEMENTE_DO_MAR)
  L.push({ d: ret(-e, -e, w + e, hy + 2), grad: [0, hy, '#aebdc1', '#e0d6be'] })
  L.push({ d: elip(w * 0.72, hy * 0.72, m * 0.26, m * 0.2), cor: '#efe3c2', alfa: 0.6, macio: m * 0.1 })
  L.push({ d: elip(w * 0.72, hy * 0.74, m * 0.055, m * 0.055), cor: '#efe2bd' })
  const nuvem = (cx: number, cy: number, k: number): Forma => bolhas([[cx - k * 0.8, cy, k * 0.6, k * 0.18], [cx, cy - k * 0.08, k * 0.75, k * 0.24], [cx + k * 0.8, cy + k * 0.02, k * 0.5, k * 0.16]])
  L.push({ d: nuvem(w * 0.13, hy * 0.28, m * 0.13), cor: '#e9e3d4', macio: m * 0.02 })
  if (alto) L.push({ d: nuvem(w * 0.62, hy * 0.14, m * 0.22), cor: '#e4ddcc', macio: m * 0.02 })
  L.push({ d: poli([[-e, hy + 1], [-e, hy - m * 0.06], [w * 0.1, hy - m * 0.085], [w * 0.2, hy - m * 0.035], [w * 0.3, hy + 1]]), cor: '#7c8885' })
  L.push({ d: ret(-e, hy, w + e, h + e), grad: [hy, h, '#5a8890', '#30535d'] })
  L.push({ d: elip(w * 0.72, hy + (h - hy) * 0.28, m * 0.07, (h - hy) * 0.3), cor: '#8fb0ad', alfa: 0.35, macio: m * 0.04 })
  for (let i = 0; i < CRISTAS; i += 1) {
    const t = 0.1 + 0.88 * Math.pow(r(), 1.3)
    const yy = hy + (h - hy) * t
    const comp = w * (0.05 + 0.1 * t)
    const xx = r() * w
    const p = caminho()
    p.moveTo(xx - comp / 2, yy)
    p.quadraticCurveTo(xx, yy - comp * 0.14, xx + comp / 2, yy)
    L.push({ d: p.tracado(), cor: '#88a9aa', linha: Math.max(0.7, m * 0.012 * (0.5 + t)), alfa: i < 7 ? 0.75 : 0.5 })
  }
  const k = Math.min(w * 0.46, h * 0.55)
  const sx = w * 0.45
  const sy = hy + (h - hy) * (alto ? 0.2 : 0.26)
  L.push({ d: elip(sx, sy + k * 0.1, k * 0.45, k * 0.05), cor: '#253f48', alfa: 0.5, macio: k * 0.03 })
  L.push({ d: linha([[sx - k * 0.15, sy - k * 0.08], [sx - k * 0.15, sy - k * 0.78]]), cor: '#3a2c21', linha: Math.max(0.8, k * 0.02) })
  L.push({ d: linha([[sx + k * 0.18, sy - k * 0.09], [sx + k * 0.18, sy - k * 0.64]]), cor: '#3a2c21', linha: Math.max(0.8, k * 0.02) })
  const vela = (x: number, topo: number, base: number, larg: number): Tracado => {
    const p = caminho()
    p.moveTo(x - larg * 0.5, topo)
    p.lineTo(x + larg * 0.45, topo)
    p.quadraticCurveTo(x + larg * 0.72, (topo + base) / 2, x + larg * 0.52, base)
    p.lineTo(x - larg * 0.55, base)
    p.quadraticCurveTo(x - larg * 0.3, (topo + base) / 2, x - larg * 0.5, topo)
    return p.tracado()
  }
  const velaG = vela(sx - k * 0.15, sy - k * 0.7, sy - k * 0.2, k * 0.4)
  const velaP = vela(sx + k * 0.18, sy - k * 0.58, sy - k * 0.22, k * 0.3)
  L.push({ d: velaG, cor: '#e4dcc8' })
  L.push({ d: ret(sx - k * 0.02, sy - k, sx + k * 0.3, sy), cor: '#cdc3ac', clip: velaG, alfa: 0.9 })
  L.push({ d: velaP, cor: '#e4dcc8' })
  L.push({ d: ret(sx + k * 0.28, sy - k, sx + k * 0.6, sy), cor: '#cdc3ac', clip: velaP, alfa: 0.9 })
  L.push({ d: poli([[sx + k * 0.2, sy - k * 0.6], [sx + k * 0.62, sy - k * 0.13], [sx + k * 0.22, sy - k * 0.15]]), cor: '#ddd4bf' })
  L.push({ d: poli([[sx - k * 0.15, sy - k * 0.78], [sx - k * 0.02, sy - k * 0.755], [sx - k * 0.15, sy - k * 0.73]]), cor: '#8f4a49' })
  const casco = poli([[sx - k * 0.5, sy - k * 0.09], [sx + k * 0.56, sy - k * 0.11], [sx + k * 0.42, sy + k * 0.06], [sx - k * 0.4, sy + k * 0.06]])
  L.push({ d: casco, cor: '#4d392b' })
  L.push({ d: ret(sx - k * 0.6, sy - k * 0.12, sx + k * 0.6, sy - k * 0.06), cor: '#6e5139', clip: casco })
  return L
}

function castelo(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const m = Math.min(w, h)
  const e = Math.max(3, m * 0.03)
  const alto = h / w > 1.35
  L.push({ d: ret(-e, -e, w + e, h + e), grad: [0, h * 0.7, '#9cafb8', '#e2d2b0'] })
  L.push({ d: bolhas([[w * 0.2, h * 0.16, m * 0.14, m * 0.05], [w * 0.3, h * 0.14, m * 0.12, m * 0.06]]), cor: '#e9e2d1', macio: m * 0.02 })
  L.push({ d: morro([[-e, h * (alto ? 0.62 : 0.6)], [w * 0.3, h * (alto ? 0.58 : 0.55)], [w * 0.65, h * (alto ? 0.63 : 0.6)], [w + e, h * (alto ? 0.57 : 0.54)]], h + e), cor: '#99a69b' })
  const topo = h * (alto ? 0.44 : 0.5)
  L.push({ d: morro([[-e, h * 0.86], [w * 0.22, h * 0.66], [w * 0.5, topo], [w * 0.75, topo + h * 0.03], [w * 0.92, h * 0.72], [w + e, h * 0.8]], h + e), grad: [topo, h, '#748350', '#5b693f'] })
  L.push({ d: suave([[w * 0.18, h + e], [w * 0.3, h * 0.82], [w * 0.42, h * 0.7], [w * 0.5, topo + h * 0.04], [w * 0.49, topo + h * 0.04], [w * 0.38, h * 0.7], [w * 0.24, h * 0.82], [w * 0.28, h + e]]), cor: '#c4ab80' })
  const K = Math.min(w * 0.44, h * 0.4)
  const cx = w * 0.57
  const by = topo + h * 0.02
  const pedra = '#b0aa9b'
  L.push({ d: ret(cx - K * 0.5, by - K * 0.28, cx + K * 0.5, by), cor: pedra })
  const ameias = caminho()
  for (let i = 0; i < 6; i += 1) ameias.rect(cx - K * 0.47 + i * K * 0.18, by - K * 0.35, K * 0.08, K * 0.075)
  L.push({ d: ameias.tracado(), cor: pedra })
  for (const [x0, x1, alt] of [[-0.64, -0.43, 0.55], [0.42, 0.6, 0.5]]) {
    const torre = ret(cx + K * x0, by - K * alt, cx + K * x1, by)
    L.push({ d: torre, cor: '#a8a294' })
    L.push({ d: ret(cx + K * (x0 + (x1 - x0) * 0.6), by - K, cx + K * x1 + 1, by), cor: '#928d80', clip: torre })
    L.push({ d: poli([[cx + K * (x0 - 0.04), by - K * alt], [cx + (K * (x0 + x1)) / 2, by - K * (alt + 0.27)], [cx + K * (x1 + 0.04), by - K * alt]]), cor: '#5f6a66' })
    L.push({ d: ret(cx + K * ((x0 + x1) / 2 - 0.025), by - K * (alt - 0.12), cx + K * ((x0 + x1) / 2 + 0.025), by - K * (alt - 0.2)), cor: '#3d3a36' })
  }
  const torreMeio = ret(cx - K * 0.17, by - K * 0.74, cx + K * 0.13, by - K * 0.2)
  L.push({ d: torreMeio, cor: '#bab4a5' })
  L.push({ d: ret(cx + K * 0.0, by - K, cx + K * 0.14, by), cor: '#a29d8f', clip: torreMeio })
  L.push({ d: poli([[cx - K * 0.21, by - K * 0.74], [cx - K * 0.02, by - K * 1.0], [cx + K * 0.17, by - K * 0.74]]), cor: '#5f6a66' })
  L.push({ d: linha([[cx - K * 0.02, by - K * 1.0], [cx - K * 0.02, by - K * 1.14]]), cor: '#3a2c21', linha: Math.max(0.6, K * 0.015) })
  L.push({ d: poli([[cx - K * 0.02, by - K * 1.14], [cx + K * 0.12, by - K * 1.1], [cx - K * 0.02, by - K * 1.06]]), cor: '#8f4a49' })
  L.push({ d: ret(cx - K * 0.06, by - K * 0.55, cx + K * 0.0, by - K * 0.45), cor: '#3d3a36' })
  const portao = caminho()
  portao.moveTo(cx - K * 0.07, by)
  portao.lineTo(cx - K * 0.07, by - K * 0.1)
  portao.arc(cx, by - K * 0.1, K * 0.07, Math.PI, 0)
  portao.lineTo(cx + K * 0.07, by)
  L.push({ d: portao.tracado(), cor: '#3e3a35' })
  L.push({ d: bolhas([[w * 0.1, h * 0.88, m * 0.07, m * 0.06], [w * 0.17, h * 0.9, m * 0.06, m * 0.05]]), cor: '#55704a' })
  L.push({ d: bolhas([[w * 0.86, h * 0.84, m * 0.06, m * 0.055]]), cor: '#55704a' })
  return L
}

function abstrato(w: number, h: number): Camada[] {
  const L: Camada[] = []
  const m = Math.min(w, h)
  const e = Math.max(3, m * 0.03)
  const alto = h / w > 1.35
  L.push({ d: ret(-e, -e, w + e, h + e), grad: [0, h, '#2b2c31', '#1f1e23'] })
  L.push({ d: ret(w * 0.1, h * 0.08, w * 0.9, h * (alto ? 0.42 : 0.47)), grad: [h * 0.08, h * 0.47, '#55303a', '#46262e'], macio: m * 0.035 })
  L.push({ d: ret(w * 0.1, h * (alto ? 0.5 : 0.55), w * 0.9, h * 0.9), grad: [h * 0.55, h * 0.9, '#36434d', '#2b353e'], macio: m * 0.035 })
  L.push({ d: elip(w * 0.67, h * 0.5, m * 0.17, m * 0.17), cor: '#8a7344', alfa: 0.92, macio: m * 0.012 })
  L.push({ d: linha([[w * 0.17, h * 0.8], [w * 0.55, h * 0.3]]), cor: '#b3a991', linha: Math.max(0.8, m * 0.014), alfa: 0.8 })
  return L
}

export const CAMADAS_DA_PINTURA: Readonly<Record<PinturaDeFabrica, (w: number, h: number) => Camada[]>> = {
  paisagem,
  retrato,
  naturezaMorta,
  mar,
  castelo,
  abstrato,
}

/** A direção geral da pincelada de cada pintura (radianos), a da folha (`ANGULO_DA_PINCELADA`). */
export const ANGULO_DA_PINCELADA: Readonly<Record<PinturaDeFabrica, number>> = {
  paisagem: 0.05,
  retrato: -0.7,
  naturezaMorta: 0.35,
  mar: 0.04,
  castelo: -0.25,
  abstrato: 1.35,
}
