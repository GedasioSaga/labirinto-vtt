import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import type { MapData, RegionPoint } from '../types/map'
import { doQuadroAoMundo, noPoligono, noQuadro, type GradeDaSala } from '../regras/interior/gradeDaSala'
import { casaPlanejada, type CasaPlanejada } from '../regras/interior/planta/casaPlanejada.fixture'
import { casasDaArestaNaGrade } from '../regras/interior/planta/gerador'

/**
 * A PLANTA NA VISÃO (Cidade viva, parte 5, P5): a Casa de família de 18x12 com a planta da semente 1 aplicada. A ficha
 * da jogadora fica no cômodo do outro lado da porta do quarto, colada nela. Com a porta fechada, nenhuma casa do quarto
 * entra no polígono de visão e nenhum móvel dele vai no recorte; com a porta aberta, parte do quarto aparece. Nenhuma
 * parede, objeto ou sala do recorte leva o campo `planta` (a marca é só do mestre).
 */

/** O centro da casa `i` da grade da casa, no mundo. */
function centro(g: GradeDaSala, i: number): RegionPoint {
  return doQuadroAoMundo(g.quadro, noQuadro(g, (i % g.colunas) + 0.5, Math.floor(i / g.colunas) + 0.5))
}

interface Cena {
  readonly casa: CasaPlanejada
  readonly quarto: number
  readonly portaId: string
  readonly onde: RegionPoint
}

function cena(): Cena {
  const casa = casaPlanejada('18x12', 18, 12, { aresta: 2, casa: 9 }, 'medieval', 'medio', 1)
  if (casa === null) throw new Error('a 18x12 da semente 1 sem planta')
  const { planta, aplicada, grade } = casa
  const n = planta.portas.findIndex((p) => p.comodos.some((k) => planta.comodos[k].comodo.uso === 'quarto') && !p.aberta)
  if (n < 0) throw new Error('sem porta de quarto fechada')
  const porta = planta.portas[n]
  const quarto = porta.comodos.find((k) => planta.comodos[k].comodo.uso === 'quarto') ?? -1
  const doQuarto = new Set(planta.comodos[quarto].casas)
  const [a, b] = casasDaArestaNaGrade(grade.colunas, porta.arestas[0])
  return { casa, quarto, portaId: aplicada.portas[n], onde: centro(grade, doQuarto.has(a) ? b : a) }
}

function vista(c: Cena, aberta: boolean): ReturnType<typeof filterMapForPlayer> {
  const G = c.casa.mapa.grid
  const map: MapData = {
    ...createEmptyMap('m', 'Casa', 30, 20, G),
    ...c.casa.mapa,
    walls: c.casa.mapa.walls.map((w) => (w.id === c.portaId && w.door !== null ? { ...w, door: { ...w.door, open: aberta } } : w)),
    tokens: [{ id: 't', characterId: null, name: 'Ana', x: c.onde.x, y: c.onde.y, size: 1, image: null }],
  }
  return filterMapForPlayer(map, 'p', { p: ['t'] }, 40 * G)
}

describe('fogFilter: a planta da casa na visão da jogadora (P5)', () => {
  it('porta do quarto fechada: nada do quarto; aberta: parte dele; a marca planta nunca vai', () => {
    const c = cena()
    const { grade, planta, aplicada } = c.casa
    const casasDoQuarto = planta.comodos[c.quarto].casas
    const moveisDoQuarto = new Set(aplicada.comodos.find((m) => m.indice === c.quarto)?.moveis ?? [])
    const vistas = (v: ReturnType<typeof filterMapForPlayer>): number => casasDoQuarto.filter((i) => v.vision.some((pol) => noPoligono(centro(grade, i), pol))).length

    const fechada = vista(c, false)
    expect(vistas(fechada)).toBe(0)
    expect(fechada.map.props.filter((p) => moveisDoQuarto.has(p.id))).toEqual([])

    const aberta = vista(c, true)
    expect(vistas(aberta)).toBeGreaterThan(0)

    for (const v of [fechada, aberta]) {
      expect(v.map.walls.filter((w) => 'planta' in w)).toEqual([])
      expect(v.map.props.filter((p) => 'planta' in p)).toEqual([])
      expect(v.map.regions.filter((r) => 'planta' in r)).toEqual([])
    }
  })
})
