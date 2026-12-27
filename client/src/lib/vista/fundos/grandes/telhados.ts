/**
 * OS TELHADOS VISTOS DE CIMA, girados para qualquer lado: duas águas, quatro águas, terraço e cone. A água que olha para a luz (de
 * cima e da esquerda) é sempre a clara, seja qual for o giro; a sombra cai no chão conforme a altura da casa. De perto aparecem as
 * fiadas de telha.
 */
import { alfa, bola, COR, linha, mistura, poligono, sorteio, tons, type Ctx, type Ponto } from '../pincel'
import { PERTO } from './mato'

const { PI, abs, cos, max, sin } = Math
/** De onde vem a luz, em volta da peça. */
const LUZ: Ponto = [-0.55, -0.83]
const FIADA = 0.26

export type JeitoDoTelhado = 'duasAguas' | 'quatroAguas' | 'terraco' | 'cone'

export interface Telhado {
  readonly cx: number
  readonly cy: number
  readonly w: number
  readonly h: number
  readonly giro: number
  readonly cor: string
  readonly semente: number
  readonly jeito: JeitoDoTelhado
  /** A altura da casa, em casas de sombra no chão. */
  readonly alto?: number
  readonly chamine?: boolean
}

/** Quanto a face que olha para `(nx, ny)`, já girada, pega de luz: -1 a 1. */
const claridade = (nx: number, ny: number, giro: number): number => (nx * cos(giro) - ny * sin(giro)) * LUZ[0] + (nx * sin(giro) + ny * cos(giro)) * LUZ[1]

function tomDaFace(cor: string, k: number): string {
  const t = tons(cor)
  return k > 0 ? mistura(cor, t.luz, 0.12 + 0.36 * k) : mistura(cor, t.som, 0.14 - 0.42 * k)
}

/** A sombra que a peça joga no chão: o contorno dela esticado para baixo e para a direita. */
export function sombraDaCasa(x: Ctx, pts: readonly Ponto[], alto: number, forca = 0.17): void {
  for (const k of [0.72, 1]) {
    const [dx, dy] = [alto * 0.55 * k, alto * 0.78 * k]
    const todos = [...pts, ...pts.map(([a, b]): Ponto => [a + dx, b + dy])].sort((p, q) => p[0] - q[0] || p[1] - q[1])
    const lado = (lista: readonly Ponto[]): Ponto[] => {
      const casco: Ponto[] = []
      for (const p of lista) {
        while (casco.length > 1) {
          const [u, v] = [casco[casco.length - 2], casco[casco.length - 1]]
          if ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]) > 0) break
          casco.pop()
        }
        casco.push(p)
      }
      return casco.slice(0, -1)
    }
    poligono(x, [...lado(todos), ...lado([...todos].reverse())])
    x.fillStyle = `rgba(34,26,40,${forca})`
    x.fill()
  }
}

/** As fiadas de telha de uma face: linhas ao longo da cumeeira e telhas de outro tom. Já recortado na face. */
function telhas(x: Ctx, cor: string, a: number, b: number, w: number, h: number, r: () => number): void {
  const t = tons(cor)
  for (let j = 0; j * FIADA < h; j += 1) {
    x.fillStyle = alfa(t.traco, 0.3)
    x.fillRect(a, b + j * FIADA, w, 0.035)
    for (let i = (j % 2) * 0.17; i < w; i += 0.34) {
      const k = r()
      if (k > 0.74) { x.fillStyle = alfa(k > 0.87 ? t.luz : t.traco, 0.18); x.fillRect(a + i, b + j * FIADA, 0.32, FIADA) }
      x.fillStyle = alfa(t.traco, 0.15)
      x.fillRect(a + i, b + j * FIADA, 0.03, FIADA)
    }
  }
}

