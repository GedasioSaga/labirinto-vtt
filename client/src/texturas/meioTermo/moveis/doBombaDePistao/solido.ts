/**
 * UM SÓLIDO CONVEXO DE FACES PLANAS (14/12/2026), pintado nas duas vistas sem traçar face por face: o sólido é o encontro
 * de semiespaços, e cada pixel acha a face que o raio do olhar cruza ao entrar nele (a mais perto de quem olha). A face de
 * lado que fica de quina para o olho some sozinha, em qualquer giro. Serve à base, ao balancim e aos mancais da bomba.
 */
import { poligono, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { LUZ_EM_PE, noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'

/** Uma face: a normal para fora (unitária, na tela) e `c`, tal que dentro do sólido normal · ponto <= c. */
export interface Face {
  readonly n: Ponto3
  readonly c: number
}

export interface Solido {
  readonly faces: readonly Face[]
  /** Os cantos, na tela com a altura: o contorno na tela é o envoltório deles. */
  readonly cantos: readonly Ponto3[]
}

/** Do objeto para a tela: o ponto (com a escala) e o rumo (só o giro). */
export interface ParaATela {
  readonly ponto: (x: number, y: number, z: number) => Ponto3
  readonly rumo: (x: number, y: number, z: number) => Ponto3
}

/** O sólido a partir dos cantos e das faces dadas no objeto (a normal para fora e um ponto da face). */
export function solidoNoObjeto(t: ParaATela, cantos: readonly Ponto3[], faces: readonly (readonly [Ponto3, Ponto3])[]): Solido {
  return {
    cantos: cantos.map(([x, y, z]) => t.ponto(x, y, z)),
    faces: faces.map(([n, p]) => {
      const m = t.rumo(n[0], n[1], n[2])
      const l = Math.hypot(m[0], m[1], m[2])
      const u: Ponto3 = [m[0] / l, m[1] / l, m[2] / l]
      const q = t.ponto(p[0], p[1], p[2])
      return { n: u, c: u[0] * q[0] + u[1] * q[1] + u[2] * q[2] }
    }),
  }
}

/** Uma caixa de lados retos no objeto, de (x0, y0, z0) a (x1, y1, z1). */
export function caixaNoObjeto(t: ParaATela, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Solido {
  const cantos: Ponto3[] = []
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) cantos.push([x, y, z])
  return solidoNoObjeto(t, cantos, [
    [
      [-1, 0, 0],
      [x0, y0, z0],
    ],
    [
      [1, 0, 0],
      [x1, y0, z0],
    ],
    [
      [0, -1, 0],
      [x0, y0, z0],
    ],
    [
      [0, 1, 0],
      [x0, y1, z0],
    ],
    [
      [0, 0, -1],
      [x0, y0, z0],
    ],
    [
      [0, 0, 1],
      [x0, y0, z1],
    ],
  ])
}

/** O envoltório convexo de uma nuvem de pontos (cadeia monótona). */
function envoltorio(pontos: readonly Ponto[]): Ponto[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const giro = (o: Ponto, a: Ponto, b: Ponto): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const baixo: Ponto[] = []
  for (const x of p) {
    while (baixo.length >= 2 && giro(baixo[baixo.length - 2], baixo[baixo.length - 1], x) <= 0) baixo.pop()
    baixo.push(x)
  }
  const cima: Ponto[] = []
  for (const x of [...p].reverse()) {
    while (cima.length >= 2 && giro(cima[cima.length - 2], cima[cima.length - 1], x) <= 0) cima.pop()
    cima.push(x)
  }
  return [...baixo.slice(0, -1), ...cima.slice(0, -1)]
}

export interface PedidoDoSolido {
  readonly tons: TonsDoMetal
  readonly mat: MaterialDaPeca
  readonly semente: number
  /** A largura do chanfro das quinas, em px da tela. */
  readonly quina: number
  readonly ferrugem?: number
  readonly projeta?: { readonly dist: number; readonly forca: number; readonly suave: number }
  /** O que vai por cima da chapa (manchas, rebaixos): recebe o ponto na tela, com a altura, e a normal da face. */
  readonly porCima?: (s: Float32Array, p: Ponto3, n: Ponto3, direta: number) => void
}

/** O sólido pintado de ferro: a luz por face, o chanfro claro nas quinas que pegam luz e a ferrugem que escorre dos lados. */
export function pecaDoSolido(sol: Solido, olhar: Olhar, o: PedidoDoSolido): PecaNaVista {
  const { faces } = sol
  // O raio do olhar sai do pixel (X, Y, 0) e anda para quem olha: de cima sobe; na 3/4 sobe e vem para a frente.
  const vemDaFrente = olhar === 0 ? 0 : 1
  const vira = faces.map((f) => f.n[1] * vemDaFrente + f.n[2])
  const L = LUZ_EM_PE[olhar]
  const luzDa = faces.map((f) => f.n[0] * L[0] + f.n[1] * L[1] + f.n[2] * L[2])
  const ferrugem = o.ferrugem ?? 0.5
  const p: [number, number, number] = [0, 0, 0]
  return {
    forma: poligono(envoltorio(sol.cantos.map((c) => noOlhar(c, olhar)))),
    mat: o.mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: o.semente,
      projeta: o.projeta,
      textura: (_u, _v, X, Y, peca, s) => {
        let i0 = -1
        let t0 = Infinity
        for (let i = 0; i < faces.length; i += 1) {
          if (vira[i] <= 1e-6) continue
          const f = faces[i]
          const t = (f.c - f.n[0] * X - f.n[1] * Y) / vira[i]
          if (t < t0) {
            t0 = t
            i0 = i
          }
        }
        if (i0 < 0) {
          s[5] = 0
          return
        }
        p[0] = X
        p[1] = Y + vemDaFrente * t0
        p[2] = t0
        // A quina mais perto: a face vizinha e quanto falta até ela.
        let i1 = i0
        let ate = Infinity
        for (let i = 0; i < faces.length; i += 1) {
          if (i === i0) continue
          const f = faces[i]
          const d = f.c - (f.n[0] * p[0] + f.n[1] * p[1] + f.n[2] * p[2])
          if (d < ate) {
            ate = d
            i1 = i
          }
        }
        const chanfro = 0.5 * degrau(o.quina, 0, ate)
        const direta = luzDa[i0] * (1 - chanfro) + luzDa[i1] * chanfro
        pintarTom(o.tons, direta, s)
        puxar(s, o.tons.faixa, 0.4 * degrau(o.quina, 0, ate) * degrau(0.25, 0.7, Math.max(luzDa[i0], luzDa[i1])))
        const mancha = ruido(p[0] * 0.09 + peca.su, (p[1] + p[2]) * 0.09 + peca.sv)
        const deLado = Math.abs(faces[i0].n[2]) < 0.5
        const desce = deLado ? degrau(0.12, 0.5, ruido((p[0] + p[1]) * 0.24 + peca.sv, p[2] * 0.026)) : 0
        const velha = Math.max(degrau(0.12, 0.55, mancha) * 0.55, desce * 0.6) * ferrugem
        if (velha > 0.02) enferrujar(s, velha, 0.35, direta)
        o.porCima?.(s, p, faces[i0].n, direta)
        clarear(s, 1 + ruido(X * 0.5, Y * 0.5) * 0.05)
        assentar(s)
      },
    },
  }
}
