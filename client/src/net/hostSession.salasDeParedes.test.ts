import { describe, expect, it } from 'vitest'
import { abrigoDoJogador, abrigoDoMestre, cobertasDoPisoDeCima, comOQueFechaOCeu, prediosDela, type AbrigoDoAmbiente } from '../lib/abrigoDoAmbiente'
import { createEmptyMap } from '../lib/mapFactory'
import { mapaDoPiso } from '../lib/pisos'
import { quantoAbafa } from '../regras/atmosfera/abafado'
import { criarTesteDoCeuAberto } from '../regras/atmosfera/altos'
import { atmosferaNaTela, comAtmosferaNaTela } from '../regras/atmosfera/vale'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { noEscuroDaCaverna } from '../regras/caverna/escuro'
import { encher } from '../regras/caverna/gestos'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { criarTesteDoAbrigo, danoDoCeuNaFicha } from '../regras/chuvaDeFogo'
import type { DoorState, MapData, Region, Token, Wall } from '../types/map'
import type { JogoDaAtmosfera } from '../types/mapa/atmosfera'
import { createHostSession } from './hostSession'

/**
 * A CHUVA NÃO ENTRA EM CASA (31/12/2026): o espaço fechado por paredes conta como dentro para a ATMOSFERA, com ou sem telhado, igual no mestre e na
 * jogadora, e o pátio continua a céu aberto. A jogadora só recebe o seco das casas que conhece, e a parede que ela não pode receber não fecha nada
 * para ela. O que o mestre liga na ferramenta Clima cai onde sempre caiu.
 */
const CODE = 'AB12CD'
const G = 50
/** O meio da sala de 6 por 5 e um ponto na rua, em px. */
const DENTRO = { x: 12.5 * G, y: 6.5 * G }
const RUA = { x: 3.5 * G, y: 6.5 * G }

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, ...extra })
/** Quatro paredes; `a` é a de cima, e as mudanças valem para ela só. */
const cercado = (x1: number, y1: number, x2: number, y2: number, todas: Partial<Wall> = {}, a: Partial<Wall> = {}): Wall[] => [
  parede('a', x1, y1, x2, y1, { ...todas, ...a }), parede('b', x2, y1, x2, y2, todas), parede('c', x2, y2, x1, y2, todas), parede('d', x1, y2, x1, y1, todas),
]
const SALA = [10, 4, 16, 9] as const
const contorno = [{ x: 10 * G, y: 4 * G }, { x: 16 * G, y: 4 * G }, { x: 16 * G, y: 9 * G }, { x: 10 * G, y: 9 * G }]
const regiao = (extra: Partial<Region>): Region => ({ id: 'sala', points: contorno, tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, ...extra })
const bia = (p: { x: number; y: number }, extra: Partial<Token> = {}): Token => ({ id: 'bia', characterId: null, name: 'Bia', size: 1, image: null, ...p, ...extra })
const PORTA: DoorState = { kind: 'normal', open: true, locked: false }

function mapa(partes: Partial<MapData>, jogo?: JogoDaAtmosfera): MapData {
  return { ...createEmptyMap('m', 'Vila', 40, 20, G), externa: true, tokens: [bia(DENTRO)], ...partes, atmosfera: { sempre: { pronta: 'tempestadeRoxa', ...(jogo === undefined ? {} : { jogo }) } } }
}

/** O que a tela pinta como seco para a atmosfera neste abrigo. */
const secoEm = (abrigo: AbrigoDoAmbiente, p: { x: number; y: number }): boolean =>
  criarTesteDoAbrigo({ secas: [...abrigo.secas, ...(abrigo.cobertas ?? []), ...(abrigo.paredes ?? [])], portas: [] })(p) || (abrigo.caverna !== undefined && noEscuroDaCaverna(abrigo.caverna, p.x, p.y))

function telas(cena: MapData, piso: number) {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: 'chave', getPeriodo: () => 'dia' })
  const entrou = s.handleMessage('bia', { type: 'join', code: CODE, name: 'Bia' }, cena).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'bia')
  const dela = s.broadcast(cena).outbound.flatMap(({ clientId, msg }) => (clientId === 'bia' && msg.type === 'snapshot' ? [msg.map] : [])).at(-1)
  if (dela === undefined) throw new Error('esperava a tela dela')
  const map = comAtmosferaNaTela(cena, atmosferaNaTela(cena, undefined, 'dia'))
  const doPiso = mapaDoPiso(map, piso)
  const mestre = comOQueFechaOCeu(abrigoDoMestre(doPiso, cobertasDoPisoDeCima(mapaDoPiso(map, piso + 1), doPiso)), map, piso)
  return { map, dela, mestre, jogadora: comOQueFechaOCeu(abrigoDoJogador(dela, prediosDela(dela)), dela, 0) }
}

