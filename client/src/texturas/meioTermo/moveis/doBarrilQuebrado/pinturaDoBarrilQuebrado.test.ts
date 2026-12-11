import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../../lib/mobilia'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel, type DesenhoDoMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO do barril quebrado (Fase 3 da arrumação, 11/12/2026): a digital dos pixels de cima e na 3/4, nos
 * quatro giros e em dois tamanhos, gravada antes de partir `barrilQuebrado.ts`.
 */

interface Caso {
  readonly vista?: 'tres-quartos'
  readonly giro: number
  readonly tamanho: number
}

const CASOS: readonly Caso[] = [
  { giro: 0, tamanho: 1 },
  { giro: 90, tamanho: 1 },
  { giro: 0, tamanho: 1.6 },
  { vista: 'tres-quartos', giro: 0, tamanho: 1 },
  { vista: 'tres-quartos', giro: 90, tamanho: 1 },
  { vista: 'tres-quartos', giro: 180, tamanho: 1 },
  { vista: 'tres-quartos', giro: 270, tamanho: 1.6 },
]

function desenho(caso: Caso): DesenhoDoMovel {
  const chave = chaveDoMovel(criarMovel('barrilQuebrado', { x: 0, y: 0 }, GRADE_DE_REFERENCIA, 'barril-1'), 1, 1, caso.vista)
  if (chave === null) throw new Error('barrilQuebrado: sem desenho com textura')
  const d = chave.desenho
  return { ...d, giro: caso.giro, casasW: d.casasW * caso.tamanho, casasH: d.casasH * caso.tamanho }
}

describe('caracterização do barril quebrado', () => {
  it('os pixels de cima e na 3/4, nos giros e nos tamanhos, ficam iguais', () => {
    const linhas = CASOS.map((caso) => {
      const { limites, pixels } = pintarMovel(desenho(caso), escalaDoNivel(1))
      return `${caso.vista ?? 'cima'} ${caso.giro} x${caso.tamanho}: ${limites.W}x${limites.H} em ${limites.x0},${limites.y0} = ${digitalDosPixels(pixels)}`
    })
    expect(linhas).toMatchInlineSnapshot(`
      [
        "cima 0 x1: 61x69 em -35,-44 = 2627536599",
        "cima 90 x1: 59x69 em -34,-44 = 3955466866",
        "cima 0 x1.6: 92x108 em -53,-69 = 2531245440",
        "tres-quartos 0 x1: 61x80 em -35,-56 = 2669927347",
        "tres-quartos 90 x1: 59x80 em -34,-56 = 2300771879",
        "tres-quartos 180 x1: 61x74 em -33,-50 = 584135923",
        "tres-quartos 270 x1.6: 89x112 em -48,-72 = 1076118412",
      ]
    `)
  }, 120_000)
})
