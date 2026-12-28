import { describe, expect, it } from 'vitest'
import { pegarOPincelZona } from '../components/populacao/pegarOPincel'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { parede, porta, sala } from '../lib/perigoPlanta.fixture'
import { casasDaMancha, comRuaPintada } from '../regras/populacao/rua/mancha'
import { comecarTraco, continuarTraco, type ModoDoPincelDaRua } from '../regras/populacao/rua/traco'
import type { Casa } from '../regras/gas'
import type { Agua, MapData, Region, Wall } from '../types/map'
import type { AreaDeGente } from '../types/mapa/vida'
import { useFerramentaDaZona } from './ferramentaDaZona'
import { useMapStore } from './mapStore'

/**
 * A GENTE NA RUA (Cidade viva, B5): o pincel de zona fora de toda Sala. O mapa tem a casa de porta aberta e a casa com um vão
 * sem porta, feitas só de paredes, o lago e o pátio murado. O pincel de 5 casas passa rente às casas (a linha 6 está dentro
 * delas) e não pinta dentro de nenhuma nem na água.
 */
const G = 50
const ZONA = 'z-rua'

/** Uma caixa de paredes, em casas, com a abertura de uma casa na parede de baixo: a porta aberta ou o vão sem nada. */
function caixa(id: string, c0: number, l0: number, c1: number, l1: number, abertura: 'porta' | 'vao'): Wall[] {
  const [x0, y0, x1, y1] = [c0 * G, l0 * G, c1 * G, l1 * G]
  const meio = Math.floor((c0 + c1) / 2) * G
  return [
    parede(`${id}-n`, x0, y0, x1, y0), parede(`${id}-o`, x0, y0, x0, y1), parede(`${id}-l`, x1, y0, x1, y1),
    parede(`${id}-s1`, x0, y1, meio, y1), parede(`${id}-s2`, meio + G, y1, x1, y1),
    ...(abertura === 'porta' ? [parede(`${id}-porta`, meio, y1, meio + G, y1, porta(true))] : []),
  ]
}
const CASA_DE_PORTA = { c0: 10, l0: 2, c1: 15, l1: 7 }
const CASA_DE_VAO = { c0: 20, l0: 2, c1: 25, l1: 7 }
const PATIO = { c0: 2, l0: 13, c1: 8, l1: 18 }
const LAGO: Agua = { id: 'lago', tipo: 'lago', cor: '#3a6a8a', reto: true, pontos: [{ x: 30 * G, y: 6 * G }, { x: 34 * G, y: 6 * G }, { x: 34 * G, y: 12 * G }, { x: 30 * G, y: 12 * G }] }

function mapa(): MapData {
  return {
    ...createEmptyMap('m_rua', 'Vila', 40, 20, G),
    walls: [...caixa('a', 10, 2, 15, 7, 'porta'), ...caixa('b', 20, 2, 25, 7, 'vao'), ...caixa('p', 2, 13, 8, 18, 'porta')],
    aguas: [LAGO],
  }
}

const loja = useMapStore.getState
const meioDa = (c: number, l: number): { x: number; y: number } => ({ x: (c + 0.5) * G, y: (l + 0.5) * G })
const dentro = ([c, l]: Casa, q: { c0: number; l0: number; c1: number; l1: number }): boolean => c >= q.c0 && c < q.c1 && l >= q.l0 && l < q.l1

function riscar(de: Casa, ate: Casa, tamanho: number, modo: ModoDoPincelDaRua = 'pintar'): void {
  const { map } = loja()
  const traco = comecarTraco(map, 0, meioDa(de[0], de[1]), modo, tamanho)
  continuarTraco(map, traco, meioDa(ate[0], ate[1]), tamanho)
  const pincelada = { casas: [...traco.casas.values()], piso: 0 }
  if (modo === 'pintar') loja().pintarRua(ZONA, pincelada, traco.lugar !== 0)
  else loja().apagarDaZona(pincelada, [])
}
const ruas = (): AreaDeGente[] => (loja().map.gente ?? []).filter((a) => a.mancha !== undefined)
const casasDe = (area: AreaDeGente | undefined): Casa[] => (area?.mancha === undefined ? [] : casasDaMancha(area.mancha))

