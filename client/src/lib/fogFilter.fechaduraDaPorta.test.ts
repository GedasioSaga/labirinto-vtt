import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import type { DoorState, MapData, Wall } from '../types/map'

/**
 * FECHADURA DA PORTA no recorte do jogador (docs/design/fechaduras/PLANO.md):
 * vai só enquanto a porta está trancada, e sem o segredo (senha, trava, erros,
 * onde está a peça). É o que dá o "Tentar abrir" na tela dele. (A fechadura
 * com segredo do PINO é outra coisa: `fogFilter.fechadura.test.ts`.)
 */
function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function corredor(door: DoorState): MapData {
  return {
    ...createEmptyMap('m', 'Corredor', 1000, 1000, 50),
    walls: [parede('n1', 0, 500, 450, 500), parede('pn', 450, 500, 500, 500, { door }), parede('n2', 500, 500, 1000, 500)],
    tokens: [{ id: 't', characterId: null, name: 'Gabi', x: 475, y: 540, size: 1, image: null }],
  }
}

const portaDoRecorte = (map: MapData) => map.walls.find((w) => w.id === 'pn')?.door

describe('fogFilter: fechadura da porta', () => {
  it('trancada: a fechadura vai, sem a senha, a trava, os erros e o lugar da peça', () => {
    const fechadura = { tipo: 'senha' as const, dificuldade: 'dificil' as const, senha: '0451', dica: 'O código da porta', travaApos: 3, erros: 2 }
    const view = filterMapForPlayer(corredor({ open: false, locked: true, kind: 'normal', fechadura }), 'p', { p: ['t'] }, 400)
    expect(portaDoRecorte(view.map)).toEqual({ open: false, locked: false, kind: 'normal', fechadura: { tipo: 'senha', dificuldade: 'dificil', dica: 'O código da porta' } })
    expect(JSON.stringify(view.map)).not.toContain('0451')
  })

  it('destrancada: a fechadura não vai (aberta ou fechada)', () => {
    const fechadura = { tipo: 'mecanismo' as const, dificuldade: 'normal' as const, peca: 'Engrenagem', ondeEstaAPeca: 'No poço' }
    for (const open of [true, false]) {
      const view = filterMapForPlayer(corredor({ open, locked: false, kind: 'normal', fechadura }), 'p', { p: ['t'] }, 400)
      expect(portaDoRecorte(view.map)).toEqual({ open, locked: false, kind: 'normal' })
    }
  })
})
