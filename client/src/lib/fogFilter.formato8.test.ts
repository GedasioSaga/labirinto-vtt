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

it('os ajustes das bordas por textura só levam os chãos que ela recebeu: a textura de uma sala secreta não se denuncia', () => {
  const secreta: Region = { id: 'secreta', points: [{ x: 600, y: 600 }, { x: 800, y: 600 }, { x: 800, y: 800 }, { x: 600, y: 800 }], tag: '', fillColor: '#8899aa', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Covil' } }
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1000, 1000, 40),
    tokens: [HEROINA], regions: [secreta],
    texturas: [
      { id: 't1', tipo: 'pincel', textura: 'grama', forca: 1, raio: 100, pontos: [{ x: 210, y: 210 }] },
      { id: 't2', tipo: 'balde', textura: 'lava-do-covil', forca: 1, alvo: { tipo: 'regiao', id: 'secreta' } },
    ],
    bordas: { encontro: { ligado: true, valor: 60, texturas: { grama: 'reta', 'lava-do-covil': 'quebrada' } } },
  }
  const { map } = filterMapForPlayer(mapa, 'p1', { p1: ['heroina'] }, 700)
  expect(map.bordas).toEqual({ encontro: { ligado: true, valor: 60, texturas: { grama: 'reta' } } })
  const semGrama = filterMapForPlayer({ ...mapa, texturas: mapa.texturas?.slice(1) }, 'p1', { p1: ['heroina'] }, 700).map
  expect(semGrama.bordas, 'nenhum dos ajustes é de um chão dela: a lista nem vai').toEqual({ encontro: { ligado: true, valor: 60 } })
})

it('o custo de andar não sai com a silhueta da sala de teto fechado', () => {
  const casa: Region = { id: 'casa', points: [{ x: 300, y: 150 }, { x: 500, y: 150 }, { x: 500, y: 350 }, { x: 300, y: 350 }], tag: '', fillColor: '#8899aa', fillPattern: 'solid', data: {}, custoDeAndar: 3, room: { shape: 'rect', name: 'Casa', roof: true } }
  const custoVisto = (regions: Region[]): (number | undefined)[] => filterMapForPlayer({ ...createEmptyMap('m', 'M', 1000, 1000, 40), tokens: [HEROINA], regions }, 'p1', { p1: ['heroina'] }, 700).map.regions.map((r) => r.custoDeAndar)
  expect(custoVisto([casa]), 'por fora ela vê só o telhado').toEqual([undefined])
  expect(custoVisto([{ ...casa, room: { shape: 'rect', name: 'Casa' } }]), 'sem telhado, o chão é visto e o custo vai').toEqual([3])
})
