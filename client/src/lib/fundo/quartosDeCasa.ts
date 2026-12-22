/**
 * OS QUARTOS DE CASA DE UM MAPA (22/12/2026, item 27b): cada casa em 4 x 4, a mesma medida da memória explorada. Aqui um
 * contorno vira os quartos que ele toca ou cobre, linha por linha (perguntar ponto a ponto custaria um mapa grande inteiro).
 * Pura.
 */
import type { RegionPoint } from '../../types/map'
import { cruzamentosNaLinha } from '../faixasDoPoligono'

/** Quartos por lado de casa. */
export const QUARTOS_POR_CASA = 4

export interface GradeDeQuartos {
  /** Em quartos. */
  readonly colunas: number
  readonly linhas: number
  /** O lado de um quarto, em px do mapa. */
  readonly lado: number
}

/** As alturas olhadas em cada linha de quartos: as duas beiras (por dentro) e o meio. */
const ALTURAS = [0.02, 0.5, 0.98]
/** Encostar na beira não é tocar, em fração do quarto. */
const FOLGA_DA_BEIRA = 0.02
/** De quanto em quanto o contorno é percorrido, em fração do quarto: pega a ponta fina que passa entre as alturas. */
const PASSO_NO_CONTORNO = 0.25

export function gradeDeQuartos(map: { readonly width: number; readonly height: number; readonly grid: number }): GradeDeQuartos {
  return { colunas: map.width * QUARTOS_POR_CASA, linhas: map.height * QUARTOS_POR_CASA, lado: map.grid / QUARTOS_POR_CASA }
}

const preso = (n: number, teto: number): number => Math.min(teto, Math.max(0, n))

/** Cada trecho de cada altura que cai dentro do contorno, em quartos: `[de, ate]` com fração. */
function paraCadaTrecho(anel: readonly RegionPoint[], grade: GradeDeQuartos, ver: (linha: number, de: number, ate: number) => void): void {
  let topo = Infinity
  let pe = -Infinity
  for (const { y } of anel) {
    topo = Math.min(topo, y)
    pe = Math.max(pe, y)
  }
  const primeira = preso(Math.floor(topo / grade.lado), grade.linhas)
  const depoisDaUltima = preso(Math.ceil(pe / grade.lado), grade.linhas)
  const xs: number[] = []
  for (let linha = primeira; linha < depoisDaUltima; linha += 1) {
    for (const altura of ALTURAS) {
      xs.length = 0
      cruzamentosNaLinha(anel, (linha + altura) * grade.lado, xs)
      xs.sort((a, b) => a - b)
      for (let i = 1; i < xs.length; i += 2) ver(linha, xs[i - 1] / grade.lado, xs[i] / grade.lado)
    }
  }
}

/** Marca os quartos que o contorno toca, nem que seja num pedaço. */
export function marcarTocados(mascara: Uint8Array, grade: GradeDeQuartos, anel: readonly RegionPoint[]): void {
  paraCadaTrecho(anel, grade, (linha, de, ate) => {
    const primeiro = preso(Math.floor(de + FOLGA_DA_BEIRA), grade.colunas)
    const depois = preso(Math.ceil(ate - FOLGA_DA_BEIRA), grade.colunas)
    if (depois > primeiro) mascara.fill(1, linha * grade.colunas + primeiro, linha * grade.colunas + depois)
  })
}

/**
 * O mesmo para o que é segredo: percorre também a linha do contorno, para a ponta mais fina que um quarto não escapar entre
 * uma altura e outra.
 */
export function marcarTocadosSemEscapar(mascara: Uint8Array, grade: GradeDeQuartos, anel: readonly RegionPoint[]): void {
  marcarTocados(mascara, grade, anel)
  const naBeira = (v: number): boolean => Math.abs(v - Math.round(v)) <= FOLGA_DA_BEIRA
  anel.forEach((ponta, i) => {
    const volta = anel[i === 0 ? anel.length - 1 : i - 1]
    const [ax, ay, bx, by] = [volta.x, volta.y, ponta.x, ponta.y].map((v) => v / grade.lado)
    const passos = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / PASSO_NO_CONTORNO))
    for (let p = 0; p <= passos; p += 1) {
      const x = ax + ((bx - ax) * p) / passos
      const y = ay + ((by - ay) * p) / passos
      if (naBeira(x) || naBeira(y) || x < 0 || y < 0 || x >= grade.colunas || y >= grade.linhas) continue
      mascara[Math.floor(y) * grade.colunas + Math.floor(x)] = 1
    }
  })
}

/** Marca os quartos que o contorno cobre por inteiro. */
export function marcarCobertos(mascara: Uint8Array, grade: GradeDeQuartos, anel: readonly RegionPoint[]): void {
  const alturasCobertas = new Uint8Array(mascara.length)
  paraCadaTrecho(anel, grade, (linha, de, ate) => {
    const depois = preso(Math.floor(ate + FOLGA_DA_BEIRA), grade.colunas)
    for (let coluna = preso(Math.ceil(de - FOLGA_DA_BEIRA), grade.colunas); coluna < depois; coluna += 1) {
      const quarto = linha * grade.colunas + coluna
      alturasCobertas[quarto] += 1
      if (alturasCobertas[quarto] >= ALTURAS.length) mascara[quarto] = 1
    }
  })
}
