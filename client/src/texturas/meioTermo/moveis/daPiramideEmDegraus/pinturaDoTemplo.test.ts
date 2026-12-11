import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from '../../../../types/map'
import { criarMovel } from '../../../../lib/mobilia'
import { chaveDoMovel } from '../../../../pixi/rasterDosMoveis'
import { escalaDoNivel, GRADE_DE_REFERENCIA, pintarMovel, type DesenhoDoMovel } from '../index'
import { digitalDosPixels } from '../medidas.testkit'

/**
 * CARACTERIZAÇÃO da pirâmide em degraus e do kit do templo (Fase 3 da arrumação, 11/12/2026): a digital dos pixels
 * da pirâmide (seca e alagada) e das peças que usam o kit dela (a vista, as pedras, o musgo e as plantas), de cima e
 * na 3/4, com e sem o quarto de volta, gravada antes de partir `piramideEmDegraus.ts`.
 */

interface Caso {
  readonly vista?: 'tres-quartos'
  readonly giro: number
  readonly variante?: number
}

const DA_PIRAMIDE: readonly Caso[] = [
  { giro: 0, variante: 0 },
  { giro: 0, variante: 1 },
  { giro: 90, variante: 1 },
  { vista: 'tres-quartos', giro: 0, variante: 0 },
  { vista: 'tres-quartos', giro: 0, variante: 1 },
  { vista: 'tres-quartos', giro: 270, variante: 0 },
]

const DO_KIT: readonly Caso[] = [{ giro: 0 }, { vista: 'tres-quartos', giro: 0 }, { vista: 'tres-quartos', giro: 90 }]

/** As peças que importam o kit do templo de `piramideEmDegraus.ts`. */
const USAM_O_KIT: readonly TipoMobilia[] = ['topoDoTemplo', 'ponteSobrePilares', 'idoloDourado', 'cascataEmDegraus', 'cabecaColossal']

function desenho(tipo: TipoMobilia, caso: Caso): DesenhoDoMovel {
  const chave = chaveDoMovel(criarMovel(tipo, { x: 0, y: 0 }, GRADE_DE_REFERENCIA, `p-${tipo}`), 1, 1, caso.vista)
  if (chave === null) throw new Error(`${tipo}: sem desenho com textura`)
  const d = { ...chave.desenho, giro: caso.giro }
  return caso.variante === undefined ? d : { ...d, variante: caso.variante }
}

function linha(tipo: TipoMobilia, caso: Caso): string {
  const { limites, pixels } = pintarMovel(desenho(tipo, caso), escalaDoNivel(1))
  return `${tipo} ${caso.vista ?? 'cima'} ${caso.giro} v${caso.variante ?? '-'}: ${limites.W}x${limites.H} em ${limites.x0},${limites.y0} = ${digitalDosPixels(pixels)}`
}

describe('caracterização da pirâmide em degraus e do kit do templo', () => {
  it('os pixels da pirâmide, seca e alagada, ficam iguais', () => {
    expect(DA_PIRAMIDE.map((caso) => linha('piramideEmDegraus', caso))).toMatchInlineSnapshot(`
      [
        "piramideEmDegraus cima 0 v0: 322x322 em -176,-176 = 4040568392",
        "piramideEmDegraus cima 0 v1: 322x322 em -176,-176 = 3188931552",
        "piramideEmDegraus cima 90 v1: 322x322 em -176,-176 = 2329939933",
        "piramideEmDegraus tres-quartos 0 v0: 322x325 em -176,-179 = 2917812795",
        "piramideEmDegraus tres-quartos 0 v1: 322x326 em -176,-181 = 2117947988",
        "piramideEmDegraus tres-quartos 270 v0: 322x325 em -176,-179 = 934469532",
      ]
    `)
  }, 120_000)

  it('os pixels das peças que usam o kit do templo ficam iguais', () => {
    expect(USAM_O_KIT.flatMap((tipo) => DO_KIT.map((caso) => linha(tipo, caso)))).toMatchInlineSnapshot(`
      [
        "topoDoTemplo cima 0 v-: 116x115 em -62,-62 = 3498166494",
        "topoDoTemplo tres-quartos 0 v-: 116x131 em -62,-80 = 583078284",
        "topoDoTemplo tres-quartos 90 v-: 116x121 em -62,-68 = 3366139265",
        "ponteSobrePilares cima 0 v-: 264x120 em -145,-68 = 3694287265",
        "ponteSobrePilares tres-quartos 0 v-: 264x135 em -145,-85 = 282269213",
        "ponteSobrePilares tres-quartos 90 v-: 121x300 em -66,-185 = 4098977442",
        "idoloDourado cima 0 v-: 49x61 em -24,-29 = 3989646780",
        "idoloDourado tres-quartos 0 v-: 49x61 em -24,-29 = 756149307",
        "idoloDourado tres-quartos 90 v-: 49x61 em -24,-29 = 756149307",
        "cascataEmDegraus cima 0 v-: 115x164 em -62,-91 = 1812231391",
        "cascataEmDegraus tres-quartos 0 v-: 115x166 em -62,-93 = 4059270641",
        "cascataEmDegraus tres-quartos 90 v-: 165x118 em -89,-66 = 2476495991",
        "cabecaColossal cima 0 v-: 111x110 em -57,-58 = 2190149603",
        "cabecaColossal tres-quartos 0 v-: 116x118 em -56,-53 = 1060251519",
        "cabecaColossal tres-quartos 90 v-: 116x118 em -56,-53 = 3110210452",
      ]
    `)
  }, 120_000)
})
