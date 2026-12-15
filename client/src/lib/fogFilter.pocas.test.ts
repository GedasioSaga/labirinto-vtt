/**
 * POÇAS no recorte do jogador (`lib/nevoa/pocasParaJogador.ts`): o mestre pôs
 * poças perto da ficha, longe (na névoa), numa sala secreta, numa zona oculta,
 * no outro piso e uma marcada "Oculta para jogadores". Sai só a que ele
 * conhece, e dela só o desenho: nem o id do mestre, nem os efeitos.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token } from '../types/map'
import type { Poca } from '../types/mapa/pocas'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'

const RAIO = 300
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 100, y: 100, size: 1, image: null }
const POSSE = { p1: ['ana'] }

const poca = (id: string, x: number, y: number, extra: Partial<Poca> = {}): Poca => ({ id, x, y, raio: 1, liquido: 'oleo', ...extra })

const SALA_SECRETA: Region = {
  id: 'cofre',
  tag: 'region',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  secret: true,
  room: { shape: 'rect', name: 'Cofre' },
  points: [
    { x: 150, y: 150 },
    { x: 250, y: 150 },
    { x: 250, y: 250 },
    { x: 150, y: 250 },
  ],
}

function cena(pocas: Poca[]): MapData {
  return { ...createEmptyMap('m-poca', 'Mundo', 40, 10, 50), tokens: [ANA], regions: [SALA_SECRETA], pocas }
}

describe('Poças no recorte do jogador', () => {
  it('sai a poça que ele conhece, só com o desenho; a da névoa não viaja', () => {
    const efeitos = { avisaAoPisar: true, dano: { ligado: true, valor: 7 } }
    const view = filterMapForPlayer(cena([poca('poca-do-mestre', 130, 110, { cor: '#123456', efeitos }), poca('longe', 1800, 100)]), 'p1', POSSE, RAIO)
    expect(view.map.pocas).toEqual([{ id: 'poca-1', x: 130, y: 110, raio: 1, liquido: 'oleo', cor: '#123456' }])
    const texto = JSON.stringify(view.map)
    expect(texto).not.toContain('poca-do-mestre')
    expect(texto).not.toContain('efeitos')
    expect(texto).not.toContain('1800')
  })

  it('a oculta para jogadores, a da sala secreta, a da zona oculta e a do outro piso não chegam', () => {
    const escondidas = [
      poca('oculta', 120, 90, { secret: true }),
      poca('no-cofre', 200, 200),
      poca('na-zona', 60, 140),
      poca('em-cima', 110, 120, { piso: 1 }),
    ]
    const comZona: MapData = {
      ...cena(escondidas),
      concealZones: [{ id: 'z', name: 'Mata', revealed: false, points: [{ x: 40, y: 120 }, { x: 90, y: 120 }, { x: 90, y: 170 }, { x: 40, y: 170 }] }],
    }
    const view = filterMapForPlayer(comZona, 'p1', POSSE, RAIO)
    expect(view.map.pocas).toBeUndefined()
    const texto = JSON.stringify(view.map)
    for (const id of ['oculta', 'no-cofre', 'na-zona', 'em-cima']) expect(texto).not.toContain(id)
  })
})
