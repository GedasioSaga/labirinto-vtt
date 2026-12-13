/**
 * FORMA DA FICHA SEM DONO (0.6.39): a ficha do colega com outro nome saía com a foto da forma ligada (o Gear, a forma
 * Zoan) ou do retrato da ficha de personagem, a mesma foto que a Ana já viu no Kael: estava dito quem é o "Mercador". O
 * NPC com nome público continua mostrando a forma dele, que o mestre ligou para ser vista.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Token } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const FORMAS = new Map([['do-bruno', 'data:image/webp;base64,Zm9ybWE=']])
const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 100, size: 1, image: null, ...extra })

/** A foto da forma que a Ana recebe na ficha ao lado dela; `dono` ausente = NPC do mestre. */
function fotoQueChega(extra: Partial<Token>, dono?: string): string | undefined {
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 10, 40), tokens: [ficha('da-ana', 100), ficha('do-bruno', 160, extra)] }
  const posse: Record<string, string[]> = { ana: ['da-ana'], ...(dono === undefined ? {} : { [dono]: ['do-bruno'] }) }
  const nada = undefined
  const vista = filterMapForPlayer(map, 'ana', posse, 700, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada, nada, FORMAS)
  const recebida = vista.map.tokens.find((t) => t.id === 'do-bruno')
  expect(recebida).toBeDefined()
  return recebida?.fotoDaForma
}

describe('a foto da forma da ficha de um colega', () => {
  it('com outro nome, ou sem nome, não sai; de rosto, sai; no NPC com nome público, sai', () => {
    expect(fotoQueChega({ publicName: 'Mercador' }, 'bruno')).toBeUndefined()
    expect(fotoQueChega({ publicName: '' }, 'bruno')).toBeUndefined()
    expect(fotoQueChega({}, 'bruno')).toBe(FORMAS.get('do-bruno'))
    expect(fotoQueChega({ publicName: 'Mercador' })).toBe(FORMAS.get('do-bruno'))
  })
})