const vazio = createEmptyMap('m', 'Vila', 40, 20, G)
const gruta = comOGesto(vazio, 0, encher(cenaDaCaverna(vazio, 0, { casca: 3, irregular: 0 }), [[12.5, 6.5]], 4), { grao: 3, aparencia: APARENCIA_PADRAO })
const dono = { regionId: 'sala' }
const zona = { id: 'zona', name: 'Zona', points: [{ x: 9 * G, y: 3 * G }, { x: 17 * G, y: 3 * G }, { x: 17 * G, y: 4.5 * G }, { x: 9 * G, y: 4.5 * G }], revealed: false }

const casos: readonly (readonly [nome: string, cena: MapData, mestre: boolean, jogadora: boolean, piso?: number])[] = [
  ['sala de telhado', mapa({ regions: [regiao({ room: { shape: 'rect', name: 'Casa', roof: true } })], walls: cercado(...SALA, dono) }), true, true],
  ['sala só de paredes', mapa({ walls: cercado(...SALA) }), true, true],
  ['Sala desenhada sem telhado, com paredes', mapa({ regions: [regiao({ room: { shape: 'rect', name: 'Quarto' } })], walls: cercado(...SALA, dono) }), true, true],
  ['com a porta aberta', mapa({ walls: cercado(...SALA, {}, { door: PORTA, blocksLight: false }) }), true, true],
  ['pátio de 16 por 13', mapa({ walls: cercado(5, 1, 21, 14) }), false, false],
  ['o mesmo pátio, com o limite do mestre em 300', mapa({ walls: cercado(5, 1, 21, 14) }, { patio: 300 }), true, true],
  ['o terraço, com mureta em volta', mapa({ walls: cercado(...SALA, { blocksLight: false }) }), false, false],
  ['com janela em toda a volta', mapa({ walls: cercado(...SALA, { blocksLight: false, janela: true }) }), true, true],
  ['o canto aberto', mapa({ walls: cercado(...SALA).slice(1) }), false, false],
  ['a caverna', mapa({ cavernas: gruta.cavernas }), true, true],
  ['o térreo do prédio de dois andares', mapa({ walls: cercado(...SALA), floor: [{ id: 'f', op: 'add', shape: { kind: 'rect', cx: DENTRO.x, cy: DENTRO.y, w: 6 * G, h: 5 * G }, modifiers: {}, piso: 1 }] }), true, true],
  ['o segundo piso, só de paredes', mapa({ walls: cercado(...SALA, { piso: 1 }), tokens: [bia(DENTRO, { piso: 1 })] }), true, true, 1],
  ['a jogadora na rua, sem conhecer a sala', mapa({ walls: cercado(...SALA), tokens: [bia(RUA)] }), true, false],
  ['a sala secreta, que para ela é chão aberto', mapa({ regions: [regiao({ secret: true, room: { shape: 'rect', name: 'Cripta' } })], walls: cercado(...SALA, dono), tokens: [bia(RUA)] }), true, false],
  ['uma parede invisível fecha o lado', mapa({ walls: cercado(...SALA, {}, { hidden: true }) }), false, false],
  ['um lado mora na zona oculta', mapa({ walls: cercado(...SALA), concealZones: [zona] }), true, false],
  ['com a chave "Chove também nas salas sem telhado"', mapa({ walls: cercado(...SALA) }, { nasSalas: true }), false, false],
]

describe('a atmosfera e as salas só de paredes', () => {
  for (const [nome, cena, doMestre, daJogadora, piso = 0] of casos) it(`${nome}: a tela do mestre e a dela`, () => {
    const { map, dela, mestre, jogadora } = telas(cena, piso)
    expect({ mestre: secoEm(mestre, DENTRO), jogadora: secoEm(jogadora, DENTRO) }).toEqual({ mestre: doMestre, jogadora: daJogadora })
    expect({ mestre: secoEm(mestre, RUA), jogadora: secoEm(jogadora, RUA) }, 'a rua').toEqual({ mestre: false, jogadora: false })
    // O raio, o passo a céu aberto e o som seguem a mesma conta.
    expect(criarTesteDoCeuAberto(map, piso)(DENTRO)).toBe(!doMestre)
    if (daJogadora) expect(quantoAbafa(dela, ['bia'])).toBeGreaterThan(0)
    // A sala que ela não conhece, ou que não pode saber que existe, não deixa rastro nenhum.
    else expect(dela.atmosferaSeca).toEqual([])
  })

  it('o que o mestre liga na ferramenta Clima cai na sala só de paredes como sempre caiu, e sem atmosfera nada vai no recorte', () => {
    const comFogo: Partial<MapData> = { walls: cercado(...SALA), ambiente: { chuvaDeFogo: { ligada: true, intensidade: 100, dano: { ligado: true, porTurno: 5 } } } }
    expect(danoDoCeuNaFicha(telas(mapa(comFogo), 0).map, DENTRO)).toBe(5)
    const { atmosfera: _daCena, ...semAtmosfera } = mapa(comFogo)
    const { dela, mestre } = telas(semAtmosfera, 0)
    expect(dela.atmosferaSeca).toBeUndefined()
    expect(mestre.paredes).toBeUndefined()
  })
})
