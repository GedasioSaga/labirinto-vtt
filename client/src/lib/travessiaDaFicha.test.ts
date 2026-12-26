import { describe, expect, it } from 'vitest'
import type { Agua, Light, MapData, Token, Wall } from '../types/map'
import { createEmptyMap, setTokenPosition } from './mapFactory'
import { chegadaDaTravessia, planoDaTravessia, saidaDaTravessia, travessiaDaFicha, type SceneHistory } from './travessiaDaFicha'
import { passengerIdsOf } from './vehicle'

/**
 * A TRAVESSIA DA FICHA, pura: o que `adventureStore.transferToken` grava nas
 * stores e a Visão de jogador grava na camada de teste. Sem store nenhuma aqui.
 */

const GRADE = 50

function ficha(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, x, y, size: 1, image: null, ...extra }
}

function tocha(id: string, presaEm: string, x: number, y: number): Light {
  return { id, x, y, radius: 100, color: '#ffcc66', intensity: 1, attachedTokenId: presaEm }
}

function cena(id: string, extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap(id, id, 20, 20, GRADE), ...extra }
}

const historia = (map: MapData, past: MapData[] = [], future: MapData[] = []): SceneHistory => ({ map, past, future })

/** Id previsível: o teste lê qual id ganhou quem. */
const novoId = (idAntigo: string) => `${idAntigo}-novo`

const idsDe = (map: MapData) => map.tokens.map((t) => t.id)

