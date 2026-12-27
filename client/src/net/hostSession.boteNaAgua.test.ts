/**
 * O BOTE NA ÁGUA (consertos do V3, 26/12/2026): quem desce pisa em terra firme, e o bote não anda na rua. O mestre passa por
 * cima das duas: tira a pessoa assim mesmo, arrasta o bote para onde quiser e tem a chave "Só anda na água".
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { usaCampoDoFormato14 } from '../lib/doMapFile/formato14'
import { useMapStore } from '../stores/mapStore'
import type { Agua, MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

const G = 50
const CODIGO = 'BOTE11'
const BOTE: Prop = { id: 'bote', src: '', x: 10.5 * G, y: 18.5 * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'bote' }
/** O rio ocupa da casa 10 à 20 na vertical, a largura inteira do mapa; ao sul dele, a rua. */
const RIO: Agua = { id: 'rio', tipo: 'lago', reto: true, barra: true, cor: '#2f7f8f', pontos: [{ x: 0, y: 10 * G }, { x: 30 * G, y: 10 * G }, { x: 30 * G, y: 20 * G }, { x: 0, y: 20 * G }] }
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, playerCharacter: true })
const PONTE: Prop = { id: 'ponte', src: '', x: 20.5 * G, y: 15 * G, width: 12 * G, height: 2 * G, rotation: 90, linkedMapPath: null, mobilia: 'ponte' }

describe('o bote na água', () => {
  let s: HostSession
  let agora = 0
  const mapa = (): MapData => useMapStore.getState().map
  const bote = (): Token | undefined => mapa().tokens.find((t) => t.corpo !== undefined)
  const ana = (): Token | undefined => mapa().tokens.find((t) => t.id === 'ana')
  const manda = (msg: Record<string, unknown>) => {
    agora += 1000
    const r = s.handleMessage('c1', JSON.stringify(msg), mapa())
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)
    return r.outbound[0]?.msg
  }
  const rema = (x: number, y: number) => manda({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G })
  const desce = () => manda({ type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })

  /** A Ana já a bordo do bote, com ele em (10,5; 18,5): a uma casa e meia da rua. */
  function abrir(extra: Partial<MapData> = {}): void {
    let n = 0
    useMapStore.getState().loadMap({ ...createEmptyMap('m', 'Cais', 30, 30, G), offFloor: 'free', aguas: [RIO], props: [BOTE, PONTE], tokens: [ficha('ana', 10.5, 20.5)], ...extra })
    s = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => agora, randomId: () => `id-${(n += 1)}` })
    const welcome = s.handleMessage('c1', { type: 'join', code: CODIGO, name: 'c1' }, mapa()).outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'ana')
    useMapStore.getState().virarVeiculo(BOTE.id)
    manda({ type: 'vehicle.board', reqId: 'v', tokenId: 'ana', vehicleId: bote()?.id ?? '' })
    expect(ana(), 'subiu').toMatchObject({ x: 10.5 * G, y: 18.5 * G })
  }

  beforeEach(() => abrir())

  it('descer perto da margem pisa em terra; no meio do rio ela segue a bordo e lê por quê, e o mestre a tira assim mesmo', () => {
    expect(desce()).toBeUndefined()
    expect(ana()?.y).toBe(20.5 * G)

    abrir()
    expect(rema(10.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
    expect(desce()).toEqual({ type: 'vehicle.rejected', reason: 'sem_saida' })
    expect(bote()?.veiculo?.passageiros).toEqual(['ana'])
    useMapStore.getState().setVehiclePassenger(bote()?.id ?? '', 'ana', false)
    expect(bote()?.veiculo?.passageiros).toBeUndefined()
    expect(ana(), 'ao lado do bote, na água').not.toMatchObject({ x: 10.5 * G, y: 14.5 * G })
  })

  it('o bote nasce preso à água: encosta na margem, passa por baixo da ponte e não entra na rua', () => {
    expect(rema(10.5, 19.5), 'a última casa de água').toMatchObject({ type: 'token.move.accepted' })
    expect(rema(10.5, 24.5)).toMatchObject({ type: 'token.move.rejected', reason: 'fora_da_agua' })
    expect(bote()).toMatchObject({ x: 10.5 * G, y: 19.5 * G })
    expect(rema(12.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
    expect(rema(20.5, 14.5), 'embaixo da ponte').toMatchObject({ type: 'token.move.accepted' })
    expect(rema(26.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
  })

  it('o mestre arrasta para a terra, de onde ele volta para a água; a chave solta; sem água no mapa ele anda', () => {
    const id = bote()?.id ?? ''
    useMapStore.getState().setTokenPosition(id, 10.5 * G, 23.5 * G)
    expect(ana(), 'foi junto').toMatchObject({ x: 10.5 * G, y: 23.5 * G })
    expect(rema(14.5, 23.5)).toMatchObject({ type: 'token.move.rejected', reason: 'fora_da_agua' })
    expect(rema(10.5, 18.5), 'de volta à água').toMatchObject({ type: 'token.move.accepted' })

    expect(usaCampoDoFormato14(mapa())).toBe(true)
    expect(deserializeMap(serializeMap(mapa())).tokens).toEqual(mapa().tokens)
    useMapStore.getState().prenderNaAgua(id, false)
    expect(bote()?.veiculo).not.toHaveProperty('soNaAgua')
    expect(rema(10.5, 24.5), 'solto').toMatchObject({ type: 'token.move.accepted' })

    abrir({ aguas: [] })
    expect(rema(10.5, 24.5), 'a água é só desenho').toMatchObject({ type: 'token.move.accepted' })
  })
})
