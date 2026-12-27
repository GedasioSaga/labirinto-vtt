/**
 * O BOTE NA ÁGUA (consertos do V3, 26/12/2026): quem desce pisa em terra firme, e o bote não anda na rua. O mestre passa por
 * cima das duas: tira a pessoa assim mesmo, arrasta o bote para onde quiser e tem a chave "Só anda na água".
 * F1 (26/12/2026): o arrasto leva a trilha, o bote para na margem em vez de voltar tudo, e a água desenhada sem "Barra a
 * passagem" também é água para quem desce.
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
    // Como na mesa: a tela dela é a do último mapa.
    s.broadcast(mapa())
    const r = s.handleMessage('c1', JSON.stringify(msg), mapa())
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    return r.outbound[0]?.msg
  }
  const rema = (x: number, y: number) => manda({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G })
  /** O arrasto da mão dela, em linha reta para baixo ou para cima: as poses do bote, de meia em meia casa. */
  const arrasta = (y: number, trilha: unknown = undefined) => {
    const { x: x0, y: y0, rotation = 0 } = bote() ?? { x: 0, y: 0 }
    const poses = Math.round(Math.abs(y * G - y0) / (G / 2))
    const reta = Array.from({ length: poses + 1 }, (_, i) => [x0, y0 + ((y * G - y0) * i) / poses, i === 0 ? rotation : 180])
    return manda({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x0, y: y * G, trilha: trilha ?? reta })
  }
  const desce = () => manda({ type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })

  /** A Ana já a bordo do bote, com ele em (10,5; 18,5): a uma casa e meia da rua. */
  function abrir(extra: Partial<MapData> = {}, visionRadius = 2000): void {
    let n = 0
    useMapStore.getState().loadMap({ ...createEmptyMap('m', 'Cais', 30, 30, G), offFloor: 'free', aguas: [RIO], props: [BOTE, PONTE], tokens: [ficha('ana', 10.5, 20.5)], ...extra })
    s = createHostSession({ code: CODIGO, visionRadius, now: () => agora, randomId: () => `id-${(n += 1)}` })
    const welcome = s.handleMessage('c1', { type: 'join', code: CODIGO, name: 'c1' }, mapa()).outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'ana')
    useMapStore.getState().virarVeiculo(BOTE.id)
    // No escuro e na zona oculta ela não vê o bote para subir: o mestre a põe nele.
    if (visionRadius < 2000 || extra.concealZones !== undefined) useMapStore.getState().setVehiclePassenger(bote()?.id ?? '', 'ana', true)
    else manda({ type: 'vehicle.board', reqId: 'v', tokenId: 'ana', vehicleId: bote()?.id ?? '' })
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

  it('no rio que não barra a passagem ela desce em terra se há terra perto, e na água rasa só no meio dele', () => {
    const raso: Partial<MapData> = { aguas: [{ ...RIO, barra: undefined }] }
    abrir(raso)
    expect(desce()).toBeUndefined()
    expect((ana()?.y ?? 0) / G, 'na rua').toBeGreaterThan(20)

    abrir(raso)
    expect(rema(10.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
    expect(desce(), 'dá pé').toBeUndefined()
    expect(bote()?.veiculo?.passageiros).toBeUndefined()
  })

  it('o arrasto pela margem para na água, com o rumo que ele tinha ali; a trilha torta vale como o passo reto', () => {
    const parou = arrasta(24.5)
    expect(parou).toMatchObject({ type: 'token.move.accepted', x: 10.5 * G, rumo: 180, parou: 'fora_da_agua' })
    expect(bote()).toMatchObject({ x: 10.5 * G, rotation: 180 })
    expect((bote()?.y ?? 0) / G, 'encostado na margem').toBeGreaterThan(19)
    expect((bote()?.y ?? 0) / G).toBeLessThan(20.5)
    expect(ana()).toMatchObject({ x: bote()?.x, y: bote()?.y })

    for (const torta of ['x', [], [[1, 2, 3]], [[1, 2, 3], [1, null, 3]], [[1, 2, 3], [1, 2, 400]], Array.from({ length: 601 }, () => [1, 2, 3])]) {
      expect(arrasta(24.5, torta)).toMatchObject({ type: 'token.move.rejected', reason: 'fora_da_agua' })
    }
    const id = bote()?.id ?? ''
    useMapStore.getState().updateToken(id, { locked: true })
    expect(arrasta(14.5), 'segurado pelo mestre').toMatchObject({ type: 'token.move.rejected', reason: 'locked' })
  })

  it('o bote nasce preso à água: encosta na margem, passa por baixo da ponte e não entra na rua', () => {
    expect(rema(10.5, 19.5), 'a última casa de água').toMatchObject({ type: 'token.move.accepted' })
    expect(rema(10.5, 24.5)).toMatchObject({ type: 'token.move.rejected', reason: 'fora_da_agua' })
    expect(bote()).toMatchObject({ x: 10.5 * G, y: 19.5 * G })
    expect(rema(12.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
    expect(rema(20.5, 14.5), 'embaixo da ponte').toMatchObject({ type: 'token.move.accepted' })
    expect(rema(26.5, 14.5)).toMatchObject({ type: 'token.move.accepted' })
  })

  it('segredo: a água e o abismo que ela não conhece não mudam onde o bote para nem onde ela desce', () => {
    /** Da casa `y0` à `y1`, de lado a lado. */
    const faixa = (y0: number, y1: number) => [{ x: 0, y: y0 * G }, { x: 30 * G, y: y0 * G }, { x: 30 * G, y: y1 * G }, { x: 0, y: y1 * G }]
    const zona = (y0: number, y1: number) => [{ id: 'z', name: 'Emboscada', points: faixa(y0, y1), revealed: false }]
    const lagoa = (barra: true | undefined): Agua => ({ ...RIO, id: 'lagoa', barra, pontos: faixa(20, 24) })
    /** O que ela lê e onde tudo fica: o passo reto para a rua, o arrasto para a rua e o "Descer". */
    const respostas = (extra: Partial<MapData>) => {
      abrir(extra)
      const pousou = () => ({ bote: { x: bote()?.x, y: bote()?.y }, ana: { x: ana()?.x, y: ana()?.y } })
      return [rema(10.5, 22.5), pousou(), arrasta(22.5), pousou(), desce(), pousou()]
    }
    const semNada = respostas({})
    expect(semNada[0]).toMatchObject({ reason: 'fora_da_agua' })
    expect(respostas({ concealZones: zona(20, 24) }), 'só a zona').toEqual(semNada)
    expect(respostas({ aguas: [RIO, lagoa(undefined)], concealZones: zona(20, 24) }), 'lagoa rasa').toEqual(semNada)
    expect(respostas({ aguas: [RIO, lagoa(true)], concealZones: zona(20, 24) }), 'lagoa que barra').toEqual(semNada)
    expect(respostas({ abismos: [{ id: 'poco', pontos: faixa(20.1, 23).map((p) => ({ x: Math.min(29 * G, Math.max(G, p.x)), y: p.y })) }], concealZones: zona(20, 24) }), 'abismo').toEqual(semNada)
    // A água inteira escondida é como a que não existe: o piso fica sem água, e o bote anda.
    expect(respostas({ versaoDasCamadas: 2, ocultasDoJogador: ['chao'] }), 'a camada Chão').toEqual(respostas({ aguas: [] }))
    expect(respostas({ concealZones: zona(9, 21) }), 'o rio inteiro na zona').toEqual(respostas({ aguas: [] }))
  })

  it('segredo: no escuro, a margem e a água que barra respondem como a parede; à vista, dizem o que são', () => {
    const aoRemar = (raio: number, y: number, extra: Partial<MapData> = {}) => {
      abrir(extra, raio)
      return rema(10.5, y)
    }
    expect(aoRemar(2000, 24.5)).toMatchObject({ reason: 'fora_da_agua' })
    expect(aoRemar(40, 24.5)).toMatchObject({ reason: 'wall' })

    /** O arrasto que já começa barrado: a primeira pose não vale. */
    const encostado = (raio: number, extra: Partial<MapData> = {}, solto = false) => {
      abrir(extra, raio)
      // Sem "Só anda na água" e sem nadar, a água que barra o segura.
      if (solto) useMapStore.getState().prenderNaAgua(bote()?.id ?? '', false)
      if (solto) useMapStore.getState().mudarMovimentoDaFicha(bote()?.id ?? '', { jeito: undefined })
      expect(arrasta(24.5)).toMatchObject({ type: 'token.move.accepted' })
      return arrasta(24.5)
    }
    expect(encostado(2000)).toMatchObject({ reason: 'fora_da_agua' })
    expect(encostado(10)).toMatchObject({ reason: 'wall' })
    const lago: Agua = { ...RIO, id: 'lago', pontos: RIO.pontos.map((p) => ({ x: p.x, y: p.y + 12.2 * G })) }
    expect(encostado(2000, { aguas: [RIO, lago] }, true)).toMatchObject({ reason: 'agua' })
    expect(encostado(10, { aguas: [RIO, lago] }, true)).toMatchObject({ reason: 'wall' })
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
