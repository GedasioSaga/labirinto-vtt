import { describe, expect, it } from 'vitest'
import { criarMovel } from '../../../../lib/mobilia'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel, type DesenhoDoMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO da armadura despedaçada (Fase 3 da arrumação, 11/12/2026): a digital dos pixels de cima e na 3/4,
 * nos quatro giros e em dois tamanhos, gravada antes de partir `armaduraDespedacada.ts`.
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
  const chave = chaveDoMovel(criarMovel('armaduraDespedacada', { x: 0, y: 0 }, GRADE_DE_REFERENCIA, 'armadura-1'), 1, 1, caso.vista)
  if (chave === null) throw new Error('armaduraDespedacada: sem desenho com textura')
  const d = chave.desenho
  return { ...d, giro: caso.giro, casasW: d.casasW * caso.tamanho, casasH: d.casasH * caso.tamanho }
}

describe('caracterização da armadura despedaçada', () => {
  it('os pixels de cima e na 3/4, nos giros e nos tamanhos, ficam iguais', () => {
    const linhas = CASOS.map((caso) => {
      const { limites, pixels } = pintarMovel(desenho(caso), escalaDoNivel(1))
      return `${caso.vista ?? 'cima'} ${caso.giro} x${caso.tamanho}: ${limites.W}x${limites.H} em ${limites.x0},${limites.y0} = ${digitalDosPixels(pixels)}`
    })
    expect(linhas).toMatchInlineSnapshot(`
      [
        "cima 0 x1: 89x57 em -50,-30 = 485586247",
        "cima 90 x1: 58x88 em -33,-50 = 4209056349",
        "cima 0 x1.6: 137x89 em -77,-48 = 2082158018",
        "tres-quartos 0 x1: 89x58 em -50,-32 = 2837923079",
        "tres-quartos 90 x1: 58x88 em -33,-50 = 3303075644",
        "tres-quartos 180 x1: 87x57 em -48,-33 = 3841628314",
        "tres-quartos 270 x1.6: 89x135 em -48,-74 = 3277638405",
      ]
    `)
  }, 120_000)
})
