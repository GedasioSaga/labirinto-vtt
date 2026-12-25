/** Quem está em volta do canhão que atravessa a muralha (25/12/2026): do lado da culatra pega, do lado da boca não. */
import { describe, expect, it } from 'vitest'
import type { Prop, Wall } from '../types/map'
import { canhaoPadraoDaPeca, frenteDaPeca } from './canhao'
import { podePegar } from './pegaDoCanhao'

const G = 50
const MEIO = 20
const BOCAS = [
  ['canhaoDeMuralha', 3, 1.5], ['canhaoLongo', 8, 1], ['canhaoDeCasamata', 5, 2], ['canhao', 2, 1], ['torreaoComCanhao', 5, 5], ['torretaEmDomo', 3, 3], ['cupulaBlindada', 6, 6],
  ['canhaoColossal', 12, 4], ['canhaoColossalDeFrente', 12, 12], ['morteiroDeCerco', 2, 2], ['canhaoOrgao', 2, 1.5], ['canhaoAntiaereo', 2, 2], ['canhaoDeJato', 3, 1.5],
] as const satisfies ReadonlyArray<readonly [Prop['mobilia'], number, number]>

const canhao = (mobilia: Prop['mobilia'], w: number, h: number, rotation: number): Prop => ({
  id: 'p', src: '', x: MEIO * G, y: MEIO * G, width: w * G, height: h * G, rotation, linkedMapPath: null, mobilia, canhao: canhaoPadraoDaPeca(mobilia),
})
/** A parede comprida que passa por `em` (casas) e tem `rumo` como o lado de fora. */
const muralha = (em: { x: number; y: number }, rumo: number): Wall => ({
  id: 'w', x1: (em.x - Math.sin(rumo) * 40) * G, y1: (em.y + Math.cos(rumo) * 40) * G, x2: (em.x + Math.sin(rumo) * 40) * G, y2: (em.y - Math.cos(rumo) * 40) * G, blocksLight: true, blocksMove: true, door: null,
})
/** As fichas em volta da peça, a `longe` casas da beira dela, de meia em meia casa, nas casas do mapa. */
function emVolta(w: number, h: number, giro: number, longe: number): Array<{ x: number; y: number }> {
  const quina = longe * Math.SQRT1_2
  const pontos = [-1, 1].flatMap((sx) => [-1, 1].map((sy) => [sx * (w / 2 + quina), sy * (h / 2 + quina)]))
  for (let x = -w / 2; x <= w / 2; x += 0.5) pontos.push([x, h / 2 + longe], [x, -h / 2 - longe])
  for (let y = -h / 2; y <= h / 2; y += 0.5) pontos.push([w / 2 + longe, y], [-w / 2 - longe, y])
  const a = (giro * Math.PI) / 180
  return pontos.map(([x, y]) => ({ x: MEIO + x * Math.cos(a) - y * Math.sin(a), y: MEIO + x * Math.sin(a) + y * Math.cos(a) }))
}

describe('de onde se pega o canhão', () => {
  it('nas 13 bocas, em 0, 45 e 90 graus, com a peça mais para dentro, ao meio ou mais para fora: toda a volta de dentro pega, nenhuma de fora', () => {
    const erros: string[] = []
    let dentro = 0
    let fora = 0
    for (const [mobilia, w, h] of BOCAS) {
      for (const giro of [0, 45, 90]) {
        const p = canhao(mobilia, w, h, giro)
        const frente = frenteDaPeca(p)
        // A muralha de través do cano e, no canhão torto, a que segue a grade do mapa.
        for (const rumo of new Set([frente, Math.round(frente / (Math.PI / 2) - 0.1) * (Math.PI / 2)])) {
          for (const corte of [-0.25, 0, 0.25]) {
            const em = { x: MEIO + Math.cos(frente) * corte * w, y: MEIO + Math.sin(frente) * corte * w }
            const map = { grid: G, walls: [muralha(em, rumo)] }
            for (const longe of [0.5, 1]) {
              for (const f of emVolta(w, h, giro, longe)) {
                const passou = (f.x - em.x) * Math.cos(rumo) + (f.y - em.y) * Math.sin(rumo)
                if (Math.abs(passou) < 0.2) continue
                const pega = podePegar(p, { x: f.x * G, y: f.y * G }, map) === null
                if (passou < 0) dentro += 1
                else fora += 1
                if (pega !== passou < 0) erros.push(`${mobilia} ${giro} graus, corte ${corte}, muralha a ${Math.round((rumo * 180) / Math.PI)}: ${pega ? 'pegou de fora' : 'negou de dentro'} em ${(f.x - MEIO).toFixed(2)} ${(f.y - MEIO).toFixed(2)}`)
              }
            }
          }
        }
      }
    }
    expect(erros).toEqual([])
    expect([dentro > 1000, fora > 1000]).toEqual([true, true])
  })

  it('com a culatra na linha da parede vale o lado do meio da peça; ao comprido em cima da muralha, pega dos dois lados', () => {
    const p = canhao('canhaoDeCasamata', 5, 2, 0)
    const pega = (x: number, y: number, w: Wall) => podePegar(p, { x: (MEIO + x) * G, y: (MEIO + y) * G }, { grid: G, walls: [w] }) === null
    const naCulatra = muralha({ x: MEIO - 2.5, y: MEIO }, 0)
    expect([pega(-2, 1.5, naCulatra), pega(3, 0, naCulatra), pega(-3, 0, naCulatra), pega(-3, 0.8, naCulatra)]).toEqual([true, true, false, false])
    const aoComprido = muralha({ x: MEIO, y: MEIO }, Math.PI / 2)
    expect([pega(-1, 1.5, aoComprido), pega(-1, -1.5, aoComprido)]).toEqual([true, true])
  })
})
