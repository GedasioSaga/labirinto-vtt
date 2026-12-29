import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import * as mapFactory from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { gradeDaSala, doQuadroAoMundo, noPoligono, noQuadro, type GradeDaSala } from '../regras/interior/gradeDaSala'
import { casaPlanejada, type PortaDaRua } from '../regras/interior/planta/casaPlanejada.fixture'
import { ehChaoDeComodo } from '../regras/interior/planta/chaoDosComodos'
import type { PlantaGerada } from '../regras/interior/planta/gerador'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../regras/interior/salasDeProva.fixture'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../types/map'
import type { PadraoDaZona } from '../types/mapa/epoca'
import type { PedidoDaPlantaNaCasa } from './mapa/plantaNaCasa'
import { useMapStore } from './mapStore'

/**
 * O CHÃO DO QUINTAL (24/12/2026): o quintal da planta saía com o piso de madeira da casa. Ele nasce de terra (pobre) ou
 * de grama (média e rica), pintado só nele, no mesmo passo do Ctrl+Z da planta; "Tirar a planta" devolve o chão, o chão
 * anda com a casa e a jogadora recebe a mesma pintura, sem a marca da casa.
 *
 * Desde o "Chão por cômodo" (24/12/2026, o conselho dos cômodos, item 15) a planta pinta também a cozinha e o banheiro, com
 * a mesma marca: aqui o quintal se separa deles pela regra da casa (`ehChaoDeComodo`).
 */

const s = () => useMapStore.getState()
const SALA = 'sala'
const PORTA: PortaDaRua = { aresta: 2, casa: 12 }
const MADEIRA: PinceladaDeTextura = { id: 'piso', tipo: 'balde', textura: 'assoalho-claro', forca: 1, alvo: { tipo: 'regiao', id: SALA } }

let grade: GradeDaSala
const conjuntos = new Map<PadraoDaZona, readonly PlantaGerada[]>()

const comQuintal = (padrao: PadraoDaZona): PlantaGerada[] => (conjuntos.get(padrao) ?? []).filter((p) => p.comodos.some((c) => c.comodo.uso === 'quintal'))
const pedido = (planta: PlantaGerada, padrao: PadraoDaZona): PedidoDaPlantaNaCasa => ({ salaId: SALA, planta, epoca: 'medieval', padrao })
const centro = (i: number): RegionPoint => doQuadroAoMundo(grade.quadro, noQuadro(grade, (i % grade.colunas) + 0.5, Math.floor(i / grade.colunas) + 0.5))

/** Os passos do chão do quintal de uma casa: a pintura por área que a planta pôs, fora a dos cômodos de lavar. */
const doQuintal = (map: MapData, casa = SALA): { textura: string; pontos: RegionPoint[] }[] =>
  (map.texturas ?? []).flatMap((t) => (t.tipo === 'balde' && t.planta?.casa === casa && t.alvo.tipo === 'area' && !ehChaoDeComodo(t, casa) ? [{ textura: t.textura, pontos: t.alvo.pontos }] : []))
const pintada = (map: MapData, p: RegionPoint, casa = SALA): boolean => doQuintal(map, casa).some((t) => noPoligono(p, t.pontos))

function conferirOQuintal(map: MapData, planta: PlantaGerada, textura: string): void {
  expect([...new Set(doQuintal(map).map((t) => t.textura))]).toEqual([textura])
  for (const { comodo, casas } of planta.comodos) {
    const certas = casas.filter((i) => pintada(map, centro(i)) === (comodo.uso === 'quintal'))
    expect(certas.length, comodo.id).toBe(casas.length)
  }
}

beforeAll(() => {
  const sala = salaDeProva({ nome: 'casa', pontos: retangulo(31, 15), portas: [PORTA] })
  const g = gradeDaSala(sala.mapa, SALA)
  if (g === null) throw new Error('a casa de prova sem grade')
  grade = g
  // A 31x15 pobre tem o quintal do fundo em toda planta; a média, em algumas das vezes.
  for (const padrao of ['pobre', 'medio'] as const) {
    conjuntos.set(padrao, [1, 2, 3].flatMap((vez) => casaPlanejada('casa', 31, 15, PORTA, 'medieval', padrao, vez)?.conjunto ?? []))
  }
  // Seis plantas geradas aqui: na máquina lenta do GitHub elas passam dos 10 s de sempre, e o arquivo inteiro caía sem rodar.
}, 60_000)

beforeEach(() => {
  const sala = salaDeProva({ nome: 'casa', pontos: retangulo(31, 15), portas: [PORTA] })
  s().loadMap({ ...mapFactory.createEmptyMap('m', 'M', 90, 60, GRADE_DE_PROVA), regions: sala.mapa.regions, walls: sala.mapa.walls, texturas: [MADEIRA] })
})

