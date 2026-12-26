/**
 * O OBJETO QUE VIRA VEÍCULO NA MESA (V3, 26/12/2026): o mestre converte o carro que já está no mapa, a jogadora sobe e dirige.
 * Cobre o pedido (o desenho vira para onde anda, o corpo inteiro bate na parede) e o que passa no fio: só a arte e as medidas.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Prop, Token, Wall } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

const G = 50
const CODIGO = 'CARRO1'
const CARRO: Prop = { id: 'id-so-do-mestre', src: '', x: 10 * G, y: 10 * G, width: 3.5 * G, height: 1.7 * G, linkedMapPath: null, mobilia: 'carroModerno', locked: true }
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, playerCharacter: true })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: false, door: null })

/** Embaixo do carro, uma parede baixa com um vão de uma casa: a pessoa passa, o carro não. */
const estrada = (): MapData => ({
  ...createEmptyMap('m', 'Estrada', 30, 30, G),
  props: [CARRO],
  walls: [parede('a', 0, 16, 9.5, 16), parede('b', 10.5, 16, 30, 16)],
  tokens: [ficha('ana', 10, 11.5), ficha('beto', 15, 10)],
})

describe('o carro do mapa na mesa', () => {
  let s: HostSession
  let agora = 0
  const mapa = (): MapData => useMapStore.getState().map
  const carro = (): Token | undefined => mapa().tokens.find((t) => t.corpo !== undefined)
  const manda = (clientId: string, msg: Record<string, unknown>) => {
    agora += 1000
    const r = s.handleMessage(clientId, JSON.stringify(msg), mapa())
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)
    return r.outbound[0]?.msg
  }
  /** O carro na tela de uma jogadora agora: `null` = ela não o recebe. */
  const naTelaDe = (clientId: string): Token | null => {
    for (const { clientId: para, msg } of s.broadcast(mapa()).outbound) if (para === clientId && msg.type === 'snapshot') ultima.set(clientId, msg.map.tokens)
    return ultima.get(clientId)?.find((t) => t.corpo !== undefined) ?? null
  }
  const ultima = new Map<string, readonly Token[]>()

  function abrir(visao: number): void {
    let n = 0
    ultima.clear()
    useMapStore.getState().loadMap(estrada())
    s = createHostSession({ code: CODIGO, visionRadius: visao, now: () => agora, randomId: () => `id-${(n += 1)}` })
    for (const [clientId, token] of [['c1', 'ana'], ['c2', 'beto']] as const) {
      const welcome = s.handleMessage(clientId, { type: 'join', code: CODIGO, name: clientId }, mapa()).outbound.find((o) => o.msg.type === 'welcome')?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, token)
    }
  }

  beforeEach(() => abrir(2000))

  it('vira, ela sobe e dirige: o desenho aponta para onde anda, o vão estreito segura, e a volta devolve o objeto', () => {
    const antes = mapa()
    expect(useMapStore.getState().virarVeiculo(CARRO.id)).toBeNull()
    const id = carro()?.id ?? ''
    manda('c1', { type: 'vehicle.board', reqId: 'v1', tokenId: 'ana', vehicleId: id })
    expect(mapa().tokens.find((t) => t.id === 'ana')).toMatchObject({ x: 10 * G, y: 10 * G })

    expect(manda('c1', { type: 'token.move', reqId: 'a', tokenId: 'ana', x: 10 * G, y: 13 * G })).toMatchObject({ type: 'token.move.accepted', x: 10 * G, y: 13 * G })
    expect(carro()).toMatchObject({ x: 10 * G, y: 13 * G, rotation: 180 })
    expect(manda('c1', { type: 'token.move', reqId: 'b', tokenId: 'ana', x: 10 * G, y: 19 * G })).toMatchObject({ type: 'token.move.rejected', reason: 'wall' })
    expect(manda('c1', { type: 'token.move', reqId: 'c', tokenId: 'ana', x: 5 * G, y: 13 * G })).toMatchObject({ type: 'token.move.accepted' })
    expect(carro()?.rotation).toBe(270)

    // No arquivo ele volta igual, com o objeto dentro.
    expect(deserializeMap(serializeMap(mapa())).tokens).toEqual(mapa().tokens)

    expect(useMapStore.getState().virarObjeto(id)).toBeNull()
    expect(mapa().props).toEqual([{ ...CARRO, x: 5 * G, y: 13 * G, rotation: 180 }])
    useMapStore.getState().undo()
    useMapStore.getState().undo()
    expect(mapa().tokens.some((t) => t.corpo !== undefined)).toBe(false)
    expect(mapa().props).toEqual(antes.props)
  })

  it('quem não enxerga nenhum pedaço dele não o recebe; quem vê o para-choque recebe a arte e as medidas, sem o que é do mestre', () => {
    abrir(3.9 * G)
    useMapStore.getState().virarVeiculo(CARRO.id)
    const id = carro()?.id ?? ''
    // O meio está a 5 casas do Beto; o para-choque, a 3,25.
    const visto = naTelaDe('c2')
    expect(visto?.corpo?.objeto).toMatchObject({ mobilia: 'carroModerno', width: 3.5 * G, id: '' })
    expect(JSON.stringify(visto)).not.toContain(CARRO.id)
    expect(visto?.corpo).not.toHaveProperty('ordem')
    // Virado para baixo, no mesmo lugar, a lateral fica a 4,15 casas: some.
    useMapStore.getState().updateToken(id, { rotation: 180 })
    expect(naTelaDe('c2')).toBeNull()
  })
})
