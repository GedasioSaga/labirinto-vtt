import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../../lib/mobilia'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel, type DesenhoDoMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO da tenda (Fase 3 da arrumação, 11/12/2026): a digital dos pixels de cima e na 3/4, nos quatro
 * giros, com a pegada de sempre e esticada (o mastro do meio), gravada antes de partir `tenda.ts`.
 */

interface Caso {
  readonly vista?: 'tres-quartos'
  readonly giro: number
  readonly esticar: number
}

const CASOS: readonly Caso[] = [
  { giro: 0, esticar: 1 },
  { giro: 0, esticar: 2.5 },
  { giro: 90, esticar: 1 },
  { vista: 'tres-quartos', giro: 0, esticar: 1 },
  { vista: 'tres-quartos', giro: 90, esticar: 1 },
  { vista: 'tres-quartos', giro: 180, esticar: 1 },
  { vista: 'tres-quartos', giro: 270, esticar: 2.5 },
]

function desenho(caso: Caso): DesenhoDoMovel {
  const chave = chaveDoMovel(criarMovel('tenda', { x: 0, y: 0 }, GRADE_DE_REFERENCIA, 'tenda-1'), 1, 1, caso.vista)
  if (chave === null) throw new Error('tenda: sem desenho com textura')
  return { ...chave.desenho, giro: caso.giro, casasH: chave.desenho.casasH * caso.esticar }
}

describe('caracterização da tenda', () => {
  it('os pixels de cima e na 3/4, nos giros e esticada, ficam iguais', () => {
    const linhas = CASOS.map((caso) => {
      const { limites, pixels } = pintarMovel(desenho(caso), escalaDoNivel(1))
      return `${caso.vista ?? 'cima'} ${caso.giro} x${caso.esticar}: ${limites.W}x${limites.H} em ${limites.x0},${limites.y0} = ${digitalDosPixels(pixels)}`
    })
    expect(linhas).toMatchInlineSnapshot(`
      [
        "cima 0 x1: 120x207 em -58,-72 = 4282366686",
        "cima 0 x2.5: 171x489 em -58,-177 = 3793870147",
        "cima 90 x1: 148x168 em -72,-58 = 2418511364",
        "tres-quartos 0 x1: 120x215 em -58,-121 = 2591555071",
        "tres-quartos 90 x1: 148x161 em -72,-71 = 4204186355",
        "tres-quartos 180 x1: 120x215 em -58,-121 = 3736725833",
        "tres-quartos 270 x2.5: 361x275 em -177,-71 = 2627596188",
      ]
    `)
  }, 120_000)
})
