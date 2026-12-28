/**
 * O PRÉDIO POR FORA NO RECORTE DA JOGADORA (Cidade viva, A5): a fachada vai com o telhado fechado; o nome da placa, só depois de ela
 * ter visto a frente; e nada mais do que o mestre guarda no prédio.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, RoomMeta, Wall } from '../types/map'
import { createExploration, markRings } from './exploration'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const RAIO = 700
const DONAS = { ana: ['ficha-ana'] }
/** A calçada da frente, ao sul, e o beco dos fundos, de onde a fachada não se vê. */
const FRENTE = { x: 250, y: 600 }
const FUNDOS = { x: 250, y: 50 }
const DENTRO = { x: 250, y: 250 }
const NOME = 'Taverna do Cais'

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, porta = false): Wall => ({
  id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null,
})

function mapa(ana: { x: number; y: number }, mudanca: { room?: Partial<RoomMeta>; regiao?: Partial<Region>; coberturas?: MapData['coberturas'] } = {}): MapData {
  const taverna: Region = {
    id: 'casa',
    points: [{ x: 100, y: 100 }, { x: 400, y: 100 }, { x: 400, y: 400 }, { x: 100, y: 400 }],
    tag: '', fillColor: '#123123', fillPattern: 'solid', data: {},
    ...mudanca.regiao,
    room: { shape: 'rect', name: NOME, roof: true, predio: { jeito: 'sobrado', andares: 2, corDaParede: '#d4c7a5', placa: true }, ...mudanca.room },
  }
  return {
    ...createEmptyMap('m', 'M', 1000, 1000, 50),
    regions: [taverna],
    walls: [parede('n', 100, 100, 400, 100), parede('l', 400, 100, 400, 400), parede('s1', 400, 400, 275, 400), parede('porta', 275, 400, 225, 400, true), parede('s2', 225, 400, 100, 400), parede('o', 100, 400, 100, 100)],
    tokens: [{ id: 'ficha-ana', characterId: null, name: 'ficha-ana', ...ana, size: 1, image: null }],
    predios: { corte: { ligado: true, valor: 200 }, figuranteAbre: { ligado: true, minS: 2, maxS: 7 } },
    ...(mudanca.coberturas === undefined ? {} : { coberturas: mudanca.coberturas }),
  }
}

/** O que ela explorou parada em `onde`. */
function vistoDe(map: MapData, onde: { x: number; y: number }) {
  const explorado = createExploration(map)
  markRings(explorado, filterMapForPlayer({ ...map, tokens: map.tokens.map((t) => ({ ...t, ...onde })) }, 'ana', DONAS, RAIO).vision)
  return explorado
}

const ver = (map: MapData, jaViu?: { x: number; y: number }) => filterMapForPlayer(map, 'ana', DONAS, RAIO, jaViu === undefined ? undefined : vistoDe(map, jaViu)).map
const predioDe = (map: MapData) => map.regions.find((r) => r.id === 'casa')?.room?.predio

describe('o prédio no recorte', () => {
  it('de costas para a fachada ela recebe o prédio sem o nome da placa; na frente recebe o nome, que fica quando ela sai', () => {
    const deCostas = ver(mapa(FUNDOS))
    expect(predioDe(deCostas)).toEqual({ jeito: 'sobrado', andares: 2, corDaParede: '#d4c7a5' })
    expect(JSON.stringify(deCostas), 'nem que há uma placa').not.toMatch(/placa|Taverna/i)

    expect(predioDe(ver(mapa(FRENTE)))).toEqual({ jeito: 'sobrado', andares: 2, corDaParede: '#d4c7a5', nomeDaPlaca: NOME })
    expect(predioDe(ver(mapa(FUNDOS), FRENTE))?.nomeDaPlaca, 'já leu uma vez').toBe(NOME)
  })

  it('nome escondido dos jogadores ou placa desligada: a fachada vai lisa, e nada diz que há um nome', () => {
    for (const room of [{ nameHiddenFromPlayers: true }, { predio: { jeito: 'sobrado', andares: 2 } }, { name: '  ' }] as const) {
      const visto = ver(mapa(FRENTE, { room }))
      expect(predioDe(visto)).toMatchObject({ jeito: 'sobrado', andares: 2 })
      expect(JSON.stringify(visto)).not.toMatch(/placa|Taverna/i)
    }
  })

  it('dentro, o prédio some com o telhado; com o telhado das coberturas ele segue marcado, para a sombra e a volta', () => {
    const dentro = ver(mapa(DENTRO), FRENTE)
    expect(dentro.regions[0].room).toMatchObject({ name: NOME })
    expect(dentro.regions[0].room?.roof).toBeUndefined()
    expect(JSON.stringify(dentro)).not.toContain('"predio')

    const aberto = ver(mapa(DENTRO, { coberturas: { telhado: { ligado: true, forca: 100 } } }), FRENTE)
    expect(aberto.regions[0].room).toMatchObject({ tetoAberto: true, predio: { jeito: 'sobrado', andares: 2 } })
  })

  it('os efeitos da cena só vão com um prédio à vista, e o que é do mestre não vai', () => {
    expect(ver(mapa(FRENTE)).predios).toEqual({ corte: { ligado: true, valor: 200 } })
    for (const map of [mapa(FRENTE, { regiao: { secret: true } }), mapa(FRENTE, { room: { roof: false } })]) {
      expect(JSON.stringify(ver(map))).not.toContain('"predio')
    }
  })
})