describe('a gente na rua, na store do mapa', () => {
  it('pinta a rua sem entrar nas casas de parede nem na água; o pátio é só dele; apaga, desfaz e volta do arquivo igual', () => {
    loja().loadMap(mapa())
    const semRua = serializeMap(loja().map)
    const passos = loja().past.length

    riscar([0, 8], [39, 8], 5)
    expect(loja().past.length).toBe(passos + 1)
    const [rua] = ruas()
    const casas = casasDe(rua)
    // O pincel de 5 pega as linhas 6 a 10; a 6 é o chão das casas, e o lago vai da coluna 30 à 33.
    expect(casas.filter((c) => dentro(c, CASA_DE_PORTA) || dentro(c, CASA_DE_VAO) || dentro(c, { c0: 30, l0: 6, c1: 34, l1: 12 }))).toEqual([])
    expect(casas).toHaveLength(40 * 5 - 2 * 5 - 4 * 5)
    expect(rua).toMatchObject({ id: 'rua-1', sala: 'rua-1', zona: ZONA, quantidade: 24 })

    riscar([4, 15], [39, 15], 3)
    const patio = ruas()[1]
    expect(patio?.mancha?.cercada).toBe(true)
    expect(casasDe(patio).length).toBeGreaterThan(10)
    expect(casasDe(patio).filter((c) => !dentro(c, PATIO))).toEqual([])

    const texto = serializeMap(loja().map)
    expect(JSON.parse(texto)).toMatchObject({ versaoDoFormato: 23 })
    expect(deserializeMap(texto).gente).toEqual(loja().map.gente)

    riscar([0, 8], [39, 8], 8, 'apagar')
    expect(ruas().map((a) => a.id)).toEqual([patio?.id])
    // Quem apagou e clica em "Pintar com esta zona" recebe o pincel, e não a borracha.
    useFerramentaDaZona.getState().escolherModo('apagar')
    pegarOPincelZona(ZONA)
    expect(useFerramentaDaZona.getState()).toMatchObject({ modo: 'pintar', zonaId: ZONA })
    loja().undo()
    expect(casasDe(ruas()[0])).toHaveLength(casas.length)
    loja().undo()
    loja().undo()
    expect(loja().past.length).toBe(passos)
    expect(serializeMap(loja().map)).toBe(semRua)
    expect(semRua).not.toContain('versaoDoFormato')
  })

  it('a Região com "É água" também é água; a ilha por cima e a ponte são chão, e a secreta não desvia ninguém', () => {
    const forma = (id: string, c0: number, l0: number, c1: number, l1: number, extra: Partial<Region>): Region => {
      const { room: _semSala, ...regiao } = sala(id, id, c0 * G, l0 * G, c1 * G, l1 * G, extra)
      return regiao
    }
    const [mar, ilha, poco] = [{ c0: 5, l0: 5, c1: 15, l1: 11 }, { c0: 11, l0: 7, c1: 13, l1: 9 }, { c0: 20, l0: 5, c1: 24, l1: 9 }]
    const noMapa = (id: string, q: typeof mar, extra: Partial<Region>): Region => forma(id, q.c0, q.l0, q.c1, q.l1, extra)
    const ponte = { ...criarMovel('ponte', { x: 0, y: 0 }, G, 'ponte'), x: 7.5 * G, y: 8 * G, width: 5 * G, height: 4 * G, rotation: 0 }
    loja().loadMap({ ...createEmptyMap('m_agua', 'Cais', 40, 20, G), props: [ponte], regions: [noMapa('terra', { c0: 0, l0: 0, c1: 40, l1: 20 }, {}), noMapa('mar', mar, { agua: true }), noMapa('ilha', ilha, {}), noMapa('poco', poco, { agua: true, secret: true })] })
    riscar([0, 8], [39, 8], 9)
    const casas = casasDe(ruas()[0])
    const noMar = casas.filter((c) => dentro(c, mar))
    expect(noMar.filter((c) => !dentro(c, ilha) && c[0] >= 10)).toEqual([])
    expect(noMar.filter((c) => dentro(c, ilha))).toHaveLength(4)
    expect(noMar).toContainEqual([7, 8])
    expect(casas.filter((c) => dentro(c, poco))).toHaveLength(4 * 4)

    // O traço que passa só por fora do mapa diz por que não pintou.
    const fora = comecarTraco(loja().map, 0, { x: -2 * G, y: 3 * G }, 'pintar', 1)
    expect([fora.casas.size, ...fora.recusas]).toEqual([0, 'fora'])
  })

  it('o mapa de 200 x 200 pintado inteiro cabe em 7 KB', () => {
    const casas: Casa[] = Array.from({ length: 200 * 200 }, (_, i) => [i % 200, Math.floor(i / 200)])
    const map = comRuaPintada(createEmptyMap('m', 'Campo', 200, 200, G), ZONA, { casas, piso: 0 }, false)
    expect(JSON.stringify(map.gente).length).toBeLessThan(7 * 1024)
  })
})
