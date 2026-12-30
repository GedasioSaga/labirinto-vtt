/** A FACE DA PEDRA NA NÉVOA: afina até nada onde a beira conhecida acaba, sem nunca passar da face inteira. */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import { desfazerPontas, faixasDasParedes, type FaixaDaRocha } from './facesDaRocha'

const GRADE = 40
const FUNDO = 1.4 * GRADE

/** Uma beira reta deitada, de `x0` a `x1`, em trechos de meio quadrado, com a rocha para baixo. */
function beira(x0: number, x1: number, y = 400): FaixaDaRocha[] {
  const trechos: FaixaDaRocha[] = []
  for (let x = x0; x < x1; x += GRADE / 2) {
    const [a, b] = [{ x, y }, { x: x + GRADE / 2, y }]
    trechos.push({ deCa: [], beira: [a, b], grade: GRADE, face: [{ ...a, y: y - 2 }, { ...b, y: y - 2 }, { ...b, y: y + FUNDO }, { ...a, y: y + FUNDO }] })
  }
  return trechos
}

/** Uma pedra fechada: a volta de `cantos`, com a rocha dentro. */
const emVolta = (cantos: readonly RegionPoint[]): readonly FaixaDaRocha[] =>
  faixasDasParedes(cantos.map((a, i) => ({ x1: a.x, y1: a.y, x2: cantos[(i + 1) % cantos.length].x, y2: cantos[(i + 1) % cantos.length].y })), GRADE)

/** Até onde a face desce em `x`, abaixo da beira. */
function fundoEm(faixas: readonly FaixaDaRocha[], x: number): number {
  const pontos = faixas.flatMap(({ face }) => face.filter((p: RegionPoint) => Math.abs(p.x - x) < 1e-6).map((p) => p.y - 400))
  return Math.max(0, ...pontos)
}

describe('desfazerPontas', () => {
  it('a face é nada na ponta solta, inteira a um quadrado e meio dela, e nunca passa da inteira', () => {
    const feitas = desfazerPontas(beira(400, 800), 2000, 2000)
    expect(fundoEm(feitas, 400)).toBe(0)
    expect(fundoEm(feitas, 800)).toBe(0)
    expect(fundoEm(feitas, 410)).toBe(0)
    const subida = [420, 430, 440, 450].map((x) => fundoEm(feitas, x))
    for (const [i, fundo] of subida.entries()) expect(fundo).toBeGreaterThan(i === 0 ? 0 : subida[i - 1])
    expect(fundoEm(feitas, 460)).toBeCloseTo(FUNDO)
    expect(fundoEm(feitas, 600)).toBeCloseTo(FUNDO)
    for (const { face } of feitas) for (const p of face) expect(p.y - 400).toBeLessThanOrEqual(FUNDO)
  })

  it('a volta fechada e a beira que acaba na borda do mapa ficam com a face inteira, e na quina os dois trechos se tocam', () => {
    const quadrado = [{ x: 400, y: 400 }, { x: 600, y: 400 }, { x: 600, y: 600 }, { x: 400, y: 600 }]
    const volta = emVolta(quadrado)
    expect(desfazerPontas(volta, 2000, 2000)).toBe(volta)
    for (const [i, { face }] of volta.entries()) {
      const [abertoDoVizinho, , , fundoDoVizinho] = volta[(i + 1) % 4].face
      expect([face[1], face[2]]).toEqual([abertoDoVizinho, fundoDoVizinho])
    }
    // Na pedra mais estreita que a face, os lados se encontram no meio dela, sem se cruzar.
    const estreita = emVolta([{ x: 400, y: 400 }, { x: 440, y: 400 }, { x: 440, y: 440 }, { x: 400, y: 440 }])
    for (const { face } of estreita) for (const p of face.slice(2)) expect(Math.hypot(p.x - 420, p.y - 420)).toBeLessThan(1e-6)
    const deBordaABorda = beira(0, 800)
    expect(desfazerPontas(deBordaABorda, 800, 2000)).toBe(deBordaABorda)
  })
})
