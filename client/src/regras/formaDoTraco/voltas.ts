/**
 * OS CONTORNOS DE UM PUNHADO DE CÉLULAS: a borda exata delas em voltas, e as células de volta. Cada célula tem meio quadrado, e tudo aqui é medido em
 * quadrados do mapa. Sem nada de relevo nem de caverna: as duas ferramentas usam. Puro.
 */
import { CELULAS, type MedidaDaMalha } from '../caverna/malha'
import { voltasCruas } from '../caverna/previa'
import { caixaDosPontos, type Caixa, type Ponto } from '../cidade/contas'

export type Volta = readonly Ponto[]

/** Células dentro de uma caixa que começa em `i0,j0` (que pode ficar fora do mapa). 1 = dentro. */
export interface CelulasNaCaixa {
  readonly i0: number
  readonly j0: number
  readonly L: number
  readonly A: number
  readonly dentro: Uint8Array
}

const VAZIA: CelulasNaCaixa = { i0: 0, j0: 0, L: 0, A: 0, dentro: new Uint8Array(0) }

export const quantasCelulas = ({ dentro }: Pick<CelulasNaCaixa, 'dentro'>): number => dentro.reduce((n, v) => n + v, 0)

const areaComSinal = (volta: Volta): number => volta.reduce((soma, [x, y], k) => {
  const [u, v] = volta[(k + 1) % volta.length]
  return soma + x * v - u * y
}, 0) / 2

/** A borda exata das células, só com as quinas, da volta maior para a menor. `encherVoltas` devolve as mesmas células. */
export function voltasExatas({ i0, j0, L, A, dentro }: CelulasNaCaixa): Ponto[][] {
  const [dx, dy] = [i0 / CELULAS, j0 / CELULAS]
  return voltasCruas({ L, A }, (q) => dentro[q] === 1, [0, 0, L / CELULAS, A / CELULAS])
    .map((volta) => volta.flatMap(([x, y], k): Ponto[] => {
      const [a, b] = [volta[(k + volta.length - 1) % volta.length], volta[(k + 1) % volta.length]]
      return (a[0] === x && x === b[0]) || (a[1] === y && y === b[1]) ? [] : [[x / CELULAS + dx, y / CELULAS + dy]]
    }))
    .sort((a, b) => Math.abs(areaComSinal(b)) - Math.abs(areaComSinal(a)))
}

/** A caixa das voltas em quadrados; `null` = não há ponto nenhum. */
export function caixaDasVoltas(voltas: readonly Volta[]): Caixa | null {
  const pontos = voltas.flat()
  return pontos.length === 0 ? null : caixaDosPontos(pontos)
}

/**
 * As células com o meio dentro das voltas; volta dentro de volta é buraco. Por fileira, e não célula por célula: o contorno de uma montanha tem
 * centenas de quinas, e é a cada quadro do arrasto que se pergunta. Sobra uma célula vazia em toda a volta da caixa.
 */
export function encherVoltas(voltas: readonly Volta[]): CelulasNaCaixa {
  const caixa = caixaDasVoltas(voltas)
  if (caixa === null) return VAZIA
  const [i0, j0] = [Math.floor(caixa[0] * CELULAS) - 1, Math.floor(caixa[1] * CELULAS) - 1]
  const [L, A] = [Math.ceil(caixa[2] * CELULAS) + 1 - i0, Math.ceil(caixa[3] * CELULAS) + 1 - j0]
  const cruza: number[][] = Array.from({ length: A }, () => [])
  for (const volta of voltas) {
    volta.forEach(([ax, ay], k) => {
      const [bx, by] = volta[(k + 1) % volta.length]
      if (ay === by) return
      const baixo = Math.max(ay, by)
      for (let j = Math.ceil(Math.min(ay, by) * CELULAS - 0.5) - j0; j < A; j += 1) {
        const y = (j0 + j + 0.5) / CELULAS
        if (y >= baixo) break
        cruza[j].push(ax + ((y - ay) / (by - ay)) * (bx - ax))
      }
    })
  }
  const dentro = new Uint8Array(L * A)
  cruza.forEach((xs, j) => {
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) {
      const [de, ate] = [Math.ceil(xs[t] * CELULAS - 0.5) - i0, Math.ceil(xs[t + 1] * CELULAS - 0.5) - i0]
      if (ate > de) dentro.fill(1, j * L + de, j * L + ate)
    }
  })
  return { i0, j0, L, A, dentro }
}

/** As mesmas células noutra caixa; o que fica fora dela se perde. */
export function naCaixa(c: CelulasNaCaixa, { i0, j0, L, A }: Omit<CelulasNaCaixa, 'dentro'>): CelulasNaCaixa {
  if (c.i0 === i0 && c.j0 === j0 && c.L === L && c.A === A) return c
  const dentro = new Uint8Array(L * A)
  const [de, ate] = [Math.max(0, i0 - c.i0), Math.min(c.L, i0 + L - c.i0)]
  if (ate > de) for (let j = Math.max(0, j0 - c.j0); j < Math.min(c.A, j0 + A - c.j0); j += 1) dentro.set(c.dentro.subarray(j * c.L + de, j * c.L + ate), (j + c.j0 - j0) * L + de + c.i0 - i0)
  return { i0, j0, L, A, dentro }
}

/** A menor caixa em que cabem as duas. */
export function caixaDasDuas(a: Omit<CelulasNaCaixa, 'dentro'>, b: Omit<CelulasNaCaixa, 'dentro'>): Omit<CelulasNaCaixa, 'dentro'> {
  if (a.L * a.A === 0) return b
  if (b.L * b.A === 0) return a
  const [i0, j0] = [Math.min(a.i0, b.i0), Math.min(a.j0, b.j0)]
  return { i0, j0, L: Math.max(a.i0 + a.L, b.i0 + b.L) - i0, A: Math.max(a.j0 + a.A, b.j0 + b.A) - j0 }
}

/** `a` com as células de `b` a mais, ou sem elas. */
export function comEstas(a: CelulasNaCaixa, b: CelulasNaCaixa, tira: boolean): CelulasNaCaixa {
  const caixa = tira ? a : caixaDasDuas(a, b)
  const [de, outra] = [naCaixa(a, caixa), naCaixa(b, caixa)]
  // De laço, aqui e embaixo: a área que cobre o mapa tem milhões de células, e o `map` do vetor levava o triplo.
  const dentro = de.dentro.slice()
  for (let q = 0; q < dentro.length; q += 1) if (outra.dentro[q] === 1) dentro[q] = tira ? 0 : 1
  return { ...de, dentro }
}

/** Só o que está nas duas. */
export function soNasDuas(a: CelulasNaCaixa, b: CelulasNaCaixa): CelulasNaCaixa {
  const outra = naCaixa(b, a)
  const dentro = a.dentro.slice()
  for (let q = 0; q < dentro.length; q += 1) dentro[q] &= outra.dentro[q]
  return { ...a, dentro }
}

export const mapearVoltas = (voltas: readonly Volta[], f: (p: Ponto) => Ponto): Ponto[][] => voltas.map((volta) => volta.map(f))

/** As células na malha do mapa: chama `f(índice)` em cada uma que cai nele. */
export function cadaCelulaNoMapa({ L, A }: MedidaDaMalha, c: CelulasNaCaixa, f: (q: number) => void): void {
  for (let j = Math.max(0, -c.j0); j < Math.min(c.A, A - c.j0); j += 1) {
    for (let i = Math.max(0, -c.i0); i < Math.min(c.L, L - c.i0); i += 1) if (c.dentro[j * c.L + i] === 1) f((j + c.j0) * L + i + c.i0)
  }
}
