/**
 * PLATAFORMAS no recorte do jogador (mecânica 3b, `lib/nevoa/plataformasParaJogador.ts`): o mestre pôs um elevador
 * perto da ficha, um poço (a plataforma parada noutro piso), uma numa sala secreta fechada, uma marcada "Oculta para
 * jogadores", uma só de outros pisos e uma longe, na névoa. Sai só o elevador e o poço que ela vê, e deles só o
 * desenho: nem a lista do mestre, nem o piso em que ela está, nem o id do mestre. As paradas, só do que ela pode usar
 * e em que está encostada.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token } from '../types/map'
import type { Plataforma } from '../types/mapa/plataformas'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'

const RAIO = 300
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 100, y: 100, size: 1, image: null }
const POSSE = { p1: ['ana'] }

const plataforma = (id: string, x: number, y: number, extra: Partial<Plataforma> = {}): Plataforma => ({
  id,
  x,
  y,
  largura: 100,
  altura: 100,
  paradas: [0, 1],
  atual: 0,
  segundos: 3,
  aparencia: 'madeira',
  sala: 'sala-do-mestre',
  ...extra,
})

const COFRE: Region = {
  id: 'cofre',
  tag: 'region',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  secret: true,
  room: { shape: 'rect', name: 'Cofre' },
  points: [
    { x: 300, y: 40 },
    { x: 420, y: 40 },
    { x: 420, y: 160 },
    { x: 300, y: 160 },
  ],
}

describe('Plataformas no recorte do jogador', () => {
  it('sai o elevador e o poço que ela vê, só o desenho; o secreto, o oculto, o de outros pisos e o da névoa não chegam', () => {
    const plataformas = [
      plataforma('elevador-do-mestre', 150, 50, { paradas: [0, 1, 2], jogadorChama: true }),
      plataforma('poco-do-mestre', 150, 200, { atual: 1, aparencia: 'metal' }),
      plataforma('no-cofre', 310, 50),
      plataforma('secreta-do-mestre', 0, 200, { secret: true }),
      plataforma('la-em-cima', 20, 300, { paradas: [1, 2], atual: 1 }),
      plataforma('longe-do-mestre', 1800, 50),
    ]
    const cena: MapData = { ...createEmptyMap('m-plat', 'Mundo', 40, 10, 50), tokens: [ANA], regions: [COFRE], plataformas }
    const view = filterMapForPlayer(cena, 'p1', POSSE, RAIO)
    expect(view.map.plataformas, 'a lista do mestre nunca vai').toBeUndefined()
    expect(view.map.plataformasVistas).toEqual([
      { id: 'plataforma-1', x: 150, y: 50, largura: 100, altura: 100, aparencia: 'madeira', estado: 'aqui', sobe: true, chama: [0, 1, 2] },
      { id: 'plataforma-2', x: 150, y: 200, largura: 100, altura: 100, aparencia: 'metal', estado: 'vao' },
    ])
    const texto = JSON.stringify(view.map)
    for (const segredo of ['elevador-do-mestre', 'poco-do-mestre', 'no-cofre', 'secreta-do-mestre', 'la-em-cima', 'longe-do-mestre', 'paradas', 'atual', 'sala-do-mestre', 'segundos', 'jogadorChama', '1800']) {
      expect(texto, `"${segredo}" não chega à jogadora`).not.toContain(segredo)
    }
  })
})
