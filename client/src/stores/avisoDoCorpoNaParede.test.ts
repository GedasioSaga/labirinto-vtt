import { beforeEach, describe, expect, it } from 'vitest'
import { planGather } from '../lib/gatherParty'
import { createEmptyMap } from '../lib/mapFactory'
import type { PartyMember } from '../lib/party'
import type { MapData, Token, Wall } from '../types/map'
import { avisarCorpoNaParede } from './avisoDoCorpoNaParede'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

const PINO = { x: 525, y: 275 }
const OGRO: Token = { id: 'ogro', characterId: null, name: 'Ogro', x: 125, y: 125, size: 3, image: null }
const membro: PartyMember = { playerId: 'p1', name: 'Ana', connected: true, sceneId: null, sceneName: null, travelPending: false, mochila: [], token: { id: OGRO.id, color: '#3cff00', x: OGRO.x, y: OGRO.y } }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const mapa = (walls: Wall[]): MapData => ({ ...createEmptyMap('map_teste', 'Teste', 20, 12, 50), tokens: [OGRO], walls })

/** Onde o Ogro senta no mapa do mestre, com `naTela` sendo as paredes que a dona dele vê. */
function sentar(doMestre: MapData, naTela: Wall[]): { x: number; y: number } {
  const plano = planGather([membro], { open: { sceneId: null, name: 'Teste', map: doMestre }, background: [] }, PINO, () => ({ mapa: mapa(naTela), cortada: () => false }))
  const [move] = plano.moves
  if (move === undefined) throw new Error('o Ogro não veio')
  useMapStore.setState({ map: { ...doMestre, tokens: [{ ...OGRO, x: move.x, y: move.y }] } })
  return { x: move.x, y: move.y }
}

const avisos = (): string[] => useToastStore.getState().toasts.map((toast) => toast.text)

describe('ficha grande que não coube inteira (29/12/2026)', () => {
  beforeEach(() => useToastStore.setState({ toasts: [] }))

  it('a parede que a jogadora não vê não desvia a ficha dela; quem lê o aviso é o mestre, e só quando ficou mesmo na parede', () => {
    const livre = sentar(mapa([]), [])
    avisarCorpoNaParede(null, [OGRO.id])
    expect(avisos()).toEqual([])

    // Uma parede bem no meio de onde ela senta, que só o mestre tem: a casa é a mesma, senão o desvio contaria que há algo ali.
    const naSala = [parede('segredo', livre.x + 40, 0, livre.x + 40, 600)]
    expect(sentar(mapa(naSala), [])).toEqual(livre)
    avisarCorpoNaParede(null, [OGRO.id])
    expect(avisos()).toEqual(['Ogro não cabe inteiro ali e ficou por cima de uma parede.'])

    // Quarto de 2 casas de lado: não há onde o corpo caiba. Ela vem assim mesmo, e o mestre é avisado.
    useToastStore.setState({ toasts: [] })
    const quarto = [parede('n', 450, 200, 600, 200), parede('l', 600, 200, 600, 300), parede('s', 600, 300, 450, 300), parede('o', 450, 300, 450, 200)]
    sentar(mapa(quarto), quarto)
    avisarCorpoNaParede(null, [OGRO.id])
    expect(avisos()).toHaveLength(1)
  })
})
