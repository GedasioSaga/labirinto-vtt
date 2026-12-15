import { type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { ateAElipse, fundir, LUZ_X, LUZ_Y, ondular, segurarForca, sorteio, type Grade, type Ponto } from './_beiraMole'
import { macio, naRampa, pintarForca, pintarLuz } from './_nuvemEmTons'

/**
 * Nuvem de gás roxo: um rolo de gás rente ao piso, visto de cima. Não tem
 * contorno: são 5 a 7 lóbulos macios, um encostado no outro, e o volume sai só da
 * luz. Cada lóbulo é rosado e claro do lado de onde ela vem e tem uma sombra mole
 * do lado de lá; os de cima à esquerda pegam mais. É essa luz que separa a nuvem
 * do piso quando o piso também é roxo.
 *
 * NUNCA TAPA NADA: o miolo inteiro tem a força de 0,42 e só a beira cai, até 0,18
 * e daí a nada. O teto é garantido no fim, na imagem toda. O piso aparece por
 * baixo, e a ficha passa por cima (o carimbo vai na camada do chão).
 *
 * O giro é o rumo do rolo; a luz não gira. Fica rente ao chão: sem sombra.
 */

const SOMBRA: Rgb = [47, 39, 64]
const FUNDO: Rgb = [77, 65, 110]
const TOPO: Rgb = [122, 106, 140]
const LUZ: Rgb = [168, 138, 160]
const CRISTA: Rgb = [192, 163, 188]

/** Da sombra de um lóbulo à crista dele. */
const RAMPA: readonly (readonly [onde: number, cor: Rgb])[] = [
  [0, SOMBRA],
  [0.18, SOMBRA],
  [0.4, FUNDO],
  [0.6, TOPO],
  [0.82, LUZ],
  [1, CRISTA],
]
const TONS = 14

/** A parte mais fechada do gás nunca passa disto. */
const TETO_DA_FORCA = 0.42
/** A força na beira, em parte do teto (0,18 de 0,42). */
const NA_BEIRA = 0.43
/** O quanto a beira leva para nascer e o quanto ela leva para fechar, do lado de dentro. */
const BEIRA_MOLE = 0.04
const FECHA_EM = 0.085
const QUANTOS_DEGRAUS = 7
const DEGRAUS = Array.from({ length: QUANTOS_DEGRAUS }, (_, k): readonly [number, number] => [(k + 0.5) / QUANTOS_DEGRAUS, (k + 1) / QUANTOS_DEGRAUS])

const ACHATA = 0.82
const MEIO_Y = -0.24
/** A grade em que a nuvem é lida. */
const X0 = -0.74
const Y0 = -0.8
const PASSO = 0.028
const COLUNAS = 54
const LINHAS = 40

interface Lobulo {
  readonly x: number
  readonly y: number
  readonly r: number
}

/** O rolo: os lóbulos em fila no rumo do giro, em ziguezague, os do meio maiores. Os de baixo ficam na frente. */
function montarRolo(giro: number, s: number): Lobulo[] {
  const quantos = 5 + Math.floor(sorteio(s, 1) * 2.99)
  const c = Math.cos(giro)
  const sn = Math.sin(giro)
  const torto = sorteio(s, 2) < 0.5 ? -1 : 1
  return Array.from({ length: quantos }, (_, k) => {
    const t = (k / (quantos - 1)) * 2 - 1
    const ao = t * (0.37 - Math.abs(sn) * 0.1) + (sorteio(s, 3 + k) - 0.5) * 0.07
    const lado = (k % 2 === 0 ? 1 : -1) * torto * (0.08 + sorteio(s, 12 + k) * 0.08)
    return { x: c * ao - sn * lado, y: MEIO_Y + (sn * ao + c * lado) * ACHATA, r: 0.18 + (1 - t * t) * 0.045 + sorteio(s, 22 + k) * 0.05 }
  }).sort((a, b) => a.y - b.y)
}

/** Para onde o vento leva cada ponto: uma torção larga e outra curta. */
function soprar(x: number, y: number, s: number): Ponto {
  return {
    x: x + ondular(x * 2.6, y * 3.2, s + 3) * 0.05 + ondular(x * 8, y * 10, s + 8) * 0.024,
    y: y + ondular(x * 2.6 + 7, y * 3.2, s + 4) * 0.04 + ondular(x * 8 + 5, y * 10, s + 9) * 0.02,
  }
}

/** A força em (x, y), de 0 a 1: quanto falta para a beira, desfiada em três tamanhos, decide. */
function forcaDoGas(rolo: readonly Lobulo[], p: Ponto, s: number): number {
  let fora = Infinity
  for (const b of rolo) fora = fundir(fora, ateAElipse(p.x, p.y, b.x, b.y, b.r, b.r * ACHATA), 0.1)
  fora += ondular(p.x * 5.5, p.y * 7, s + 5) * 0.035 + ondular(p.x * 12, p.y * 15, s + 6) * 0.024 + ondular(p.x * 22, p.y * 27, s + 7) * 0.012
  return macio(BEIRA_MOLE / 2, -BEIRA_MOLE / 2, fora) * (NA_BEIRA + (1 - NA_BEIRA) * macio(0, -FECHA_EM, fora))
}

/** A luz em cada ponto: os lóbulos, de trás para a frente, cada um uma cúpula rasa que clareia de um lado e escurece do outro. */
function lerLuz(rolo: readonly Lobulo[], pontos: readonly Ponto[], s: number): Float32Array {
  const alturas = rolo.map((b) => {
    const r = b.r * 1.2
    return Float32Array.from(pontos, (p) => {
      const dx = p.x - b.x
      const dy = (p.y - b.y) / ACHATA
      return r - (dx * dx + dy * dy) / r
    })
  })
  const luz = new Float32Array(COLUNAS * LINHAS).fill(-1)
  for (let j = 1; j + 1 < LINHAS; j += 1) {
    for (let i = 1; i + 1 < COLUNAS; i += 1) {
      const k = j * COLUNAS + i
      const x = X0 + i * PASSO
      const y = Y0 + j * PASSO
      let claro = 0.3
      for (const a of alturas) {
        const sobe = ((a[k + 1] - a[k - 1]) * LUZ_X + (a[k + COLUNAS] - a[k - COLUNAS]) * LUZ_Y) / (2 * PASSO)
        const cobre = macio(-0.03, sobe > 0 ? 0.05 : 0.1, a[k])
        claro += (macio(-1.7, 1.5, sobe) - claro) * cobre
      }
      const doLadoDaLuz = -(x * LUZ_X + (y - MEIO_Y) * LUZ_Y) / 0.36
      luz[k] = -0.06 + claro * 0.92 + doLadoDaLuz * 0.18 + ondular(x * 9 + 3, y * 12, s + 10) * 0.05 + ondular(x * 27, y * 33, s + 13) * 0.025
    }
  }
  return luz
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const rolo = montarRolo(giro, semente)
  const pontos = Array.from({ length: COLUNAS * LINHAS }, (_, k) => soprar(X0 + (k % COLUNAS) * PASSO, Y0 + Math.floor(k / COLUNAS) * PASSO, semente))
  const naGrade = (valores: Float32Array): Grade => ({ x0: X0, y0: Y0, passo: PASSO, colunas: COLUNAS, linhas: LINHAS, valores })
  pintarForca(g, naGrade(Float32Array.from(pontos, (p) => forcaDoGas(rolo, p, semente))), SOMBRA, DEGRAUS)
  pintarLuz(g, naGrade(lerLuz(rolo, pontos, semente)), TONS, (t) => naRampa(RAMPA, t))
  segurarForca(g, TETO_DA_FORCA)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'nuvem-de-gas-roxo',
  nome: 'Nuvem de gás roxo',
  tamanho: 40,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [SOMBRA, FUNDO, TOPO, LUZ, CRISTA]
