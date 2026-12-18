import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'
import * as mapFactory from '../lib/mapFactory'
import { criarMovel } from '../lib/doMobilia/catalogo'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../regras/interior/salasDeProva.fixture'
import { casaPlanejada, type PortaDaRua } from '../regras/interior/planta/casaPlanejada.fixture'
import type { PlantaGerada } from '../regras/interior/planta/gerador'
import type { PedidoDaPlantaNaCasa } from './mapa/plantaNaCasa'
import type { MapData, Wall } from '../types/map'

/**
 * A PLANTA DA CASA NA STORE (PARTE-5, P6, §7 "A store"): cada planta aplicada é um passo próprio do Ctrl+Z, "Outros
 * móveis" emenda no passo da planta, "Tirar a planta" de outro dia tira só o que a planta pôs (a parede mudada e o
 * móvel posto à mão ficam) e a camada Paredes travada recusa. A casa é a de `casaPlanejada.fixture.ts` (18x12, porta
 * embaixo, Casa de família medieval média).
 */

const s = () => useMapStore.getState()
const NOME = 'Casa de prova'
const W = 18
const H = 12
const PORTA: PortaDaRua = { aresta: 2, casa: 8 }
const SALA = 'sala'

let conjunto: readonly PlantaGerada[] = []

const pedido = (k: number): PedidoDaPlantaNaCasa => {
  const planta = conjunto[k]
  if (planta === undefined) throw new Error(`a casa de prova não tem a planta ${k + 1}`)
  return { salaId: SALA, planta, epoca: 'medieval', padrao: 'medio' }
}
const paredesDaPlanta = (map: MapData): Wall[] => map.walls.filter((w) => w.planta?.casa === SALA)
const idsDosMoveisDaPlanta = (map: MapData): string[] => map.props.filter((p) => p.planta?.casa === SALA).map((p) => p.id)
const pontas = (w: Wall): string => [w.x1, w.y1, w.x2, w.y2].map((v) => v.toFixed(1)).join(',')

beforeAll(() => {
  const casa = casaPlanejada(NOME, W, H, PORTA, 'medieval', 'medio', 1)
  conjunto = casa?.conjunto ?? []
})

beforeEach(() => {
  const sala = salaDeProva({ nome: NOME, pontos: retangulo(W, H), portas: [PORTA] })
  const base = mapFactory.createEmptyMap('m', 'M', 40, 30, GRADE_DE_PROVA)
  s().loadMap({ ...base, regions: sala.mapa.regions, walls: sala.mapa.walls })
  useToastStore.setState({ toasts: [] })
})

describe('planta da casa na store', () => {
  it('planta 2, planta 4 e Outros móveis; o Ctrl+Z volta à planta 2 e depois à casa vazia', () => {
    expect(conjunto.length, 'a casa de prova precisa de 4 plantas').toBeGreaterThanOrEqual(4)
    const vazia = s().map

    const p2 = s().porPlanta(pedido(1), 'planta:sala:1')
    expect(p2?.recusa).toBeUndefined()
    const depoisDa2 = s().map
    expect(paredesDaPlanta(depoisDa2).length).toBeGreaterThan(0)
    expect(idsDosMoveisDaPlanta(depoisDa2).sort()).toEqual([...(p2?.moveis ?? [])].sort())
    expect(depoisDa2.regions.find((r) => r.id === SALA)?.planta).toEqual(conjunto[1]?.marca)
    expect(s().past.length).toBe(1)

    // Clicar noutra miniatura troca as paredes num passo novo: nada da planta 2 fica.
    const p4 = s().porPlanta(pedido(3), 'planta:sala:2')
    expect(s().past.length).toBe(2)
    const paredesDa4 = paredesDaPlanta(s().map)
    expect(paredesDa4.map(pontas).sort()).not.toEqual(paredesDaPlanta(depoisDa2).map(pontas).sort())
    expect(paredesDa4.map((w) => w.id).sort()).toEqual([...(p4?.paredes ?? [])].sort())
    expect(idsDosMoveisDaPlanta(s().map).sort()).toEqual([...(p4?.moveis ?? [])].sort())
    expect(s().map.regions.find((r) => r.id === SALA)?.planta).toEqual(conjunto[3]?.marca)

    // "Outros móveis" mantém as paredes (os mesmos ids) e emenda no passo da planta 4.
    const outros = s().outrosMoveis({ ...pedido(3), vez: 2 }, 'planta:sala:2')
    expect(s().past.length).toBe(2)
    expect(paredesDaPlanta(s().map)).toEqual(paredesDa4)
    expect(outros?.moveis.length).toBeGreaterThan(0)
    expect(idsDosMoveisDaPlanta(s().map).sort()).toEqual([...(outros?.moveis ?? [])].sort())
    expect(outros?.moveis.some((id) => p4?.moveis.includes(id) === true)).toBe(false)

    s().undo()
    expect(s().map).toEqual(depoisDa2)
    s().undo()
    expect(s().map).toEqual(vazia)
    expect(s().past.length).toBe(0)
  })

  it('Tirar a planta num outro dia tira as paredes e os móveis marcados e deixa a parede mudada e o móvel posto à mão', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    // Outro dia: o mapa vai ao arquivo e volta (a escolha fechou; só as marcas sabem o que é da planta).
    s().loadMap(deserializeMap(serializeMap(s().map)))
    const portas = paredesDaPlanta(s().map).filter((w) => w.door !== null)
    const trancada = portas[0]
    const aberta = portas[1]
    if (trancada === undefined || aberta === undefined || aberta.door === null) throw new Error('a planta precisa de 2 portas')
    s().setDoorLocked(trancada.id, true)
    // Abrir a porta no jogo não tira a parede da planta (o `door.open` não entra na assinatura).
    s().setWallDoor(aberta.id, { ...aberta.door, open: !aberta.door.open })
    s().addProp(criarMovel('caixa', { x: 1000, y: 1000 }, GRADE_DE_PROVA, 'posto-a-mao'))
    const passos = s().past.length
    const daCasa = s().map.walls.filter((w) => w.planta === undefined).map((w) => w.id)

    const tirada = s().tirarAPlanta(SALA)

    expect(s().past.length).toBe(passos + 1)
    expect(tirada?.paredesQueFicaram).toEqual([trancada.id])
    expect(paredesDaPlanta(s().map).map((w) => w.id)).toEqual([trancada.id])
    expect(s().map.walls.filter((w) => w.planta === undefined).map((w) => w.id)).toEqual(daCasa)
    expect(idsDosMoveisDaPlanta(s().map)).toEqual([])
    expect(s().map.props.map((p) => p.id)).toEqual(['posto-a-mao'])
    expect(s().map.regions.find((r) => r.id === SALA)?.planta).toBeUndefined()
  })

  it('camada Paredes travada recusa a planta e o Tirar, com o aviso', () => {
    s().porPlanta(pedido(0), 'planta:sala:1')
    s().toggleLayerLock('paredes')
    const antes = s().map
    const passos = s().past.length

    expect(s().porPlanta(pedido(1), 'planta:sala:2')).toBeNull()
    expect(s().tirarAPlanta(SALA)).toBeNull()

    expect(s().map).toBe(antes)
    expect(s().past.length).toBe(passos)
    expect(useToastStore.getState().toasts.map((t) => t.text)).toContain('A camada Paredes está travada')
  })
})
