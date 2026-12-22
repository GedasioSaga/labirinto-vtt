/**
 * O QUE CADA CAMPO NOVO DO GOAL DE 22/12/2026 MOSTRA (contrato, seção 4): a lista é campo a campo, e estes são os que
 * podiam denunciar segredo. Os que ainda nascem vazios (bordas vistas, áreas) têm a prova na frente deles.
 */
import { expect, it } from 'vitest'
import type { MapData, Region, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { hasLineOfSight, type Segment } from './linhaDeVisao'
import { createEmptyMap } from './mapFactory'
import { asShadow, tokenForPlayer } from './nevoa/fichasParaJogador'

const FICHA: Token = {
  id: 'pirata', characterId: null, name: 'Pirata', x: 200, y: 200, size: 1, image: null,
  movimento: { jeito: 'voar', altura: 2.5, doDono: ['nadar', 'voar'] },
  moldura: { id: 'osso', sai: false },
  areas: [{ id: 'nuvem', nome: 'Nuvem de veneno', cor: '#44aa44', forca: 0.5, forma: { tipo: 'raio', casas: 2 } }],
}
const CORTE: Omit<Parameters<typeof tokenForPlayer>[1], 'isOwner'> = {
  readsRealName: true, alert: null, lentNpc: false, contract: undefined, companion: undefined,
  moldura: { id: 'ferro', grossura: 1.3, sai: 0.4 }, segundaBarra: { proporcao: { current: 40, max: 100, shownToPlayers: true }, tom: 'energia' },
}

it('a dona recebe o movimento inteiro; o colega, só a altura; o vulto, nem altura nem moldura; a escolha do mestre fica', () => {
  const daDona = tokenForPlayer(FICHA, { ...CORTE, isOwner: true })
  const doColega = tokenForPlayer(FICHA, { ...CORTE, isOwner: false })
  expect(daDona.movimento).toEqual(FICHA.movimento)
  expect(doColega.movimento, 'o jeito e o que a dona pode ligar são dela e do mestre').toEqual({ altura: 2.5 })
  expect(doColega.molduraNaTela, 'a moldura já resolvida').toEqual(CORTE.moldura)
  expect(doColega.segundaBarra).toEqual(CORTE.segundaBarra)
  for (const campo of ['moldura', 'areas']) expect(daDona, campo).not.toHaveProperty(campo)
  const vulto = asShadow(doColega)
  for (const campo of ['movimento', 'molduraNaTela']) expect(vulto, campo).not.toHaveProperty(campo)
})

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall>): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function sala(id: string, x1: number, x2: number, extra: Partial<Region>): Region {
  const points = [{ x: x1, y: 100 }, { x: x2, y: 100 }, { x: x2, y: 450 }, { x: x1, y: 450 }]
  return { id, points, tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra }
}

it('na parede que esconde a sala secreta, a sombra é a da vizinha e a distância da janela some; o telhado aberto do arquivo não sai', () => {
  const daSala: Partial<Wall> = { regionId: 'sala', alturaDaSombra: 0.7 }
  const daSecreta: Partial<Wall> = { regionId: 'secreta', alturaDaSombra: 4.4 }
  const mapa: MapData = {
    ...createEmptyMap('m', 'M', 1200, 600, 50),
    walls: [
      parede('n', 500, 100, 900, 100, { ...daSala, regionEdgeIndex: 0 }),
      parede('l1', 900, 100, 900, 250, { ...daSala, regionEdgeIndex: 1 }),
      parede('l2', 900, 300, 900, 450, { ...daSala, regionEdgeIndex: 1 }),
      parede('s', 900, 450, 500, 450, { ...daSala, regionEdgeIndex: 2 }),
      parede('o1', 500, 450, 500, 300, { ...daSala, regionEdgeIndex: 3 }),
      parede('o2', 500, 250, 500, 100, { ...daSala, regionEdgeIndex: 3 }),
      parede('estante', 900, 250, 900, 300, { ...daSecreta, door: { open: false, locked: true, kind: 'normal' } }),
      // Porta secreta cortada de uma janela: herdou os dois campos dela.
      parede('disfarce', 500, 300, 500, 250, { ...daSala, regionEdgeIndex: 3, janela: true, janelaDePerto: 3, door: { open: false, locked: true, kind: 'normal', secret: true } }),
    ],
    regions: [sala('sala', 500, 900, { room: { shape: 'rect', name: 'sala', tetoAberto: true } }), sala('secreta', 900, 1150, { secret: true })],
    tokens: [{ ...FICHA, x: 825, y: 275 }],
  }
  const { map } = filterMapForPlayer(mapa, 'p1', { p1: ['pirata'] }, 700)
  const leste = map.walls.filter((w) => w.x1 === 900 && w.x2 === 900)
  expect(leste.length, 'a parede leste chega inteira').toBeGreaterThan(0)
  expect(leste.map((w) => w.alturaDaSombra), 'nenhum trecho com a sombra da sala secreta').toEqual(leste.map(() => 0.7))
  const oeste = map.walls.filter((w) => w.x1 === 500 && w.x2 === 500)
  expect(oeste.length, 'a parede oeste chega').toBeGreaterThan(0)
  for (const w of oeste) expect(w, w.id).not.toHaveProperty('janelaDePerto')
  expect(JSON.stringify(map), 'só o recorte dela decide o telhado aberto').not.toContain('tetoAberto')
})

it('a janela por distância segura o olho de longe, deixa passar o de perto, e a luz sempre', () => {
  const janela: Segment[] = [{ x1: 100, y1: 0, x2: 100, y2: 100, soDePerto: 60 }]
  const atras = { x: 150, y: 50 }
  expect(hasLineOfSight({ x: 0, y: 50 }, atras, janela), 'a 100 px').toBe(false)
  expect(hasLineOfSight({ x: 50, y: 50 }, atras, janela), 'a 50 px').toBe(true)
  expect(hasLineOfSight({ x: 0, y: 50 }, atras, janela, 'luz')).toBe(true)
})
