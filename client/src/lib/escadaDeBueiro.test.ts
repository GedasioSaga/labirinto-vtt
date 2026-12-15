import { describe, expect, it } from 'vitest'
import type { MapData, Pin, Region, Stair, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap, mudarFeitioDaEscada, setStairStepWidth } from './mapFactory'
import { arrivalSpot } from './pinTravel'
import { findStairPinAt } from './selectionHitTest'
import { stairLength } from './stairCurve'
import { stairHandles } from './stairHandles'
import { bocaDoBueiro, ehEscadaDeBueiro } from './escadaDeBueiro'

/**
 * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026) NO RECORTE: o bueiro segue a
 * regra da escada de hoje. Em sala secreta ele não chega ao jogador (nem o id);
 * com a mesma sala aberta, chega inteiro, ainda bueiro.
 */

const RAIO = 600
const POSSE = { p1: ['bruno'] }
const ID_DO_BUEIRO = 'bueiro_da_cisterna'

const BUEIRO: Stair = {
  id: ID_DO_BUEIRO,
  shape: 'straight',
  direction: 'down',
  feitio: 'bueiro',
  segments: [{ x1: 350, y1: 220, x2: 350, y2: 284 }],
  stepWidth: 64,
}

function cisterna(secreta: boolean): Region {
  return {
    id: 'r-cisterna',
    points: [
      { x: 250, y: 150 },
      { x: 450, y: 150 },
      { x: 450, y: 350 },
      { x: 250, y: 350 },
    ],
    tag: '',
    fillColor: '#2b2b2b',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Cisterna' },
    ...(secreta ? { secret: true } : {}),
  }
}

function mapa(secreta: boolean): MapData {
  return {
    ...createEmptyMap('m-esgoto', 'Esgoto', 1000, 1000, 50),
    tokens: [{ id: 'bruno', characterId: null, name: 'Bruno', x: 175, y: 250, size: 1, image: null }],
    stairs: [BUEIRO],
    regions: [cisterna(secreta)],
  }
}

describe('escada de bueiro: recorte', () => {
  it('bueiro em sala secreta não chega ao jogador; com a sala aberta, chega como bueiro', () => {
    const aberta = filterMapForPlayer(mapa(false), 'p1', POSSE, RAIO)
    expect(aberta.map.stairs.map((s) => [s.id, s.shape, ehEscadaDeBueiro(s)])).toEqual([[ID_DO_BUEIRO, 'straight', true]])

    const secreta = filterMapForPlayer(mapa(true), 'p1', POSSE, RAIO)
    expect(secreta.map.stairs).toEqual([])
    expect(JSON.stringify(secreta)).not.toContain(ID_DO_BUEIRO)
  })
})

/**
 * A BOCA É A LARGURA E O TOQUE É O CÍRCULO (volta 1 do conselho, 14/12/2026):
 * a escada reta de 2 casas por 1 virada bueiro vira a boca de 1 casa (a
 * Largura), com o lance encolhido para caber e o meio parado; o clique e o
 * toque do jogador respondem só dentro do círculo desenhado, não na faixa da
 * reta de antes.
 */
const CASA = 50
const ID_DA_ESCADA = 'escada-2x1'

const PINO_DO_BUEIRO: Pin = {
  id: 'pino-do-bueiro',
  x: 100,
  y: 100,
  kind: 'viagem',
  description: '',
  image: null,
  passagem: 'livre',
  destino: { sceneId: 'cena-esgoto', pinId: 'pino-de-baixo' },
  escadaId: ID_DA_ESCADA,
}

function reta2x1(): MapData {
  const escada: Stair = { id: ID_DA_ESCADA, shape: 'straight', direction: 'down', segments: [{ x1: 100, y1: 100, x2: 200, y2: 100 }], stepWidth: CASA }
  return { ...createEmptyMap('m-rua', 'Rua', 600, 400, CASA), stairs: [escada], pins: [PINO_DO_BUEIRO] }
}

function aEscada(map: MapData): Stair {
  const escada = map.stairs.find((s) => s.id === ID_DA_ESCADA)
  if (escada === undefined) throw new Error('a escada sumiu do mapa')
  return escada
}

describe('escada de bueiro: a boca é a Largura e o toque é o círculo', () => {
  it('ligar o bueiro numa reta 2x1: a boca tem a Largura, o lance cabe nela e o meio fica parado', () => {
    const bueiro = aEscada(mudarFeitioDaEscada(reta2x1(), ID_DA_ESCADA, 'bueiro'))
    expect(bocaDoBueiro(bueiro)).toMatchObject({ centro: { x: 150, y: 100 }, raio: CASA / 2 })
    expect(stairLength(bueiro)).toBe(CASA)
  })

  it('a Largura muda o tamanho da boca, e o pino da escada vai junto para a boca nova', () => {
    const ligado = mudarFeitioDaEscada(reta2x1(), ID_DA_ESCADA, 'bueiro')
    const maior = setStairStepWidth(ligado, ID_DA_ESCADA, 1.5 * CASA)
    const bueiro = aEscada(maior)
    expect(bocaDoBueiro(bueiro)).toMatchObject({ centro: { x: 150, y: 100 }, raio: 0.75 * CASA })
    expect(stairLength(bueiro)).toBe(1.5 * CASA)
    expect(maior.pins.map((p) => [p.x, p.y])).toEqual([[bueiro.segments[0]?.x1, bueiro.segments[0]?.y1]])
  })

  it('o toque do jogador: a 0,9 casa do meio, no eixo, não acha o pino; no meio, acha', () => {
    const map = mudarFeitioDaEscada(reta2x1(), ID_DA_ESCADA, 'bueiro')
    expect(findStairPinAt(map, { x: 150 + 0.9 * CASA, y: 100 })).toBeNull()
    expect(findStairPinAt(map, { x: 150 - 0.9 * CASA, y: 100 })).toBeNull()
    expect(findStairPinAt(map, { x: 150, y: 100 })?.id).toBe(PINO_DO_BUEIRO.id)
    // A borda do círculo de lado (fora da linha do lance) também responde.
    expect(findStairPinAt(map, { x: 150, y: 100 + CASA / 2 })?.id).toBe(PINO_DO_BUEIRO.id)
  })
})

