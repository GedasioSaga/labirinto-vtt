/**
 * O EFETIVO DA ÁREA (Cidade viva, B4): área sem zona fica como hoje; com zona, valem os da zona com o porquê; a mesma
 * zona em duas áreas dá a mesma roupa e a mesma %; e o número da roupa de quem não tem zona é o de antes. Parte 6, fatia
 * b: a zona com fazer, senta, susto, balanço, lotação e liga dá esses valores à área (e à cópia do passo); sem zona, os
 * de hoje; a zona sem os campos novos deixa os da área.
 */
import { describe, expect, it } from 'vitest'
import type { AreaDeGente, MapData } from '../../types/map'
import { FAZER_DA_GENTE_PADRAO, GENTE_NA_HORA_PADRAO, SENTA_DA_GENTE_PADRAO, SENTA_LIGADO, SUSTO_DA_GENTE_PADRAO } from '../../types/mapa/genteDeFundo'
import { BALANCO_PADRAO } from '../../types/mapa/vida'
import type { PopulacaoDaCampanha, Zona } from '../../types/populacao'
import { createEmptyMap } from '../../lib/mapFactory'
import { sala } from '../../lib/perigoPlanta.fixture'
import { aparenciaNoFio, lerAparencia } from '../../lib/vida/gente/aparencia'
import { mapaComAsZonas, quantosNaHora } from '../../lib/vida/gente/area'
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
    // A zona sem os campos da parte 6 (fatia b) deixa a quantidade, o liga, o senta, o susto e o balanço com a área.
    expect(comZona.porque).toEqual({ fazer: 'zona', porHora: 'zona', lugar: 'zona', padrao: 'zona', quantidade: 'area', ligada: 'area', senta: 'area', susto: 'area', balanco: 'area' })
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

  it('a zona com fazer, senta, susto, balanço, lotação e liga dá esses valores à área; sem zona, os de hoje (parte 6, fatia b)', () => {
    const senta = { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 }
    const susto = { ligado: false, volta: 120 }
    const balanco = { ligado: true, forca: 1.4 }
    const zonas = zonasDaCampanha(populacao([{ ...PORTO, fazer: 'trabalha', senta, susto, balanco, lotacao: 3, ligada: false }, { ...PORTO, id: 'z-velha' }]))
    const area: AreaDeGente = { id: 'g1', sala: 'a', quantidade: 40, fazer: 'assiste', senta: { ...SENTA_LIGADO }, susto: { ligado: true, volta: 30 }, balanco: { ligado: false, forca: 1 } }

    const comZona = efetivoDaArea({ ...area, zona: 'z-porto' }, zonas)
    expect(comZona).toMatchObject({ fazer: 'trabalha', senta, susto, balanco, quantidade: 3, ligada: false })
    expect(comZona.porque).toMatchObject({ fazer: 'zona', senta: 'zona', susto: 'zona', balanco: 'zona', quantidade: 'zona', ligada: 'zona' })
    // A zona sem os campos novos (a de antes desta fatia) deixa os da sala.
    const velha = efetivoDaArea({ ...area, zona: 'z-velha' }, zonas)
    expect(velha).toMatchObject({ quantidade: 40, ligada: true, senta: area.senta, susto: area.susto, balanco: area.balanco })
    // Sem zona: os de hoje, os mesmos padrões de `lib/vida/gente/area.ts`.
    expect(efetivoDaArea(area, zonas)).toMatchObject({ fazer: 'assiste', quantidade: 40, ligada: true, senta: area.senta, susto: area.susto, balanco: area.balanco, porque: { senta: 'area' } })
    expect(efetivoDaArea({ id: 'g2', sala: 'b', quantidade: 12 }, zonas)).toMatchObject({ quantidade: 12, ligada: true, senta: SENTA_DA_GENTE_PADRAO, susto: SUSTO_DA_GENTE_PADRAO, balanco: BALANCO_PADRAO })

    // O passo da gente lê tudo isto pela cópia do mapa (`mapaComAsZonas`); o desenho lê o balanço pelo efetivo.
    const m = mapa([{ ...area, zona: 'z-porto' }, { ...area, id: 'g3', sala: 'c' }])
    const [copia, semZona] = mapaComAsZonas(m, zonas).gente ?? []
    expect(copia).toMatchObject({ fazer: 'trabalha', senta, susto, balanco, quantidade: 3, ligada: false, zona: 'z-porto' })
    expect(semZona, 'a área sem zona passa igual').toBe(m.gente?.[1])
    expect(desenhoDasAreas(m, zonas).get('g1')?.forcaDoBalanco).toBe(1.4)
    expect(m.gente?.[0]?.quantidade, 'o mapa de verdade não muda').toBe(40)
  })
})
