/**
 * OS MORADORES NO RECORTE DA JOGADORA (26/12/2026): chega só o ponto de quem ela vê, no piso dela, e se está deitado.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import { sala } from '../perigoPlanta.fixture'
import type { Figurante } from '../vida/tipos'
import { GENTE_A_VISTA_MAX, genteParaJogador, SEM_NUMEROS } from './genteParaJogador'
import { filterMapForPlayer } from '../fogFilter'

const G = 50
const morador = (id: number, x: number, y: number, extra: Partial<NonNullable<Figurante['morador']>> = {}): Figurante => ({
  id, area: 'casa:casa-1', x, y, ang: -Math.PI / 2, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0,
  morador: { casa: 'casa-1', n: id, piso: 0, cama: `cama-${id}#0`, meta: 'cama', fase: 'dorme', desde: 0, trecho: null, ...extra },
})
const mapa = { ...createEmptyMap('m', 'Vila', 40, 40, G), regions: [sala('r', 'Casa', 0, 0, 1000, 1000)], moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'r' }, moradores: 5 }], lojas: [{ id: 'loja-1', lugar: { sala: 'r' } }] } }
const CAIXA = [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 500 }, { x: 0, y: 500 }]
const recorte = (gente: Figurante[], piso = 0) => genteParaJogador({ gente, mapa, piso, vista: { vision: [CAIXA], roofs: [], closedSecretRooms: [] }, zonaReveladaAEla: () => false, numeros: SEM_NUMEROS, sortear: () => 0.3 })

describe('os moradores no recorte da jogadora', () => {
  it('vê quem está à vista no piso dela, deitado se dorme; o do andar de cima e o de fora da vista não chegam', () => {
    const { lista, deitados } = recorte([morador(1, 100, 100), morador(2, 200, 200, { fase: 'anda' }), morador(3, 300, 300, { piso: 1 }), morador(4, 800, 800)])
    expect(lista).toHaveLength(2)
    expect(deitados).toEqual([lista.find((f) => f[1] === 32)?.[0]])
    // A cabeça para cima: três quartos de volta no fio.
    expect(lista.find((f) => f[1] === 32)?.[3]).toBe(48)
    expect(recorte([morador(3, 300, 300, { piso: 1 })], 1).lista).toHaveLength(1)
    // Nada da casa, da cama nem do motivo.
    expect(JSON.stringify({ lista, deitados })).not.toMatch(/casa|cama|loja/)
    // A cidade inteira na praça: a lista para no teto do leitor da página.
    expect(recorte(Array.from({ length: 300 }, (_, i) => morador(i + 10, 100 + i, 100))).lista).toHaveLength(GENTE_A_VISTA_MAX)
  })

  it('o mapa que sai para o jogador não tem quem mora onde', () => {
    const texto = JSON.stringify(filterMapForPlayer({ ...mapa, tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null }] }, 'p1', { ana: ['p1'] }, 500))
    expect(texto).not.toContain('moradia')
    expect(texto).not.toContain('loja-1')
  })
})