describe('travessiaDaFicha', () => {
  it('a ficha sai de TODO passo do desfazer da origem e entra em todo passo do destino, no ponto e no piso de chegada', () => {
    const ana = ficha('ana', 125, 125)
    const antes = cena('vale', { tokens: [ana] })
    const origem = historia(antes, [antes], [antes])
    const destino = historia(cena('cripta'), [cena('cripta')])

    const feita = travessiaDaFicha(origem, destino, { tokenId: 'ana', x: 475, y: 325, piso: 2 }, novoId)

    expect(feita).not.toBeNull()
    expect([feita?.origem.map, ...(feita?.origem.past ?? []), ...(feita?.origem.future ?? [])].map((m) => m && idsDe(m))).toEqual([[], [], []])
    expect(feita?.destino.map.tokens).toEqual([{ ...ana, x: 475, y: 325, piso: 2 }])
    expect(feita?.destino.past.map(idsDe)).toEqual([['ana']])
    expect(feita?.renamedResidents.size).toBe(0)
  })

  it('a ficha que não está na origem não atravessa', () => {
    expect(travessiaDaFicha(historia(cena('vale')), historia(cena('cripta')), { tokenId: 'ana', x: 0, y: 0 }, novoId)).toBeNull()
    expect(planoDaTravessia(cena('vale'), cena('cripta'), { tokenId: 'ana', x: 0, y: 0 })).toBeNull()
  })

  it('a tocha presa vai junto, no mesmo afastamento, e não fica acesa na origem', () => {
    const origem = historia(cena('vale', { tokens: [ficha('ana', 125, 125)], lights: [tocha('luz', 'ana', 150, 125)] }))
    const feita = travessiaDaFicha(origem, historia(cena('cripta')), { tokenId: 'ana', x: 475, y: 325 }, novoId)
    expect(feita?.origem.map.lights).toEqual([])
    expect(feita?.destino.map.lights.map((l) => [l.id, l.x, l.y, l.attachedTokenId])).toEqual([['luz', 500, 325, 'ana']])
  })

  it('VEÍCULO: quem está a bordo atravessa junto e chega ainda a bordo', () => {
    const bote = ficha('bote', 225, 225, { veiculo: { lugares: 2, passageiros: ['gui'] } })
    const gui = ficha('gui', 275, 225)
    const feita = travessiaDaFicha(historia(cena('rio', { tokens: [bote, gui] })), historia(cena('margem')), { tokenId: 'bote', x: 525, y: 525 }, novoId)
    expect(feita?.origem.map.tokens).toEqual([])
    expect(idsDe(feita?.destino.map ?? cena('vazia'))).toEqual(['bote', 'gui'])
    expect(feita?.destino.map.tokens.find((t) => t.id === 'bote')?.veiculo?.passageiros).toEqual(['gui'])
  })

  describe('EM CIMA DO CASCO (veículo grande): cada um chega no mesmo lugar do veículo em que saiu', () => {
    const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
    /** O navio de 4 casas em (400, 400): a Lia no leme, o Gui na quina, o Nando fora do casco, ao lado, e a Cida no mapa de dentro (não está nesta cena). */
    const navio = ficha('navio', 400, 400, { size: 4, veiculo: { lugares: 6, passageiros: ['lia', 'gui', 'nando', 'cida'], motorista: 'lia', entrada: 'porta' } })
    const mar = (extra: Partial<MapData> = {}) => cena('mar', { tokens: [navio, ficha('lia', 375, 375), ficha('gui', 475, 475), ficha('nando', 525, 425)], ...extra })
    const noCasco = (map: MapData | undefined, id: string): [number, number] | null => {
      const casco = map?.tokens.find((t) => t.id === 'navio')
      const quem = map?.tokens.find((t) => t.id === id)
      return casco === undefined || quem === undefined ? null : [quem.x - casco.x, quem.y - casco.y]
    }

    it('com parede e água em volta da chegada, na ida e na volta; quem está no mapa de dentro continua lá', () => {
      const lagoa: Agua = { id: 'lagoa', tipo: 'lago', pontos: [{ x: 300, y: 300 }, { x: 900, y: 300 }, { x: 900, y: 900 }, { x: 300, y: 900 }], reto: true, cor: '#2f6f9f', barra: true }
      // O cais fecha três lados do casco, que chega em (600, 600) e vai de 500 a 700.
      const cais = [parede('n', 500, 500, 700, 500), parede('l', 700, 500, 700, 700), parede('s', 700, 700, 500, 700)]
      const ida = travessiaDaFicha(historia(mar()), historia(cena('ilha', { aguas: [lagoa], walls: cais })), { tokenId: 'navio', x: 600, y: 600 }, novoId)
      const ilha = ida?.destino.map
      expect([noCasco(ilha, 'lia'), noCasco(ilha, 'gui')]).toEqual([[-25, -25], [75, 75]])
      expect(ilha?.tokens.find((t) => t.id === 'navio')?.veiculo).toEqual(navio.veiculo)
      expect(ilha?.tokens.some((t) => t.id === 'cida')).toBe(false)
      // Quem ia ao lado segue a regra de sempre: não atravessa o cais.
      expect(ilha?.tokens.find((t) => t.id === 'nando')?.x).toBeLessThan(500)

      const volta = travessiaDaFicha(historia(ilha ?? cena('ilha')), historia(cena('mar')), { tokenId: 'navio', x: 400, y: 400 }, novoId)
      expect([noCasco(volta?.destino.map, 'lia'), noCasco(volta?.destino.map, 'gui')]).toEqual([[-25, -25], [75, 75]])
    })

    it('a cena de chegada tem outra grade e dá outro tamanho às fichas: o lugar acompanha o casco que chega', () => {
      const larga = travessiaDaFicha(historia(mar()), historia({ ...cena('ilha'), grid: 100 }), { tokenId: 'navio', x: 1000, y: 1000 }, novoId)
      expect([noCasco(larga?.destino.map, 'lia'), noCasco(larga?.destino.map, 'gui')]).toEqual([[-50, -50], [150, 150]])
      // O navio de 4 casas entra com 2: a Lia, no meio, e o Gui, na quina, seguem no meio e na quina dele.
      const pequena = travessiaDaFicha(historia(mar()), historia(cena('gruta', { tamanhoDaFichaAoEntrar: 2 })), { tokenId: 'navio', x: 600, y: 600 }, novoId)
      for (const id of ['lia', 'gui']) expect(Math.max(...(noCasco(pequena?.destino.map, id) ?? [999]).map(Math.abs))).toBeLessThanOrEqual(50)
    })

    it('uma parede corta o casco na chegada: quem ficaria do outro lado dela segue no casco, do lado do veículo, e não cai no passo seguinte', () => {
      const corta = parede('corta', 650, 0, 650, 1000)
      const ida = travessiaDaFicha(historia(mar()), historia(cena('doca', { walls: [corta] })), { tokenId: 'navio', x: 600, y: 600 }, novoId)
      const doca = ida?.destino.map
      expect([noCasco(doca, 'lia'), noCasco(doca, 'gui')]).toEqual([[-25, -25], [25, 75]])
      const andou = setTokenPosition(doca ?? cena('doca'), 'navio', 550, 600)
      expect(passengerIdsOf(andou, 'navio')).toEqual(expect.arrayContaining(['lia', 'gui']))
    })
  })

  it('ID REPETIDO: quem já estava no destino ganha o id que `novoId` der, e quem chega guarda o dele', () => {
    const destino = historia(cena('cripta', { tokens: [ficha('ana', 325, 325, { name: 'Ana da Cripta' })] }))
    const feita = travessiaDaFicha(historia(cena('vale', { tokens: [ficha('ana', 125, 125)] })), destino, { tokenId: 'ana', x: 475, y: 325 }, novoId)
    expect(feita?.renamedResidents).toEqual(new Map([['ana', 'ana-novo']]))
    expect(feita?.destino.map.tokens.map((t) => [t.id, t.name])).toEqual([
      ['ana-novo', 'Ana da Cripta'],
      ['ana', 'ana'],
    ])
  })

  it('os três passos separados (o que a camada de teste guarda, um em cada cena) dão o mesmo que a travessia inteira, e de novo a cada vez', () => {
    const origem = cena('vale', { tokens: [ficha('ana', 125, 125), ficha('bia', 325, 325)], lights: [tocha('luz', 'ana', 150, 125)] })
    const chegada = cena('cripta', { tokens: [ficha('ana', 325, 325, { name: 'Ana da Cripta' })] })
    const pedido = { tokenId: 'ana', x: 475, y: 325 }
    const inteira = travessiaDaFicha(historia(origem), historia(chegada), pedido, novoId)
    const plano = planoDaTravessia(origem, chegada, pedido)
    if (plano === null || inteira === null) throw new Error('a Ana deveria atravessar')

    // Reaplicar sobre o MESMO mapa dá o mesmo resultado: a camada reaplica a cada leitura.
    for (let vez = 0; vez < 2; vez += 1) {
      expect(saidaDaTravessia(historia(origem), plano).map).toEqual(inteira.origem.map)
      expect(chegadaDaTravessia(historia(chegada), plano, novoId).history.map).toEqual(inteira.destino.map)
    }
    // A origem continua com quem não atravessou.
    expect(idsDe(inteira.origem.map)).toEqual(['bia'])
  })
})
