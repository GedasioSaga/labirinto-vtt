import { type MapData, type RegionPoint } from '../../types/map'
import { type Exploration } from '../../lib/exploration'
import { filterFloorMemory, type FloorMemoryView, type PlanMemory } from '../../lib/fogFilter'
import { estilosSomados } from '../../lib/nevoa/estiloParaJogador'
import { moveisQueFicaram } from '../../lib/nevoa/moveisLembrados'
import { drawingSamplePoints, floorPieceSamples, interiorSamples, mostly, propSamplePoints, stairSamples, wallSamples } from '../../lib/nevoa/amostras'
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import { type PlayerMemory } from '../memoriaNoHost'
import { cavernaSemAsSalas, cavernasSomadas } from '../../lib/nevoa/cavernaEscondida'
import { aguasSomadas } from '../../lib/nevoa/aguaLembrada'
import { somadas as somarItens } from '../../lib/nevoa/memoriaDaPlanta'
import { terrenosSomados } from '../../lib/nevoa/terrenoLembrado'
import { ruasSomadas } from '../../lib/nevoa/ruasLembradas'
import { relevosSomados } from '../../lib/nevoa/relevoEscondido'
import { explorationGrewSince, planOfSent } from '../telaEnviadaNoHost'
import { allScenes, type HostWorld } from './mundoDaSessao'

// PLANTA LEMBRADA NA SESSÃO: o que a aba de outro andar mostra é o que o jogador viu lá, nunca o
// andar de agora (0.6.39). Aqui a planta de uma memória é guardada quando o recorte principal não a
// guardou (mesa retomada, mapa de papel) e acompanha a memória que troca de dono ou de tamanho.

export interface ContextoDaPlantaLembrada {
  bitsAtLastCut: WeakMap<PlayerMemory, Uint8Array>
  pinAudiences: Map<string, Set<string>>
  enteredRooms: Map<string, Map<string, Set<string>>>
  /** A sala nasceu de uma mesa guardada com explorado: só aí importa como os andares estavam na volta. */
  mesaGuardada: boolean
}

export function somarPlantas(antiga: PlanMemory, nova: PlanMemory): PlanMemory {
  return {
    walls: somarItens(antiga.walls, nova.walls),
    floor: somarItens(antiga.floor, nova.floor),
    regions: somarItens(antiga.regions, nova.regions),
    drawings: somarItens(antiga.drawings, nova.drawings),
    markers: somarItens(antiga.markers, nova.markers),
    lines: somarItens(antiga.lines, nova.lines),
    stairs: somarItens(antiga.stairs, nova.stairs),
    pins: somarItens(antiga.pins, nova.pins),
    construcoes: somarItens(antiga.construcoes ?? new Map(), nova.construcoes ?? new Map()),
    casas: somarItens(antiga.casas ?? new Map(), nova.casas ?? new Map()),
    quintal: somarItens(antiga.quintal ?? new Map(), nova.quintal ?? new Map()),
    ...(antiga.caverna === undefined && nova.caverna === undefined ? {} : { caverna: cavernasSomadas(antiga.caverna, nova.caverna) }),
    ...(antiga.relevo === undefined && nova.relevo === undefined ? {} : { relevo: relevosSomados(antiga.relevo, nova.relevo) }),
    ...(antiga.aguas === undefined && nova.aguas === undefined ? {} : { aguas: aguasSomadas(antiga.aguas, nova.aguas) }),
    ...(antiga.terreno === undefined && nova.terreno === undefined ? {} : { terreno: terrenosSomados(antiga.terreno, nova.terreno) }),
    ...(antiga.ruas === undefined && nova.ruas === undefined ? {} : { ruas: ruasSomadas(antiga.ruas, nova.ruas) }),
    ...(antiga.estilo === undefined && nova.estilo === undefined ? {} : { estilo: estilosSomados(antiga.estilo, nova.estilo) }),
  }
}

type SalasFechadas = Pick<PlayerMemory, 'secretasFechadas'>

/**
 * SOMAR A LEMBRANÇA DE DUAS JOGADORAS ("Passar fichas e mapa a…"): as salas secretas fechadas para `uma` e abertas para a `outra`,
 * com o contorno. O que é dessas salas não entra na soma: cada uma segue com o que ela mesma viu. Quem ainda não recebeu tela
 * nenhuma do lugar não tem o que comparar, e o primeiro recorte dela é que apaga a sala aberta.
 */
export function salasFechadasSoPara(uma: SalasFechadas, outra: SalasFechadas): Map<string, RegionPoint[]> {
  const abertas = outra.secretasFechadas
  if (uma.secretasFechadas === undefined || abertas === undefined) return new Map()
  return new Map([...uma.secretasFechadas].filter(([id]) => !abertas.has(id)))
}

/** `somarPlantas` sem o que mora nas `salas`, pela régua da sala secreta no recorte: a maioria das amostras lá dentro. */
export function somarPlantasSemAsSalas(minha: PlanMemory, dela: PlanMemory, salas: ReadonlyMap<string, readonly RegionPoint[]>): PlanMemory {
  if (salas.size === 0) return somarPlantas(minha, dela)
  const contornos = [...salas.values()]
  const naSala = (p: RegionPoint): boolean => contornos.some((contorno) => pointInPolygonInclusive(p, contorno))
  const fora = <T>(itens: ReadonlyMap<string, T>, pontosDe: (item: T) => readonly RegionPoint[]): Map<string, T> => new Map([...itens].filter(([, item]) => !mostly(pontosDe(item), naSala)))
  return somarPlantas(minha, {
    ...dela,
    walls: fora(dela.walls, wallSamples),
    floor: fora(dela.floor, floorPieceSamples),
    regions: new Map([...fora(dela.regions, (r) => interiorSamples(r.points, r.points))].filter(([id]) => !salas.has(id))),
    drawings: fora(dela.drawings, drawingSamplePoints),
    markers: fora(dela.markers, (m) => [{ x: m.cx, y: m.cy }]),
    lines: fora(dela.lines, (l) => l.points),
    stairs: fora(dela.stairs, stairSamples),
    pins: fora(dela.pins, (p) => [{ x: p.x, y: p.y }]),
    construcoes: fora(dela.construcoes ?? new Map(), propSamplePoints),
    ...(dela.caverna === undefined ? {} : { caverna: cavernaSemAsSalas(dela.caverna, contornos) }),
  })
}

