import { describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { addDoorOnWall, addRoom, createEmptyMap, setWallDoor, tirarPorta } from '../lib/mapFactory'
import type { MapData, Region, Wall } from '../types/map'
import { chegadaDoSom } from './somPelaPorta'
import { mapaComVaoDasPortas, paredesComVaoDasPortas } from './vaoDaPorta'

/**
 * O VÃO DA PORTA VALE PARA AS DUAS PAREDES DA DIVISA: a regra pura. Sala Oeste (0 a 512) e Sala Leste (512 a 1024)
 * coladas, cada uma com a sua parede em x = 512, e a porta posta na da Oeste, em y = 160.
 */
const G = 64
const PORTA = { x: 512, y: 160 }

function coladas(xDaLeste = 512): MapData {
  const oeste = buildRoomFromDraft('oeste', ['o0', 'o1', 'o2', 'o3'], { x: 0, y: 0 }, { x: 512, y: 384 })
  const leste = buildRoomFromDraft('leste', ['l0', 'l1', 'l2', 'l3'], { x: xDaLeste, y: 0 }, { x: 1024, y: 384 })
  return addRoom(addRoom(createEmptyMap('m-divisa', 'Divisa', 20, 10, G), oeste.region, oeste.walls), leste.region, leste.walls)
}

const comPorta = (map: MapData, parede = 'o1', ponto = PORTA): MapData => addDoorOnWall(map, parede, ponto, 32, 'normal')
const portaDe = (map: MapData): Wall => {
  const porta = map.walls.find((w) => w.door !== null)
  if (porta === undefined) throw new Error('esperava a porta')
  return porta
}
const daLeste = (walls: readonly Wall[]): Wall[] => walls.filter((w) => w.regionId === 'leste' && w.regionEdgeIndex === 3)
/** Alguma parede de `walls`, fora a porta, cobre a altura `y` da divisa? */
const tapa = (walls: readonly Wall[], y: number): boolean =>
  walls.some((w) => w.door === null && Math.abs(w.x1 - 512) < 3 && Math.abs(w.x2 - 512) < 3 && Math.min(w.y1, w.y2) < y && Math.max(w.y1, w.y2) > y)

describe('o vão da porta', () => {
  it('abre a parede da outra sala no trecho da porta, sem mudar o mapa guardado; tirar a porta a fecha', () => {
    const semPorta = coladas()
    // Nada tapa nada: a mesma lista, para quem guarda conta por referência.
    expect(paredesComVaoDasPortas(semPorta.walls)).toBe(semPorta.walls)
    expect(mapaComVaoDasPortas(semPorta)).toBe(semPorta)

    // A sala redimensionada à mão deixa a divisa a quase 1 px: é a porta tapada que os mapas prontos têm.
    for (const xDaLeste of [512, 512.956]) {
      const map = comPorta(coladas(xDaLeste))
      const aberto = paredesComVaoDasPortas(map.walls)
      expect(tapa(map.walls, 160), `o mapa guardado, x=${xDaLeste}`).toBe(true)
      expect(tapa(aberto, 160), `a porta, x=${xDaLeste}`).toBe(false)
      expect([140, 180].map((y) => tapa(aberto, y)), `os lados, x=${xDaLeste}`).toEqual([true, true])
      // O 1º pedaço é a mesma parede, mais curta; as pontas de fora não saem do lugar.
      const pedacos = daLeste(aberto)
      expect(pedacos).toHaveLength(2)
      expect(pedacos.filter((w) => w.id === 'l3')).toHaveLength(1)
      expect(pedacos.flatMap((w) => [w.y1, w.y2]).map(Math.round).sort((a, b) => a - b)).toEqual([0, 144, 176, 384])
      // Abrir e fechar a porta não troca os pedaços: a mesma parede por referência.
      const fechada = setWallDoor(map, portaDe(map).id, { open: true, locked: false, kind: 'normal' })
      expect(daLeste(paredesComVaoDasPortas(fechada.walls))).toEqual(pedacos)
      expect(daLeste(paredesComVaoDasPortas(fechada.walls))[0]).toBe(pedacos[0])
      const semAPorta = tirarPorta(map, portaDe(map).id)
      expect(paredesComVaoDasPortas(semAPorta.walls)).toBe(semAPorta.walls)
    }

    // Só em parte: a parede solta que cobre metade da porta perde só essa metade; a que só encosta no batente, nada.
    const map = comPorta(coladas(576))
    const solta = (id: string, y1: number, y2: number): Wall => ({ id, x1: 512, y1, x2: 512, y2, blocksLight: true, blocksMove: true, door: null })
    const meia = paredesComVaoDasPortas([...map.walls, solta('meia', 160, 300), solta('encosta', 40, 145)])
    expect(meia.filter((w) => w.id === 'meia').map((w) => [Math.round(w.y1), Math.round(w.y2)])).toEqual([[176, 300]])
    expect(meia.find((w) => w.id === 'encosta')).toMatchObject({ y1: 40, y2: 145 })
  })

  it('a secreta não abre nada, e a barreira invisível, a passagem e a parede de outro andar ficam como estão', () => {
    const map = comPorta(coladas())
    const secreta = setWallDoor(map, portaDe(map).id, { open: true, locked: false, kind: 'normal', secret: true })
    expect(paredesComVaoDasPortas(secreta.walls)).toBe(secreta.walls)
    const trocada = (campos: Partial<Wall>): Wall[] => map.walls.map((w) => (w.id === 'l3' ? { ...w, ...campos } : w))
    for (const campos of [{ hidden: true }, { blocksMove: false }, { blocksLight: false }, { piso: 1 }]) {
      const walls = trocada(campos)
      expect(paredesComVaoDasPortas(walls), JSON.stringify(campos)).toBe(walls)
    }
    // Trancada também abre a outra parede: quem segura é ela.
    const trancada = setWallDoor(map, portaDe(map).id, { open: false, locked: true, kind: 'normal' })
    expect(tapa(paredesComVaoDasPortas(trancada.walls), 160)).toBe(false)
  })

  it('o som da sala sai pela porta aberta da divisa, claro, e pela fechada, abafado', () => {
    const map = comPorta(coladas())
    const comSom = { ...map, regions: map.regions.map((r): Region => (r.id === 'oeste' ? { ...r, som: { fonte: 'pronto:maquina', volume: 0.8, alcance: 20, texto: 'Marteladas' } } : r)) }
    const ouve = (m: MapData) => {
      const oeste = m.regions.find((r) => r.id === 'oeste')
      return oeste === undefined ? null : chegadaDoSom(m, oeste, { x: 672, y: 160 }, { conhece: true })
    }
    const aberta = ouve(setWallDoor(comSom, portaDe(comSom).id, { open: true, locked: false, kind: 'normal' }))
    const fechada = ouve(comSom)
    expect(aberta).toMatchObject({ portas: 0, abafado: false })
    expect(fechada).toMatchObject({ portas: 1, abafado: true })
  })
})