export function pintarTelhado(x: Ctx, res: number, { cx, cy, w: w0, h: h0, giro: g0, cor, semente, jeito, alto = 1.1, chamine = false }: Telhado): void {
  // Deitado, o comprimento é sempre o maior lado: a cumeeira corre por ele.
  const emPe = h0 > w0
  const [w, h, giro] = emPe ? [h0, w0, g0 + PI / 2] : [w0, h0, g0]
  const [m, n] = [w / 2, h / 2]
  const t = tons(cor)
  const perto = res > PERTO
  const r = sorteio(semente)
  const traco = max(0.07, 0.55 / res)
  const noChao = ([a, b]: Ponto): Ponto => [cx + a * cos(giro) - b * sin(giro), cy + a * sin(giro) + b * cos(giro)]
  const contorno: readonly Ponto[] = jeito === 'cone'
    ? Array.from({ length: 14 }, (_, i): Ponto => [cos((i / 14) * PI * 2) * m, sin((i / 14) * PI * 2) * m])
    : [[-m, -n], [m, -n], [m, n], [-m, n]]
  sombraDaCasa(x, contorno.map(noChao), alto)
  x.save()
  x.translate(cx, cy)
  x.rotate(giro)
  const face = (pts: readonly Ponto[], nx: number, ny: number, comTelha: boolean): void => {
    const tom = tomDaFace(cor, claridade(nx, ny, giro))
    poligono(x, pts)
    x.fillStyle = tom
    x.fill()
    if (!perto || !comTelha) return
    x.save()
    x.clip()
    if (abs(ny) > 0.5) telhas(x, tom, -m, ny < 0 ? -n : 0, w, n, r)
    else { x.rotate(PI / 2); telhas(x, tom, -n, nx < 0 ? 0 : -m, h, m, r) }
    x.restore()
  }
  const risco = (de: Ponto, ate: Ponto, larg: number): void => {
    linha(x, [de, ate], t.traco, larg * 1.8, 'butt')
    linha(x, [de, ate], t.luz, larg, 'butt')
  }
  const cume = max(0.1, 0.7 / res)
  if (jeito === 'duasAguas') {
    face([[-m, -n], [m, -n], [m, 0], [-m, 0]], 0, -1, true)
    face([[-m, 0], [m, 0], [m, n], [-m, n]], 0, 1, true)
    risco([-m, 0], [m, 0], cume)
  } else if (jeito === 'quatroAguas') {
    const e = Math.min(m * 0.98, n)
    face([[-m, -n], [m, -n], [m - e, 0], [-m + e, 0]], 0, -1, true)
    face([[-m, n], [m, n], [m - e, 0], [-m + e, 0]], 0, 1, true)
    face([[-m, -n], [-m + e, 0], [-m, n]], -1, 0, true)
    face([[m, -n], [m - e, 0], [m, n]], 1, 0, true)
    for (const [a, b, c, d] of [[-m, -n, -m + e, 0], [-m, n, -m + e, 0], [m, -n, m - e, 0], [m, n, m - e, 0]] as const) linha(x, [[a, b], [c, d]], alfa(t.traco, 0.5), cume * 0.8, 'butt')
    if (m - e > 0.1) risco([-m + e, 0], [m - e, 0], cume)
  } else if (jeito === 'cone') {
    for (let i = 0; i < 14; i += 1) {
      const [a, b] = [(i / 14) * PI * 2, ((i + 1) / 14) * PI * 2]
      face([[0, 0], [cos(a) * m, sin(a) * m], [cos(b) * m, sin(b) * m]], cos((a + b) / 2), sin((a + b) / 2), false)
    }
    bola(x, 0, 0, m * 0.12)
    x.fillStyle = t.luz
    x.fill()
  } else {
    poligono(x, contorno)
    x.fillStyle = tomDaFace(cor, 0.2)
    x.fill()
    const dentro = Math.min(0.32, n * 0.3)
    poligono(x, [[-m + dentro, -n + dentro], [m - dentro, -n + dentro], [m - dentro, n - dentro], [-m + dentro, n - dentro]])
    x.fillStyle = mistura(cor, t.som, 0.35)
    x.fill()
  }
  poligono(x, contorno)
  x.strokeStyle = t.traco
  x.lineWidth = traco
  x.lineJoin = 'round'
  x.stroke()
  x.restore()
  if (!chamine) return
  const [px, py] = noChao([(r() - 0.5) * w * 0.55, (r() > 0.5 ? 1 : -1) * n * 0.45])
  const q = 0.23
  sombraDaCasa(x, [[px - q, py - q], [px + q, py - q], [px + q, py + q], [px - q, py + q]], 0.45, 0.14)
  x.fillStyle = tons(COR.pedra).traco
  x.fillRect(px - q - 0.04, py - q - 0.04, q * 2 + 0.08, q * 2 + 0.08)
  x.fillStyle = COR.pedra
  x.fillRect(px - q, py - q, q * 2, q * 2)
  x.fillStyle = '#4a4340'
  x.fillRect(px - q * 0.45, py - q * 0.45, q * 0.9, q * 0.9)
}