/** MESA RETOMADA: os móveis que ele lembrava e que `map` ainda tem como ele os viu voltam para a planta. Antes do primeiro recorte. */
export function devolverMoveis(memory: PlayerMemory, map: MapData): void {
  if (memory.moveisGuardados === undefined) return
  memory.plan = { ...memory.plan, construcoes: moveisQueFicaram(map.props, memory.moveisGuardados) }
  memory.moveisGuardados = undefined
}

/** Só as células que `antes` não tinha. Sem os contornos: o da Sala dada cobre também o pedaço dela que ele já lembrava. */
function soCelulasNovas(exp: Exploration, antes: Uint8Array): Exploration {
  return { ...exp, bits: exp.bits.map((byte, i) => byte & ~antes[i]), rings: [], ringVertices: 0 }
}

export function criarPlantaLembradaNaSessao({ bitsAtLastCut, pinAudiences, enteredRooms, mesaGuardada }: ContextoDaPlantaLembrada) {
  /** MESA RETOMADA: os andares como estavam quando a mesa voltou, pelo id do mapa. `null` = a sala ainda não viu o mundo. */
  let andaresDaVolta: ReadonlyMap<string, MapData> | null = mesaGuardada ? null : new Map()
  /** A memória que veio da mesa guardada e o andar de quando a mesa voltou: é dele que sai a primeira planta. */
  const mapaDaVolta = new WeakMap<PlayerMemory, MapData>()

  /**
   * O primeiro mundo que a sala vê: a mesa guardada não traz a planta (só o explorado), e o que o mestre mudar daqui em
   * diante não é lembrança de ninguém. A ponte pede a lista de jogadores assim que a sala abre.
   */
  const verAVoltaDaMesa = (world: HostWorld): ReadonlyMap<string, MapData> =>
    (andaresDaVolta ??= new Map(allScenes(world).flatMap(({ map }): [string, MapData][] => (map.andar === undefined ? [] : [[map.id, map]]))))

  const voltouComAMesa = (memory: PlayerMemory, mapId: string, world: HostWorld): void => {
    const map = verAVoltaDaMesa(world).get(mapId)
    if (map !== undefined) mapaDaVolta.set(memory, map)
  }

  /** O explorado não cresceu desde que a planta foi guardada: ela conta tudo o que ele lembra. */
  const plantaEmDia = (memory: PlayerMemory): boolean => !explorationGrewSince(memory.exp, bitsAtLastCut.get(memory))

  const guardarPlanta = (memory: PlayerMemory, plan: PlanMemory): void => {
    memory.plan = plan
    bitsAtLastCut.set(memory, memory.exp.bits.slice())
  }

  /** A memória virou outro objeto (o mapa mudou de tamanho, outro jogador a recebeu): a planta guardada vai junto. */
  const levarPlanta = (de: PlayerMemory, para: PlayerMemory): void => {
    const volta = mapaDaVolta.get(de)
    if (volta !== undefined) mapaDaVolta.set(para, volta)
    if (plantaEmDia(de)) guardarPlanta(para, de.plan)
  }

  /**
   * O andar `map` pela memória dele, sem visão. O explorado que cresceu sem ele ver ganha planta aqui, uma vez: a
   * memória nunca recortada, inteira (do andar de quando a mesa voltou, se veio dela); a já recortada, só as células
   * novas, que SOMAM: o mapa de papel de uma Sala não troca o resto do andar pelo de agora.
   */
  const vistaDoAndar = (playerId: string, map: MapData, memory: PlayerMemory): FloorMemoryView => {
    const recortar = (mapa: MapData, exp: Exploration, remembered: PlanMemory | undefined): FloorMemoryView =>
      filterFloorMemory(mapa, exp, memory.doors, {
        // "QUEM VÊ": pino escolhido só para outro jogador não sai nem pela memória do andar.
        pinAudiences,
        playerId,
        seenRooms: memory.seenRooms,
        enteredRooms: enteredRooms.get(playerId)?.get(map.id),
        discoveredSecretRooms: memory.secretRooms,
        remembered,
        seenMarks: memory.marcas,
      })
    devolverMoveis(memory, mapaDaVolta.get(memory) ?? map)
    if (!plantaEmDia(memory)) {
      const antes = bitsAtLastCut.get(memory)
      if (antes !== undefined && antes.length === memory.exp.bits.length) {
        guardarPlanta(memory, somarPlantas(memory.plan, planOfSent(map, recortar(map, soCelulasNovas(memory.exp, antes), undefined).map)))
      } else {
        const fonte = mapaDaVolta.get(memory) ?? map
        const daFonte = recortar(fonte, memory.exp, undefined)
        guardarPlanta(memory, { ...planOfSent(fonte, daFonte.map), ...daFonte.doTerreno, construcoes: memory.plan.construcoes })
      }
    }
    return recortar(map, memory.exp, memory.plan)
  }

  return { verAVoltaDaMesa, voltouComAMesa, plantaEmDia, guardarPlanta, levarPlanta, vistaDoAndar }
}
