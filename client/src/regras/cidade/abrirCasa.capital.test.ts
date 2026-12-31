/** A CASA DA CAPITAL ABERTA: o telhado curvo e o terraço só existem na cidade; na Sala, cada um vira a forma de telhado parecida, na mesma cor. */
import { describe, expect, it } from 'vitest'
import { MODELOS_DO_TETO, corDoTetoValida } from '../../lib/telhado/paletas'
import type { PaletaDoImperio } from '../../types/mapa/imperio'
import type { FormaDoTelhado } from '../../types/mapa/telhados'
import { casaPorDentro, comACasaAberta } from './abrirCasa'
import { mapaDeUmBairro } from './cidadeGrande.testkit'
import { COR, telhaDaTinta, tintaDaCasa } from './modelos'

const G = 50

describe('abrir uma casa da capital', () => {
  it.each<[PaletaDoImperio, FormaDoTelhado | undefined]>([['imperio-oriental-povo', 'pagode'], ['imperio-deserto-artesaos', 'terraco'], ['imperio-classico-povo', undefined]])('%s: a sala nasce com um telhado que o programa pinta', (paleta, forma) => {
    const { cidade, ...resto } = mapaDeUmBairro(5, {}, G)
    if (cidade === undefined) throw new Error('sem cidade')
    const map = { ...resto, cidade: { ...cidade, bairros: cidade.bairros.map((b) => ({ ...b, paleta })) } }
    const [c] = cidade.casas
    let n = 0
    const id = (): string => `n-${(n += 1)}`
    const depois = comACasaAberta(map, c, casaPorDentro({ c, grade: G, grid: G, epoca: 'medieval' }, id), id)
    const sala = depois.regions[depois.regions.length - 1]?.room
    expect(sala?.telhado?.forma).toBe(forma)
    expect(MODELOS_DO_TETO).toContain(sala?.modeloDoTeto ?? 'telhas')
    expect(sala?.corDoTeto).toBe(telhaDaTinta(tintaDaCasa(paleta, c[COR]))[1])
    expect(corDoTetoValida(sala?.corDoTeto)).toBe(true)
  })
})