describe('o chão do quintal', () => {
  it('nasce de terra ou de grama só no quintal, num passo do Ctrl+Z; trocar e tirar a planta devolvem o piso', () => {
    const [umaPobre, outraPobre] = comQuintal('pobre')
    const [media] = comQuintal('medio')
    if (umaPobre === undefined || outraPobre === undefined || media === undefined) throw new Error('faltou planta com quintal')

    s().porPlanta(pedido(umaPobre, 'pobre'), 'planta:sala:1')
    conferirOQuintal(s().map, umaPobre, 'terra')
    const posto = s().map.texturas
    s().undo()
    expect(s().map.texturas).toEqual([MADEIRA])
    s().redo()
    expect(s().map.texturas).toEqual(posto)

    s().outrosMoveis({ ...pedido(umaPobre, 'pobre'), vez: 2 }, 'planta:sala:1')
    expect(s().map.texturas).toEqual(posto)
    s().porPlanta(pedido(outraPobre, 'pobre'), 'planta:sala:2')
    conferirOQuintal(s().map, outraPobre, 'terra')
    s().porPlanta(pedido(media, 'medio'), 'planta:sala:3')
    conferirOQuintal(s().map, media, 'grama')

    s().tirarAPlanta(SALA)
    expect(s().map.texturas).toEqual([MADEIRA])
  })

  it('vai e volta do arquivo, anda, gira e se copia com a casa, e sai com ela', () => {
    const [planta] = comQuintal('pobre')
    if (planta === undefined) throw new Error('faltou planta com quintal')
    s().porPlanta(pedido(planta, 'pobre'), 'planta:sala:1')
    const chao = doQuintal(s().map)
    s().loadMap(deserializeMap(serializeMap(s().map)))
    expect(doQuintal(s().map)).toEqual(chao)

    const anda = (dx: number, dy: number) => chao.map((t) => ({ ...t, pontos: t.pontos.map((p) => ({ x: p.x + dx, y: p.y + dy })) }))
    s().setSelection([{ kind: 'region', id: SALA }])
    s().duplicateSelected()
    const copia = s().map.regions.find((r) => r.id !== SALA && r.parentId === undefined)
    if (copia === undefined) throw new Error('a casa não foi copiada')
    s().moveRegion(copia.id, 1600, 960)
    const [dx, dy] = [copia.points[0].x - (s().map.regions.find((r) => r.id === SALA)?.points[0].x ?? 0) + 1600, copia.points[0].y - (s().map.regions.find((r) => r.id === SALA)?.points[0].y ?? 0) + 960]
    expect(doQuintal(s().map, copia.id)).toEqual(anda(dx, dy))
    expect(doQuintal(s().map)).toEqual(chao)

    // Girada um quarto de volta, o quintal segue debaixo dos móveis dele.
    const doGiro = s().map.props.filter((p) => p.planta?.casa === copia.id && pintada(s().map, p, copia.id)).map((p) => p.id)
    expect(doGiro.length).toBeGreaterThan(0)
    s().setRoomRotation(copia.id, 90)
    expect(s().map.props.filter((p) => p.planta?.casa === copia.id && pintada(s().map, p, copia.id)).map((p) => p.id)).toEqual(doGiro)

    s().setSelection([{ kind: 'region', id: copia.id }])
    s().removeSelected()
    expect(doQuintal(s().map, copia.id)).toEqual([])
    expect(doQuintal(s().map)).toEqual(chao)
  })

  it('a jogadora no quintal recebe a mesma pintura do mestre, sem a marca da casa', () => {
    const [planta] = comQuintal('pobre')
    if (planta === undefined) throw new Error('faltou planta com quintal')
    s().porPlanta(pedido(planta, 'pobre'), 'planta:sala:1')
    const noQuintal = planta.comodos.find((c) => c.comodo.uso === 'quintal')?.casas[0]
    const naSala = planta.comodos.find((c) => c.comodo.uso === 'salaDeEstar')?.casas[0]
    const naCozinha = planta.comodos.find((c) => c.comodo.uso === 'cozinha')?.casas[0]
    if (noQuintal === undefined || naSala === undefined || naCozinha === undefined) throw new Error('faltou o cômodo')
    const vista = (i: number) => {
      const map: MapData = { ...s().map, tokens: [{ id: 't', characterId: null, name: 'Ana', ...centro(i), size: 1, image: null }] }
      return (filterMapForPlayer(map, 'p', { p: ['t'] }, 40 * GRADE_DE_PROVA).map.texturas ?? []).filter((t) => t.tipo === 'balde' && t.alvo.tipo === 'area')
    }
    const semMarca = (deComodo: boolean) =>
      (s().map.texturas ?? []).flatMap((t) => (t.tipo === 'balde' && t.planta !== undefined && ehChaoDeComodo(t, SALA) === deComodo ? [{ id: t.id, tipo: t.tipo, textura: t.textura, forca: t.forca, alvo: t.alvo }] : []))
    expect(semMarca(false).length).toBeGreaterThan(0)
    expect(vista(noQuintal)).toEqual(semMarca(false))
    // A lajota da cozinha chega a quem está nela; quem está no quintal ainda não viu o cômodo.
    expect(semMarca(true).length).toBeGreaterThan(0)
    expect(vista(naCozinha)).toEqual(semMarca(true))
    // Da sala ela não sabe que há um quintal, que fica atrás de porta fechada: só vê a lajota, pela porta aberta da cozinha.
    const abre = (a: string, b: string) => planta.portas.some((d) => d.aberta && [a, b].every((uso) => d.comodos.some((k) => planta.comodos[k].comodo.uso === uso)))
    expect([abre('salaDeEstar', 'cozinha'), abre('salaDeEstar', 'quintal')]).toEqual([true, false])
    expect(vista(naSala)).toEqual(semMarca(true))
  })
})
