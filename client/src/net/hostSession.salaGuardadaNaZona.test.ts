/**
 * A ZONA OCULTA POR CIMA DA MAIOR PARTE de uma sala que guarda o que há nela (secreta, ou casa de teto fechado). A sala
 * saía do mapa do recorte inteira, e o pedaço de fora da zona ficava sem dono: a Ana via o Zeca parado ali e a parede da
 * sala secreta (22/12/2026). O controle é a mesma sala sem a zona, e o quarto comum, onde o Zeca está à vista mesmo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, Token, Wall } from '../types/map'
import { createHostSession } from './hostSession'

const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ficha = (id: string, name: string, x: number): Token => ({ id, characterId: null, name, x, y: 200, size: 1, image: null })
const sala = (extra: Partial<Region>): Region => ({ id: 'r', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' }, points: quadro(600, 100, 1000, 400), ...extra })
/** Só a parede do norte: o oeste aberto deixa a Ana olhar para dentro. */
const norte: Wall = { id: 'w-norte', x1: 600, y1: 100, x2: 1000, y2: 100, blocksLight: true, blocksMove: true, door: null, regionId: 'r' }

/** O que a Ana, à esquerda, recebe do Zeca (22 px para dentro da sala) e da parede dela; `zonaDe` = onde a zona começa. */
function telaDaAna(regiao: Region, zonaDe: number | null) {
  let n = 0
  const mapa: MapData = {
    ...createEmptyMap('m', 'Mapa', 30, 10, 50),
    regions: [regiao],
    walls: [norte],
    concealZones: zonaDe === null ? [] : [{ id: 'z', name: 'Emboscada', points: quadro(zonaDe, 50, 1100, 450), revealed: false }],
    tokens: [ficha('ana', 'Ana', 200), ficha('zeca', 'Zeca', 622)],
  }
  const s = createHostSession({ code: 'ZG12AB', visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const welcome = s.handleMessage('c1', { type: 'join', code: 'ZG12AB', name: 'Ana' }, mapa).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const tela = s.broadcast(mapa).outbound.map((o) => o.msg).find((m) => m.type === 'snapshot')
  if (tela?.type !== 'snapshot') throw new Error('esperava snapshot')
  return { zeca: tela.map.tokens.some((t) => t.id === 'zeca'), paredes: tela.map.walls.length }
}

describe('a zona oculta não abre a sala que ela cobre quase toda', () => {
  it('o Zeca no pedaço de fora da sala secreta ou da casa fechada continua escondido', () => {
    const secreta = sala({ secret: true })
    const casa = sala({ room: { shape: 'rect', name: 'Casa', roof: true } })
    for (const zonaDe of [null, 900, 760, 640]) {
      expect(telaDaAna(secreta, zonaDe), `secreta, zona de ${zonaDe}`).toEqual({ zeca: false, paredes: 0 })
      expect(telaDaAna(casa, zonaDe).zeca, `casa, zona de ${zonaDe}`).toBe(false)
      expect(telaDaAna(sala({}), zonaDe).zeca, `quarto comum, zona de ${zonaDe}`).toBe(true)
    }
  })
})
