import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from '../../../../types/map'
import { criarMovel } from '../../../../lib/mobilia'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel, preparoDaCena, type DesenhoDoMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO da montanha (Fase 3 da arrumação, 11/12/2026): a digital dos pixels dos três tamanhos, de cima e na
 * 3/4, com e sem o quarto de volta, com e sem neve, gravada antes de partir `montanha.ts`. Mover o relevo, a erosão,
 * a projeção ou a cor sem mudar nada deixa a digital igual.
 */

const TIPOS: readonly TipoMobilia[] = ['montanhaPequena', 'montanhaMedia', 'montanhaGrande']

interface Caso {
  readonly vista?: 'tres-quartos'
  readonly giro: number
  readonly variante: number
}

const CASOS: readonly Caso[] = [
  { giro: 0, variante: 0 },
  { giro: 0, variante: 1 },
  { giro: 90, variante: 0 },
  { vista: 'tres-quartos', giro: 0, variante: 0 },
  { vista: 'tres-quartos', giro: 90, variante: 1 },
]

function desenho(tipo: TipoMobilia, caso: Caso): DesenhoDoMovel {
  const chave = chaveDoMovel(criarMovel(tipo, { x: 0, y: 0 }, GRADE_DE_REFERENCIA, `m-${tipo}`), 1, 1, caso.vista)
  if (chave === null) throw new Error(`${tipo}: sem desenho com textura`)
  return { ...chave.desenho, giro: caso.giro, variante: caso.variante }
}

/** Quantos passos o preparo dá (o relevo em fatias da fila). */
function passosDoPreparo(d: DesenhoDoMovel): number {
  const preparo = preparoDaCena(d)
  if (preparo === null) return -1
  let passos = 0
  for (let r = preparo.next(); r.done !== true; r = preparo.next()) passos += 1
  return passos
}

describe('caracterização da montanha', () => {
  it('os pixels dos três tamanhos ficam iguais', () => {
    const linhas = TIPOS.flatMap((tipo) =>
      CASOS.map((caso) => {
        const d = desenho(tipo, caso)
        const passos = passosDoPreparo(d)
        const { limites, pixels } = pintarMovel(d, escalaDoNivel(1))
        return `${tipo} ${caso.vista ?? 'cima'} ${caso.giro} v${caso.variante}: ${passos} passos, ${limites.W}x${limites.H} em ${limites.x0},${limites.y0} = ${digitalDosPixels(pixels)}`
      }),
    )
    expect(linhas).toMatchInlineSnapshot(`
      [
        "montanhaPequena cima 0 v0: 37 passos, 209x195 em -115,-114 = 2832450390",
        "montanhaPequena cima 0 v1: -1 passos, 209x195 em -115,-114 = 72274094",
        "montanhaPequena cima 90 v0: 37 passos, 195x209 em -105,-115 = 2513984334",
        "montanhaPequena tres-quartos 0 v0: 12 passos, 209x195 em -115,-114 = 1547869387",
        "montanhaPequena tres-quartos 90 v1: 12 passos, 195x209 em -105,-115 = 2314443144",
        "montanhaMedia cima 0 v0: 54 passos, 307x286 em -171,-169 = 3393884712",
        "montanhaMedia cima 0 v1: -1 passos, 307x286 em -171,-169 = 2087621908",
        "montanhaMedia cima 90 v0: 54 passos, 286x307 em -152,-171 = 3201514684",
        "montanhaMedia tres-quartos 0 v0: 17 passos, 307x286 em -171,-169 = 3534076462",
        "montanhaMedia tres-quartos 90 v1: 17 passos, 286x307 em -152,-171 = 1300062609",
        "montanhaGrande cima 0 v0: 76 passos, 494x380 em -277,-225 = 2858801067",
        "montanhaGrande cima 0 v1: -1 passos, 494x380 em -277,-225 = 2362309811",
        "montanhaGrande cima 90 v0: 84 passos, 380x494 em -201,-277 = 171499309",
        "montanhaGrande tres-quartos 0 v0: 25 passos, 494x380 em -277,-225 = 3292026582",
        "montanhaGrande tres-quartos 90 v1: 25 passos, 380x501 em -201,-284 = 444582067",
      ]
    `)
  }, 120_000)
})
