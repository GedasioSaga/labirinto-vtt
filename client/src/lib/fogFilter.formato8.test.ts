/**
 * O VISUAL NOVO NO RECORTE (22/12/2026): o que é aparência chega à jogadora, e o que é do mestre (a semente das bordas, a
 * beira e a parede calculadas aqui, o estado guardado do interior, os efeitos ligados) nunca sai, nem como texto.
 */
import { expect, it } from 'vitest'
import type { MapData, Prop, Region, Token } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const HEROINA: Token = { id: 'heroina', characterId: null, name: 'Heroína', x: 200, y: 200, size: 1, image: null, moldura: { id: 'osso' }, areas: [{ id: 'nuvem', nome: 'Nuvem de veneno', cor: '#44aa44', forca: 0.5, forma: { tipo: 'raio', casas: 2 } }] }
const MESA: Prop = { id: 'mesa', src: '', x: 220, y: 200, width: 64, height: 64, linkedMapPath: null, mobilia: 'mesa' }

it('as sombras e as bordas do piso chegam à jogadora; a semente, o estado do interior e os efeitos ficam no mestre', () => {
  const sala: Region = {
    id: 'sala', points: [{ x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 400 }, { x: 100, y: 400 }], tag: '', fillColor: '#8899aa', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' },
    estadoDoInterior: { estado: 'saqueada', forca: 60, vez: 1, mexidas: [{ ...MESA, playerLabel: 'cofre-escondido' }], tiradas: [], postas: [] },
  }
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [HEROINA], props: [MESA], regions: [sala],
    sombras: { ligado: true, pe: { largura: 0.8, forca: 0.55 }, sol: { modo: 'fixo', direcao: 210, comprimento: 1.2, desfoque: 0.4, forca: 0.35 }, fichas: { ligado: true, forca: 0.45 }, luzes: { ligado: true, forca: 0.5 } },
    bordas: { semente: 987654, beira: { ligado: true, valor: 71 }, parede: { ligado: true, valor: 53 }, encontro: { ligado: true, valor: 60 }, margem: { ligado: true, valor: 40 } },
    efeitosNasFichas: { visao: true },
    visualDasFichas: { ligado: true, moldura: 'ferro' },
    golpes: { quais: 'todos', tamanho: 3 },
  }
  const { map } = filterMapForPlayer(mapa, 'p1', { p1: ['heroina'] }, 700)
  expect(map.sombras, 'as sombras são aparência: vão como estão').toEqual(mapa.sombras)
  expect(map.bordas?.encontro).toEqual({ ligado: true, valor: 60 })
  expect(map.regions.map((r) => r.id), 'a sala da heroína está no recorte').toContain('sala')
  const json = JSON.stringify(map)
  for (const doMestre of ['987654', '"beira"', '"parede"', 'estadoDoInterior', 'cofre-escondido', 'efeitosNasFichas', 'visualDasFichas', '"moldura"', '"golpes"', 'Nuvem de veneno']) {
    expect(json, doMestre).not.toContain(doMestre)
  }
})
