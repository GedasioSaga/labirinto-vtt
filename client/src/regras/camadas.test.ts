import { describe, expect, it } from 'vitest'
import { paredesVisiveis, planoVisivel } from './camadas'
import type { CamadaId, Wall } from '../types/map'

/**
 * A camada oculta no lado do jogador. Caracterizada contra as contas escritas à
 * mão em `player/PlayerView.tsx` (antes: `wallsOnVisibleLayers` e os
 * `hidden.includes('salas' | 'paredes' | 'portas')`).
 */

type Parede = Pick<Wall, 'id' | 'door'>

const parede: Parede = { id: 'p', door: null }
const porta: Parede = { id: 'q', door: { open: false, locked: false, kind: 'normal' } }
const outra: Parede = { id: 'r', door: null }
const walls = [parede, porta, outra]

// 'tokens' e 'livre_x': camadas que não são da planta.
const casos: { hidden: CamadaId[]; salas: boolean; paredes: boolean; portas: boolean; ids: string[] }[] = [
  { hidden: [], salas: true, paredes: true, portas: true, ids: ['p', 'q', 'r'] },
  { hidden: ['salas'], salas: false, paredes: true, portas: true, ids: ['p', 'q', 'r'] },
  { hidden: ['paredes'], salas: true, paredes: false, portas: true, ids: ['q'] },
  { hidden: ['portas'], salas: true, paredes: true, portas: false, ids: ['p', 'r'] },
  { hidden: ['paredes', 'portas'], salas: true, paredes: false, portas: false, ids: [] },
  { hidden: ['salas', 'paredes', 'portas'], salas: false, paredes: false, portas: false, ids: [] },
  { hidden: ['tokens', 'livre_x'], salas: true, paredes: true, portas: true, ids: ['p', 'q', 'r'] },
]

describe('regras/camadas', () => {
  it.each(casos)('oculta $hidden', ({ hidden, salas, paredes, portas, ids }) => {
    expect(planoVisivel(hidden)).toEqual({ salas, paredes, portas })
    expect(paredesVisiveis(walls, hidden).map((w) => w.id)).toEqual(ids)
  })

  it('a mesma referência de cada parede, na ordem', () => {
    expect(paredesVisiveis(walls, ['portas'])[0]).toBe(parede)
    expect(paredesVisiveis(walls, ['paredes'])).toEqual([porta])
  })
})