/** Volta 2 do conselho (14/12/2026): voltar a Escada devolve o comprimento, e o bueiro só tem as alças da Largura. */
describe('escada de bueiro: voltar a Escada e as alças', () => {
  it('voltar de Bueiro para Escada devolve o Comprimento de antes, com o meio parado e o pino na boca', () => {
    const ligado = mudarFeitioDaEscada(reta2x1(), ID_DA_ESCADA, 'bueiro')
    const deVolta = mudarFeitioDaEscada(ligado, ID_DA_ESCADA, null)
    const escada = aEscada(deVolta)
    expect(escada.segments).toEqual([{ x1: 100, y1: 100, x2: 200, y2: 100 }])
    expect(Object.keys(escada).sort()).toEqual(['direction', 'id', 'segments', 'shape', 'stepWidth'])
    expect(deVolta.pins.map((p) => [p.x, p.y])).toEqual([[100, 100]])
  })

  it('o bueiro selecionado só tem as alças da Largura, como a espiral só tem as dela', () => {
    const bueiro = aEscada(mudarFeitioDaEscada(reta2x1(), ID_DA_ESCADA, 'bueiro'))
    expect(stairHandles(bueiro).map((h) => h.kind)).toEqual(['side-left', 'side-right'])
    expect(stairHandles(aEscada(reta2x1())).map((h) => h.kind)).toEqual(['start', 'end', 'side-left', 'side-right', 'curve'])
  })
})

/**
 * A CHEGADA LONGE DA PEDRA (fila do conselho, 15/12/2026): quem sobe ou desce
 * pelo bueiro chegava encostado na boca, com o nome (embaixo da ficha) em cima
 * da pedra. Agora chega meia casa mais longe: a borda da ficha fica a meia casa
 * da pedra. Onde a ficha não cabe (parede ali), fica na casa encostada.
 */
const BOCA_DA_GALERIA = { x: 225, y: 325 }

function galeria(extra: Partial<MapData> = {}): { map: MapData; pino: Pin } {
  const bueiro: Stair = {
    id: 'bueiro-da-galeria',
    shape: 'straight',
    direction: 'up',
    feitio: 'bueiro',
    segments: [{ x1: BOCA_DA_GALERIA.x - CASA / 2, y1: BOCA_DA_GALERIA.y, x2: BOCA_DA_GALERIA.x + CASA / 2, y2: BOCA_DA_GALERIA.y }],
    stepWidth: CASA,
  }
  const pino: Pin = { ...PINO_DO_BUEIRO, id: 'pino-da-galeria', x: BOCA_DA_GALERIA.x - CASA / 2, y: BOCA_DA_GALERIA.y, escadaId: bueiro.id }
  return { map: { ...createEmptyMap('m-galeria', 'Galeria', 16, 10, CASA), stairs: [bueiro], pins: [pino], ...extra }, pino }
}

describe('escada de bueiro: a chegada longe da pedra', () => {
  it('a ficha de 1 casa chega meia casa mais longe da boca que a casa encostada: o nome fica fora da pedra', () => {
    const { map, pino } = galeria()
    const casa = arrivalSpot(map, pino, 1, 'tok-lara')
    expect(casa).toEqual({ x: BOCA_DA_GALERIA.x, y: BOCA_DA_GALERIA.y - 1.5 * CASA })
    // A borda da ficha a meia casa da pedra: raio da boca + raio da ficha + meia casa.
    expect(Math.hypot(casa.x - BOCA_DA_GALERIA.x, casa.y - BOCA_DA_GALERIA.y)).toBeGreaterThanOrEqual(CASA / 2 + CASA / 2 + CASA / 2)
  })

  it('com parede meia casa acima, a ficha fica na casa encostada (chegar é melhor que não chegar)', () => {
    const parede: Wall = { id: 'w-acima', x1: 150, y1: 240, x2: 300, y2: 240, blocksLight: true, blocksMove: true, door: null }
    const { map, pino } = galeria({ walls: [parede] })
    expect(arrivalSpot(map, pino, 1, 'tok-lara')).toEqual({ x: BOCA_DA_GALERIA.x, y: BOCA_DA_GALERIA.y - CASA })
  })
})
