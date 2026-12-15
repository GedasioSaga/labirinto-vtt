/**
 * COMPORTA QUE CORTA A ÁGUA (pedido de 14/12/2026). Geometria (px de mundo, grade 40, cena livre, sem Chão nem
 * parede): o rio reto de (40, 400) a (840, 400), 2 casas de largura, correndo para a direita; a comporta deitada
 * de través no meio dele, em (440, 400). Rio abaixo é x > 440.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Prop, RegionPoint, Token } from '../../types/map'
import { filterMapForPlayer } from '../fogFilter'
import { deserializeMap, serializeMap } from '../mapFile'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove } from '../moveValidation'
import { corteDoRio, noTrechoSeco, noTrechoSecoDoRecorte, sNoRio } from './comporta'
import { pontoNoRecorte } from './regra'

const GRADE = 40
const POSSE = { p1: ['heroi'] }
const RIO: Agua = { id: 'rio', tipo: 'rio', pontos: [{ x: 40, y: 400 }, { x: 440, y: 400 }, { x: 840, y: 400 }], cor: '#2f7f8f', largura: 2, barra: true }
const comporta = (extra: Partial<Prop> = {}): Prop => ({ id: 'comporta', src: '', x: 440, y: 400, width: 40, height: 80, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 }, ...extra })
const heroiEm = (x: number, y: number): Token => ({ id: 'heroi', characterId: null, name: 'heroi', x, y, size: 1, image: null })
const cena = (props: Prop[], heroi: Token = heroiEm(600, 300), extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'M', 25, 25, GRADE), offFloor: 'free', tokens: [heroi], aguas: [RIO], props, ...extra })
const andar = (map: MapData, para: RegionPoint) => validateTokenMove(map, { playerId: 'p1', tokenId: 'heroi', x: para.x, y: para.y }, POSSE)

describe('comporta: o rio seco (a regra)', () => {
  it('fechada no meio do rio: da comporta até a foz seca; acima dela, a água fica', () => {
    const corte = corteDoRio(RIO, [comporta()], GRADE)
    expect(corte?.s).toBeCloseTo(400, 0)
    expect(noTrechoSeco(RIO, corte, GRADE, 600, 400)).toBe(true)
    expect(noTrechoSeco(RIO, corte, GRADE, 800, 410)).toBe(true)
    expect(noTrechoSeco(RIO, corte, GRADE, 300, 400)).toBe(false)
  })

  it('aberta, com o "Corta a água" desligado, fora do rio ou num lago: nada muda; duas fechadas, vale a de mais acima', () => {
    expect(corteDoRio(RIO, [comporta({ mobiliaVersao: 'aberta' })], GRADE)).toBeNull()
    expect(corteDoRio(RIO, [comporta({ cortaAgua: { segundos: 3, desligado: true } })], GRADE)).toBeNull()
    expect(corteDoRio(RIO, [comporta({ cortaAgua: undefined })], GRADE)).toBeNull()
    expect(corteDoRio(RIO, [comporta({ y: 700 })], GRADE)).toBeNull()
    expect(corteDoRio({ ...RIO, tipo: 'lago' }, [comporta()], GRADE)).toBeNull()
    const duas = corteDoRio(RIO, [comporta({ id: 'baixo', x: 700 }), comporta({ id: 'cima', x: 200 })], GRADE)
    expect(duas?.s).toBeCloseTo(160, 0)
  })

  it('no anel, a comporta fechada seca o anel inteiro', () => {
    const anel: Agua = { ...RIO, anel: true, pontos: [{ x: 200, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 600 }, { x: 200, y: 600 }, { x: 200, y: 200 }] }
    const corte = corteDoRio(anel, [comporta({ x: 400, y: 200 })], GRADE)
    expect(corte).not.toBeNull()
    for (const [x, y] of [[300, 200], [600, 400], [400, 600], [200, 400]]) expect(noTrechoSeco(anel, corte, GRADE, x, y)).toBe(true)
  })
})

describe('comporta: a passagem', () => {
  it('com "Barra a passagem", a ficha anda no leito seco e não entra na água acima da comporta', () => {
    const map = cena([comporta()])
    expect(andar(map, { x: 600, y: 400 })).toMatchObject({ ok: true })
    expect(andar(cena([comporta()], heroiEm(300, 300)), { x: 300, y: 400 })).toMatchObject({ ok: false, reason: 'agua' })
    expect(andar(cena([comporta({ mobiliaVersao: 'aberta' })]), { x: 600, y: 400 })).toMatchObject({ ok: false, reason: 'agua' })
  })
})

describe('comporta: o recorte da jogadora', () => {
  it('a comporta secreta não sai, o rio seco sai seco, e a recusa dela concorda com a do mestre', () => {
    const map = cena([comporta({ secret: true })], heroiEm(600, 300))
    const dela = filterMapForPlayer(map, 'p1', POSSE, 800).map
    expect(dela.props.some((p) => p.mobilia === 'comporta' || p.id === 'comporta')).toBe(false)
    expect(JSON.stringify(dela)).not.toContain('cortaAgua')
    const rio = dela.aguas?.find((a) => a.id === 'rio')
    expect(rio?.recorte?.seco).toBeDefined()
    const corteDoMestre = corteDoRio(RIO, map.props, GRADE)
    for (const x of [300, 520, 600, 760]) {
      if (rio === undefined) throw new Error('o rio não chegou')
      expect(noTrechoSecoDoRecorte(rio, x, 400)).toBe(noTrechoSeco(RIO, corteDoMestre, GRADE, x, 400))
      expect(pontoNoRecorte(rio, GRADE, x, 400)).toBe(!noTrechoSeco(RIO, corteDoMestre, GRADE, x, 400))
    }
  })

  it('a cachoeira de rio seco some na jogadora: a medida dela no rio do recorte (sem pontos) é a mesma do mestre', () => {
    const dela = filterMapForPlayer(cena([comporta()], heroiEm(600, 300)), 'p1', POSSE, 800).map
    const rio = dela.aguas?.find((a) => a.id === 'rio')
    if (rio === undefined) throw new Error('o rio não chegou')
    expect(rio.pontos).toEqual([])
    for (const x of [120, 520, 600, 760]) expect(sNoRio(rio, GRADE, x, 400)).toBeCloseTo(sNoRio(RIO, GRADE, x, 400) ?? Number.NaN, 0)
  })
})

describe('comporta: mapa antigo', () => {
  it('a comporta de antes (sem o campo) não mexe na água e o mapa volta igual; campo estragado ou fora da comporta sai', () => {
    const antigo = cena([comporta({ cortaAgua: undefined })])
    const lido = deserializeMap(serializeMap(antigo))
    expect(lido.props[0].cortaAgua).toBeUndefined()
    expect(corteDoRio(RIO, lido.props, GRADE)).toBeNull()
    const estragado = JSON.parse(serializeMap(cena([comporta(), { ...comporta({ id: 'bau', mobilia: 'bau' }) }])))
    estragado.props[0].cortaAgua = { segundos: 'muito' }
    const relido = deserializeMap(JSON.stringify(estragado))
    expect(relido.props.map((p) => p.cortaAgua)).toEqual([undefined, undefined])
    expect(deserializeMap(serializeMap(cena([comporta({ cortaAgua: { segundos: 9, desligado: true } })]))).props[0].cortaAgua).toEqual({ segundos: 5, desligado: true })
  })
})
