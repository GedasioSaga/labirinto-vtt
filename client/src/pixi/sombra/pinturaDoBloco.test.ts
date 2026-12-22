import { expect, it } from 'vitest'
import { BEIRADA, ladoEmPx, pintarPedaco, pinturaVazia, type PeNoChao } from './pinturaDoBloco'

/**
 * A FAIXA NO PÉ (22/12/2026, item 1), pelos números que vão à tela: uma parede de 12 casas em pé na coluna 4, pintada no
 * bloco da casa 0 e no vizinho de baixo.
 */
const GRID = 64
const PX = 24
const LADO = 8
/** A parede ocupa de 3,9 a 4,1 casas. */
const FACE = 4.1

const parede: PeNoChao = {
  contornos: [[{ x: 3.9 * GRID, y: 2 * GRID }, { x: FACE * GRID, y: 2 * GRID }, { x: FACE * GRID, y: 14 * GRID }, { x: 3.9 * GRID, y: 14 * GRID }]],
  parte: 1,
  caixa: { x0: 3.9 * GRID, y0: 2 * GRID, x1: FACE * GRID, y1: 14 * GRID },
}

const n = ladoEmPx(LADO, PX)

function bloco(largura: number, linha = 0): Uint8Array {
  const alvo = new Uint8Array(n * n * 4)
  pintarPedaco({ coluna: 0, linha, lado: LADO, pxPorCasa: PX, grid: GRID, larguraDoMapa: 20, alturaDoMapa: 20, largura, pes: [parede] }, { x: 0, y: 0, w: n, h: n }, alvo)
  return alvo
}

/** O escuro (0 a 255) no px da imagem. */
const escuro = (pixels: Uint8Array, x: number, y: number): number => pixels[(y * n + x) * 4 + 3]

it('a faixa tem a largura pedida, some macia, tem a beira torta e emenda no bloco vizinho; largura 0 não pinta nada', () => {
  expect(pinturaVazia(bloco(0))).toBe(true)

  const pixels = bloco(1.2)
  expect([...bloco(1.2)]).toEqual([...pixels])

  // Longe das pontas da parede, linha a linha: até onde a faixa chega, em casas da face.
  const face = FACE * PX + BEIRADA
  const alcances: number[] = []
  for (let y = 4 * PX; y < 7 * PX; y += 1) {
    let ate = 0
    let maiorDegrau = 0
    for (let x = Math.ceil(face); x < n; x += 1) {
      if (escuro(pixels, x, y) >= 3) ate = (x + 0.5 - face) / PX
      maiorDegrau = Math.max(maiorDegrau, escuro(pixels, x - 1, y) - escuro(pixels, x, y))
    }
    alcances.push(ate)
    expect(maiorDegrau, `a linha ${y} tem um degrau duro`).toBeLessThan(40)
  }
  const maisLonge = Math.max(...alcances)
  expect(maisLonge).toBeGreaterThan(0.8)
  expect(maisLonge).toBeLessThanOrEqual(1.25)
  // Torta: a beira passa por pelo menos 8 distâncias e vai e vem mais de um quarto de casa.
  expect(new Set(alcances.map((a) => a.toFixed(2))).size).toBeGreaterThanOrEqual(8)
  expect(maisLonge - Math.min(...alcances)).toBeGreaterThan(0.25)

  // A última linha deste bloco e a primeira do de baixo são vizinhas no mapa: a beirada de um é o miolo do outro.
  const deBaixo = bloco(1.2, LADO)
  for (let x = 0; x < n; x += 1) expect(Math.abs(escuro(pixels, x, n - 1) - escuro(deBaixo, x, 2 * BEIRADA - 1)), `costura no px ${x}`).toBeLessThanOrEqual(1)
})
