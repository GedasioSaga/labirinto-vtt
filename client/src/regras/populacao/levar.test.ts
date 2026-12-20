/**
 * "LEVAR PARA A POPULAÇÃO" (Cidade viva, parte 6, fatia d): a zona que nasce da área de antes dá à área os mesmos
 * valores que ela tinha sem zona, e o teto dos moradores não corta a sala que tinha mais gente que a vila.
 */
import { describe, expect, it } from 'vitest'
import { mapaComAsZonas } from '../../lib/vida/gente/area'
import { createEmptyMap } from '../../lib/mapFactory'
import { TABELA_DOS_USOS } from './zonas'
import type { AreaDeGente, LugarDaGente } from '../../types/mapa/vida'
import type { Cidade, PopulacaoDaCampanha, Zona } from '../../types/populacao'
import { efetivoDaArea, zonasDaCampanha } from './efetivo'
import { USO_DO_LUGAR, zonaDaAreaLevada } from './levar'

const CAMPOS = ['quantidade', 'ligada', 'fazer', 'porHora', 'senta', 'susto', 'balanco'] as const

function cidade(moradores: number, zonas: Zona[] = []): Cidade {
  return { id: 'c1', nome: 'Vila', semente: 's', epoca: 'medieval', moradores, zonas, consultados: [], cenas: [] }
}

function comAZona(c: Cidade, zona: Zona): PopulacaoDaCampanha {
  return { sessao: 1, cidades: [{ ...c, zonas: [...c.zonas, zona] }] }
}

/** As 3 áreas de antes: a de fábrica, a toda mexida e a de roupa desligada. */
const AREAS: readonly { area: AreaDeGente; lugar: LugarDaGente }[] = [
  { area: { id: 'g1', sala: 'praca', quantidade: 24 }, lugar: 'cidade' },
  {
    area: {
      id: 'g2',
      sala: 'cais',
      quantidade: 40,
      ligada: false,
      fazer: 'trabalha',
      porHora: { ligada: true, dia: 90, tarde: 30, noite: 5 },
      senta: { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 },
      susto: { ligado: false, volta: 120 },
      balanco: { ligado: true, forca: 1.4 },
      roupaDoLugar: { ligada: true, lugar: 'porto' },
    },
    lugar: 'porto',
  },
  { area: { id: 'g3', sala: 'beco', quantidade: 12, fazer: 'fila', roupaDoLugar: { ligada: false } }, lugar: 'cidade' },
]

describe('levar a área de antes para a População', () => {
  it('a área com a zona levada dá os mesmos valores que dava sem zona, e a roupa vai pelo uso do mesmo lugar', () => {
    for (const { area, lugar } of AREAS) {
      const vila = cidade(5000)
      const zona: Zona = { id: `z-${area.id}`, ...zonaDaAreaLevada(area, lugar, 'Sala', vila) }
      const zonas = zonasDaCampanha(comAZona(vila, zona))
      const antes = efetivoDaArea(area)
      const depois = efetivoDaArea({ ...area, zona: zona.id }, zonas)
      for (const campo of CAMPOS) expect(depois[campo], `${area.id}: ${campo}`).toEqual(antes[campo])
      expect(depois.zona?.zona.id).toBe(zona.id)
      expect(TABELA_DOS_USOS[zona.uso].lugar, `${area.id}: o lugar da roupa`).toBe(lugar)
    }
    // O castelo não tem uso: vai ao quartel (PALPITE anotado no `levar.ts`).
    expect(USO_DO_LUGAR.castelo).toBe('militar')
    expect(zonaDaAreaLevada(AREAS[0].area, 'cidade', '  ', cidade(5000)).nome).toBe('Zona sem nome')
  })

  it('os moradores: a vila de 10 com a Taverna de 40 ganha a zona de 40 (o teto não corta); a cidade grande, a parte da repartição', () => {
    const taverna: AreaDeGente = { id: 'g-taverna', sala: 'taverna', quantidade: 40 }
    const vila = cidade(10)
    const zona: Zona = { id: 'z-taverna', ...zonaDaAreaLevada(taverna, 'cidade', 'Taverna', vila) }
    expect(zona.moradores).toBe(40)
    const mapa = { ...createEmptyMap('m', 'Vila', 20, 20, 50), gente: [{ ...taverna, zona: zona.id }] }
    expect(mapaComAsZonas(mapa, zonasDaCampanha(comAZona(vila, zona))).gente?.[0]?.quantidade).toBe(40)
    expect(zonaDaAreaLevada(taverna, 'cidade', 'Taverna', cidade(5000)).moradores).toBeGreaterThan(40)
  })
})
