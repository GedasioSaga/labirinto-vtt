/**
 * O EFETIVO DA ÁREA (Cidade viva, B4): área sem zona fica como hoje; com zona, valem os da zona com o porquê; a mesma
 * zona em duas áreas dá a mesma roupa e a mesma %; e o número da roupa de quem não tem zona é o de antes.
 */
import { describe, expect, it } from 'vitest'
import type { AreaDeGente, MapData } from '../../types/map'
import { FAZER_DA_GENTE_PADRAO, GENTE_NA_HORA_PADRAO } from '../../types/mapa/genteDeFundo'
import type { PopulacaoDaCampanha, Zona } from '../../types/populacao'
import { createEmptyMap } from '../../lib/mapFactory'
import { sala } from '../../lib/perigoPlanta.fixture'
import { aparenciaNoFio, lerAparencia } from '../../lib/vida/gente/aparencia'
import { quantosNaHora } from '../../lib/vida/gente/area'
import { desenhoDasAreas } from '../../lib/vida/gente/lugar'
import { efetivoDaArea, zonasDaCampanha } from './efetivo'
import { TABELA_DOS_USOS } from './zonas'

const PORTO: Zona = { id: 'z-porto', nome: 'Porto', uso: 'porto', padrao: 'pobre', moradores: 1137 }

function populacao(zonas: Zona[]): PopulacaoDaCampanha {
  return { sessao: 1, cidades: [{ id: 'c1', nome: 'Vila', semente: 's', epoca: 'medieval', moradores: 5000, zonas, consultados: [], cenas: [] }] }
}

function mapa(gente: AreaDeGente[]): MapData {
  return { ...createEmptyMap('m', 'Vila', 40, 10, 50), regions: [sala('a', 'Sala A', 0, 0, 500, 500), sala('b', 'Sala B', 500, 0, 1000, 500), sala('c', 'Cais', 1000, 0, 1500, 500)], gente }
}

describe('o efetivo da área', () => {
  it('sem zona (ou com zona que não existe) é como hoje; com zona, os da zona com o porquê', () => {
    const zonas = zonasDaCampanha(populacao([PORTO]))
    const so: AreaDeGente = { id: 'g1', sala: 'a', quantidade: 24, fazer: 'assiste', porHora: { ligada: true, dia: 50, tarde: 40, noite: 30 } }
    const semNada: AreaDeGente = { id: 'g2', sala: 'b', quantidade: 12 }
    expect(efetivoDaArea(so, zonas)).toMatchObject({ fazer: 'assiste', porHora: so.porHora, lugar: undefined, padrao: undefined, zona: null, porque: { fazer: 'area', porHora: 'area' } })
    expect(efetivoDaArea(semNada, zonas)).toMatchObject({ fazer: FAZER_DA_GENTE_PADRAO, porHora: GENTE_NA_HORA_PADRAO, zona: null })
    expect(efetivoDaArea({ ...so, zona: 'z-apagada' }, zonas).porque.fazer).toBe('area')

    const comZona = efetivoDaArea({ ...so, zona: 'z-porto' }, zonas)
    expect(comZona.fazer).toBe(TABELA_DOS_USOS.porto.fazer)
    expect(comZona.porHora).toEqual(TABELA_DOS_USOS.porto.porHora)
    expect(comZona.lugar).toBe('porto')
    expect(comZona.padrao).toBe('pobre')
    expect(comZona.porque).toEqual({ fazer: 'zona', porHora: 'zona', lugar: 'zona', padrao: 'zona' })
    expect(comZona.zona?.zona.nome).toBe('Porto')
    expect(comZona.zona?.cidadeNome).toBe('Vila')
  })

  it('a mesma zona em duas áreas dá a mesma roupa e a mesma %; a roupa de quem não tem zona é o número de antes', () => {
    const porHora = { ligada: true, dia: 80, tarde: 50, noite: 20 }
    const zonas = zonasDaCampanha(populacao([{ ...PORTO, porHora }]))
    const a: AreaDeGente = { id: 'g1', sala: 'a', quantidade: 40, zona: 'z-porto', fazer: 'assiste' }
    const b: AreaDeGente = { id: 'g2', sala: 'b', quantidade: 40, zona: 'z-porto', porHora: { ligada: true, dia: 10, tarde: 10, noite: 10 } }
    const sem: AreaDeGente = { id: 'g3', sala: 'c', quantidade: 40 }
    const m = mapa([a, b, sem])
    const desenhos = desenhoDasAreas(m, zonas)
    expect(desenhos.get('g1')).toEqual({ lugar: 'porto', forcaDoBalanco: 1, padrao: 'pobre' })
    expect(desenhos.get('g2')).toEqual(desenhos.get('g1'))
    expect(quantosNaHora(a, 'dia', zonas)).toBe(32)
    expect(quantosNaHora(b, 'dia', zonas)).toBe(32)
    expect(lerAparencia(aparenciaNoFio(7, desenhos.get('g1'))).padrao).toBe('pobre')

    // Sem zona: o desenho e o número são os de antes (a sala "Cais" é porto pelo nome; balanço 1 é o código 0).
    expect(desenhos.get('g3')).toEqual(desenhoDasAreas(m).get('g3'))
    expect(desenhos.get('g3')).toEqual({ lugar: 'porto', forcaDoBalanco: 1 })
    // A fórmula de antes da zona: cara + 40 x lugar + 280 x passo (porto é o lugar 1, a força 0,5 é o passo 1).
    expect(aparenciaNoFio(7, { lugar: 'porto', forcaDoBalanco: 1 })).toBe(7 + 40 * 1)
    expect(aparenciaNoFio(7, { lugar: 'porto', forcaDoBalanco: 0.5 })).toBe(7 + 40 * 1 + 280 * 1)
    expect(lerAparencia(47)).toEqual({ cara: 7, lugar: 'porto', forcaDoBalanco: 1, padrao: undefined })
  })
})
