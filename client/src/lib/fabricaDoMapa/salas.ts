/**
 * Geometria das salas: criar e apagar, mexer nos pontos, vincular e suavizar as
 * paredes, aninhar sala dentro de sala, mover, girar e redimensionar.
 *
 * Saiu de `lib/mapFactory.ts` (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md)
 * sem mudar uma linha das funções. Quem chama continua importando de `mapFactory`,
 * que reexporta daqui.
 */
import type { MapData, NoPiso, Wall, Region, RegionPoint, RoomMeta, Prop } from '../../types/map'
import type { Point } from '../../pixi/world'
import { syncLinkedWallsToPoints, remapForInsert, remapForRemove, translateLinkedWalls, previousEdgeIndex } from '../roomLink'
import { simplifyPolygon, chaikinSmooth } from '../regionSmoothing'
import { chaoNoLugar, comOChaoDaPlanta } from '../chaoDaPlanta'
import { semOQueMoraNasSalas } from '../moraNaSala'
import { pisoDe } from '../pisoDaEntidade'
import { ancestorsOf, edgesCoveredByParent, findContainingRoom, insertIndexAfterSubtree, pointInPolygonInclusive, subtreeDoPiso, subtreeIds } from '../roomNesting'
import {
  isAxisAlignedRect, rectCornerShift, resizeRoomCornerInOwnAxis, resizeRoomDimensions as resizeRoomDimensionsPoints, type RoomCorner,
} from '../roomOps'
import {
  isQuarterAngle, normalizeRotation, quarterAngleGridShift, roomCentroid, roomRotationOf, rotatePointAround, rotateVector, rotationDelta,
  rotationPivot, rotationTrig, withoutRotationNoise, type RotationTrig,
} from '../roomRotation'
import { canInteract } from '../itemTransform'
import { comPontaDaCurva, curvasNoVertice, pedacosDaParede } from '../../regras/paredeCurva/noMapa'
import { addDoorOnWall } from './portas'
import { comOSegredoDeBaixo } from '../../regras/interior/oQueEstaEmCima'
import { comOSegredoDaSala, NINGUEM_VIU, type OQueAMesaViu } from '../../regras/salaSecretaApagada'

export function addRegion(map: MapData, region: Region): MapData {
  return { ...map, regions: [...map.regions, region] }
}

/**
 * Apaga a região e, se for Sala com sub-salas, a subárvore inteira com as paredes vinculadas, as peças da planta e o
 * que morava nelas (o chão do balde, a gente, o gatilho, a esteira e a água que sobe: `lib/moraNaSala.ts`). A sala e a
 * parede de OUTRO piso presas a ela (mapa gravado até 22/12/2026) ficam onde estão, soltas (`subtreeDoPiso`).
 * O que o mestre pôs à mão dentro da sala secreta fica no mapa e passa a secreto (`comOSegredoDaSala`), menos o que `viu` diz
 * que algum jogador já conhecia.
 */
export function removeRegion(map: MapData, regionId: string, viu: OQueAMesaViu = NINGUEM_VIU): MapData {
  const ids = subtreeDoPiso(map.regions, regionId)
  const planta = pecasDaPlantaDaCasa(map, regionId)
  const apagada = map.regions.find((r) => r.id === regionId)
  const deOutroPiso = (item: NoPiso): boolean => apagada !== undefined && pisoDe(item) !== pisoDe(apagada)
  const daSala = (w: Wall): boolean => w.regionId !== undefined && ids.has(w.regionId)
  const semASala: MapData = {
    ...semOQueMoraNasSalas(map, ids),
    regions: map.regions
      .filter((r) => !ids.has(r.id))
      .map((r) => (r.parentId !== undefined && ids.has(r.parentId) ? soltaDaCasaApagada(map.regions, r, viu) : r)),
    walls: map.walls
      .filter((w) => (!daSala(w) || deOutroPiso(w)) && !planta.paredes.has(w.id))
      .map((w) => (daSala(w) ? paredeSolta(w) : w)),
    props: planta.moveis.size === 0 ? map.props : map.props.filter((p) => !planta.moveis.has(p.id)),
  }
  // O que o mestre pôs à mão em cima de um móvel da planta fica; se o móvel era secreto, continua fora da vista.
  return comOSegredoDaSala(map, comOSegredoDeBaixo(map, semASala, [...planta.moveis], viu.descobertas), viu)
}

/** A sala de outro piso que perdeu a de fora. Se era só a de fora que a escondia do jogador, ela mesma passa a ser oculta. */
function soltaDaCasaApagada(regions: readonly Region[], sala: Region, { descobertas }: OQueAMesaViu): Region {
  const { parentId: _apagada, ...solta } = sala
  return ancestorsOf(regions, sala.id).some((r) => (r.secret === true && !descobertas.has(r.id)) || r.hidden === true) ? { ...solta, secret: true } : solta
}

function paredeSolta(wall: Wall): Wall {
  const { regionId: _apagada, regionEdgeIndex: _aresta, ...solta } = wall
  return solta
}

/** As peças da planta que andam com uma casa: ids das paredes e dos móveis (`pecasDaPlantaDaCasa`). */
export interface PecasDaPlanta {
  readonly paredes: ReadonlySet<string>
  readonly moveis: ReadonlySet<string>
}

/**
 * As peças da PLANTA DA CASA (`Wall.planta`, `Prop.planta`; parte 5, P0b) que vão com a sala `regionId` quando ela é
 * movida, girada, apagada ou levada a outro piso: as marcadas com uma sala da subárvore, no piso DELA e dentro do
 * contorno dela (a parede com as duas pontas, o móvel com o centro; a borda conta). A planta não usa `regionId`
 * (vinculada, arrastar a divisória moveria a casa inteira), então vai por aqui, inteira, como a parede vinculada sem
 * aresta. Fica como hoje: a peça sem marca (a que o mestre pôs à mão) e a marcada que ele arrastou para fora da casa ou
 * levou a outro piso. EXPORTADA para `lib/areaSelection.ts` (a peça que a casa já levou não anda de novo pela seleção)
 * e `lib/pisos.ts`.
 */
export function pecasDaPlantaDaCasa(map: Pick<MapData, 'regions' | 'walls' | 'props'>, regionId: string): PecasDaPlanta {
  const ids = subtreeDoPiso(map.regions, regionId)
  const salas = new Map<string, Region>()
  for (const r of map.regions) if (ids.has(r.id)) salas.set(r.id, r)
  const dentro = (casa: string, peca: NoPiso, pontos: readonly RegionPoint[]): boolean => {
    const sala = salas.get(casa)
    return sala !== undefined && pisoDe(peca) === pisoDe(sala) && pontos.every((p) => pointInPolygonInclusive(p, sala.points))
  }
  const paredes = new Set<string>()
  for (const w of map.walls) {
    // A peça da parede de fora (`deFora`) vai pelo vínculo da sala, como a parede do mestre.
    if (w.planta !== undefined && w.planta.deFora !== true && dentro(w.planta.casa, w, [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }])) paredes.add(w.id)
  }
  const moveis = new Set<string>()
  for (const p of map.props) {
    if (p.planta !== undefined && dentro(p.planta.casa, p, [{ x: p.x, y: p.y }])) moveis.add(p.id)
  }
  return { paredes, moveis }
}

/**
 * O CADEADO DA SALA NO CONJUNTO (22/12/2026, bug 12): o que é da Sala travada e não vai sem ela. Sempre as paredes dela
 * (`regionId`): mexer numa mexe na Sala. E, quando a Sala iria junto (`iria`), também as paredes e os móveis da planta:
 * sem isso a seta levava só o miolo da casa, e o Delete a esvaziava. Escolhidos sem ela, continuam soltos: o cadeado é da
 * casa, não de cada cadeira.
 */
export function presasNaSalaTravada(map: Pick<MapData, 'regions' | 'walls' | 'props'>, iria: (sala: Region) => boolean): PecasDaPlanta {
  const travadas = map.regions.filter((sala) => !canInteract(sala))
  const ids = new Set(travadas.map((sala) => sala.id))
  const paredes = new Set(map.walls.filter((w) => w.regionId !== undefined && ids.has(w.regionId)).map((w) => w.id))
  const moveis = new Set<string>()
  for (const sala of travadas) {
    if (!iria(sala)) continue
    const pecas = pecasDaPlantaDaCasa(map, sala.id)
    for (const id of pecas.paredes) paredes.add(id)
    for (const id of pecas.moveis) moveis.add(id)
  }
  return { paredes, moveis }
}

/** Troca as peças da planta pelo que `naParede` e `noMovel` fazem; sem peça, a lista volta pela mesma referência. */
function comAsPecasDaPlanta(
  walls: Wall[],
  props: Prop[],
  pecas: PecasDaPlanta,
  naParede: (wall: Wall) => Wall,
  noMovel: (prop: Prop) => Prop,
): { walls: Wall[]; props: Prop[] } {
  return {
    walls: pecas.paredes.size === 0 ? walls : walls.map((w) => (pecas.paredes.has(w.id) ? naParede(w) : w)),
    props: pecas.moveis.size === 0 ? props : props.map((p) => (pecas.moveis.has(p.id) ? noMovel(p) : p)),
  }
}

/** O mapa com o chão que a planta das `casas` pintou (o quintal) noutro lugar; sem ele, o mesmo mapa. */
export function comOChaoLevado(map: MapData, casas: ReadonlySet<string>, onde: (p: RegionPoint) => RegionPoint): MapData {
  const texturas = comOChaoDaPlanta(map.texturas, casas, (passo) => chaoNoLugar(passo, onde))
  return texturas === map.texturas ? map : { ...map, texturas }
}

/** Sub-sala (`parentId` de uma sala existente) entra logo depois da subárvore da mãe: desenha por cima e ganha o clique. */
export function addRoom(map: MapData, region: Region, walls: Wall[]): MapData {
  const hasParent = region.parentId !== undefined && map.regions.some((r) => r.id === region.parentId)
  const index = hasParent && region.parentId !== undefined ? insertIndexAfterSubtree(map.regions, region.parentId) : map.regions.length
  const regions = [...map.regions.slice(0, index), region, ...map.regions.slice(index)]
  return { ...map, regions, walls: [...map.walls, ...walls] }
}

export function updateRegionPoint(map: MapData, regionId: string, index: number, x: number, y: number): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map

  const points = region.points.map((p, i) => (i === index ? { x, y } : p))
  const curvas = curvasNoVertice(map.walls, region, index)

  const comOVertice = {
    ...map,
    regions: map.regions.map((r) => (r.id === regionId ? { ...r, points } : r)),
    walls: syncLinkedWallsToPoints(map.walls, regionId, region.points, points),
  }
  // O lado curvo que acaba neste canto gira e estica inteiro com ele. A conta parte da curva de antes: aqui só o 1º pedaço esticou.
  return curvas.reduce((atual, { wallId, ponta }) => {
    const daCurva = new Map(pedacosDaParede(map.walls, wallId).map((w) => [w.id, w]))
    const deAntes = (w: Wall): Wall => {
      const velha = daCurva.get(w.id)
      return velha === undefined ? w : { ...velha, regionEdgeIndex: w.regionEdgeIndex }
    }
    return comPontaDaCurva({ ...atual, walls: atual.walls.map(deAntes) }, wallId, ponta, { x, y })
  }, comOVertice)
}

export function insertRegionPoint(
  map: MapData,
  regionId: string,
  afterEdgeIndex: number,
  x: number,
  y: number,
  newWallId: string,
): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map

  const { x: px, y: py } = insertPointOutsideDoor(map.walls, region, afterEdgeIndex, { x, y })
  const points = [
    ...region.points.slice(0, afterEdgeIndex + 1),
    { x: px, y: py },
    ...region.points.slice(afterEdgeIndex + 1),
  ]

  return {
    ...map,
    regions: map.regions.map((r) => (r.id === regionId ? { ...r, points } : r)),
    walls: remapForInsert(
      map.walls,
      regionId,
      afterEdgeIndex,
      newWallId,
      px,
      py,
      region.points[afterEdgeIndex],
      region.points[(afterEdgeIndex + 1) % region.points.length],
    ),
  }
}

/**
 * Vértice novo pedido dentro do vão de uma porta (o ponto do meio da aresta
 * cai no meio de porta centralizada) vai para a ponta mais próxima da porta:
 * a porta fica inteira numa das arestas novas. Porta que ocupa a aresta
 * inteira não tem ponta livre: o ponto fica onde foi pedido.
 */
function insertPointOutsideDoor(walls: readonly Wall[], region: Region, edge: number, point: Point): Point {
  const a = region.points[edge]
  const b = region.points[(edge + 1) % region.points.length]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return point
  const param = (p: Point) => ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2
  const t = param(point)
  for (const w of walls) {
    if (w.regionId !== region.id || w.regionEdgeIndex !== edge || w.door === null) continue
    const t1 = param({ x: w.x1, y: w.y1 })
    const t2 = param({ x: w.x2, y: w.y2 })
    const lo = Math.min(t1, t2)
    const hi = Math.max(t1, t2)
    if (t <= lo || t >= hi || (lo <= 0 && hi >= 1)) continue
    const end = t - lo <= hi - t ? lo : hi
    return { x: a.x + dx * end, y: a.y + dy * end }
  }
  return point
}

/** O lado que vai ser fundido com o vizinho deixa de ser pedaço de curva. */
function semCurvaNosLados(walls: Wall[], regionId: string, lados: readonly number[]): Wall[] {
  return walls.map((w) => {
    if (w.curva === undefined || w.regionId !== regionId || w.regionEdgeIndex === undefined || !lados.includes(w.regionEdgeIndex)) return w
    const { curva: _curva, ...reta } = w
    return reta
  })
}

export function removeRegionPoint(map: MapData, regionId: string, index: number): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map
  if (region.points.length <= 3) return map

  const n = region.points.length
  const prevPoint = region.points[previousEdgeIndex(index, n)]
  const nextPoint = region.points[(index + 1) % n]
  const points = region.points.filter((_, i) => i !== index)

  return {
    ...map,
    regions: map.regions.map((r) => (r.id === regionId ? { ...r, points } : r)),
    walls: remapForRemove(semCurvaNosLados(map.walls, regionId, [previousEdgeIndex(index, n), index]), regionId, index, n, prevPoint, nextPoint, region.points[index]),
  }
}

/**
 * Preenche os "buracos" no vínculo Região↔Parede: para cada aresta
 * `0..n-1` de `region.points` que ainda não tem nenhuma Wall com
 * `regionId`+`regionEdgeIndex` correspondentes, cria uma parede nova
 * traçando essa aresta. Parede já existente numa aresta não é tocada
 * (mesma referência) nem duplicada — a função só COMPLETA, nunca substitui.
 *
 * Se a região não existir, ou já tiver todas as arestas com parede,
 * devolve `map` pela mesma referência (sem mudança).
 */
export function linkRegionWalls(map: MapData, regionId: string): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map

  const n = region.points.length
  const linkedEdgeIndexes = new Set(
    map.walls.filter((w) => w.regionId === regionId).map((w) => w.regionEdgeIndex),
  )

  const newWalls: Wall[] = []
  for (let edgeIndex = 0; edgeIndex < n; edgeIndex += 1) {
    if (linkedEdgeIndexes.has(edgeIndex)) continue
    const from = region.points[edgeIndex]
    const to = region.points[(edgeIndex + 1) % n]
    newWalls.push({
      id: crypto.randomUUID(),
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      blocksLight: true,
      blocksMove: true,
      door: null,
      regionId,
      regionEdgeIndex: edgeIndex,
    })
  }

  if (newWalls.length === 0) return map

  return { ...map, walls: [...map.walls, ...newWalls] }
}

/**
 * Suaviza o contorno de uma Região: aplica `simplifyPolygon` (remove
 * ziguezague/serrilhado de pixel) e, em seguida, `chaikinSmooth` de 1
 * iteração (arredonda os cantos restantes) nos pontos atuais.
 *
 * Como a quantidade e a posição dos pontos mudam, qualquer parede já
 * vinculada a esta região (`wall.regionId === regionId`) perde sentido
 * geométrico — cada uma traçava uma aresta específica de `region.points`
 * que não existe mais do mesmo jeito. Por isso, SE a região tinha parede
 * vinculada, todas são removidas e um conjunto novo e completo nasce ao
 * redor do contorno suavizado, reaproveitando a mesma lógica de
 * `linkRegionWalls` (que preenche toda aresta sem parede) em vez de duplicar
 * a criação de Wall aqui. Se a região não tinha nenhuma parede vinculada, só
 * os pontos mudam — nenhuma parede é tocada.
 *
 * Região inexistente devolve `map` pela mesma referência.
 */
export function smoothRegion(map: MapData, regionId: string): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map

  return comContornosNovos(map, region, [{ ...region, points: chaikinSmooth(simplifyPolygon(region.points), 1) }])
}

/**
 * A REGIÃO COM OUTRA FORMA (Somar e Tirar com o pincel, na ficha dela). O primeiro pedaço fica com ela, e cada um dos outros vira uma região igual, com
 * o segredo e a aparência dela. A Sala não passa por aqui: as paredes, as portas e as salas de dentro dela pedem outra conta.
 */
export function comFormaDaRegiao(map: MapData, regionId: string, pedacos: readonly RegionPoint[][], novoId: () => string): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  const formas = pedacos.filter((p) => p.length >= 3)
  if (region === undefined || region.room !== undefined || formas.length === 0) return map
  return comContornosNovos(map, region, formas.map((points, k) => ({ ...region, id: k === 0 ? regionId : novoId(), points })))
}

/** O contorno guarda uma casa decimal: dois cantos mais perto que isto são o mesmo. */
const MESMO_CANTO_PX = 0.1

/**
 * `region` dá lugar a `novas`. Com parede na borda, cada lado que não mudou fica com a dele, e os outros ganham parede nova. Portas não somem: voltam no
 * ponto mais perto do contorno novo, com o mesmo tamanho, tipo e estado.
 */
function comContornosNovos(map: MapData, region: Region, novas: readonly Region[]): MapData {
  const comNovas: MapData = { ...map, regions: map.regions.flatMap((r) => (r.id === region.id ? novas : [r])) }
  const antigas = map.walls.filter((w) => w.regionId === region.id)
  if (antigas.length === 0) return comNovas

  const mesmo = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= MESMO_CANTO_PX
  const noLadoDeAntes = (w: Wall): Wall | undefined => {
    if (w.regionEdgeIndex === undefined) return undefined
    const [a, b] = [region.points[w.regionEdgeIndex], region.points[(w.regionEdgeIndex + 1) % region.points.length]]
    for (const { id, points } of novas) {
      const lado = points.findIndex((p, k) => mesmo(p, a) && mesmo(points[(k + 1) % points.length], b))
      if (lado >= 0) return { ...w, regionId: id, regionEdgeIndex: lado }
    }
    return undefined
  }
  const ficam = antigas.flatMap((w) => noLadoDeAntes(w) ?? [])
  const ficou = new Set(ficam.map((w) => w.id))
  const ids = new Set(novas.map((r) => r.id))
  const comParedes = novas.reduce((acc, r) => linkRegionWalls(acc, r.id), { ...comNovas, walls: [...map.walls.filter((w) => w.regionId !== region.id), ...ficam] })
  return antigas.filter((w) => w.door !== null && !ficou.has(w.id)).reduce((acc, porta) => restoreDoorOnRegion(acc, ids, porta), comParedes)
}

function distancePointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function restoreDoorOnRegion(map: MapData, regionIds: ReadonlySet<string>, doorWall: Wall): MapData {
  const door = doorWall.door
  if (!door) return map
  const mid = { x: (doorWall.x1 + doorWall.x2) / 2, y: (doorWall.y1 + doorWall.y2) / 2 }
  const length = Math.hypot(doorWall.x2 - doorWall.x1, doorWall.y2 - doorWall.y1)
  let best: Wall | null = null
  let bestDistance = Infinity
  for (const w of map.walls) {
    if (w.regionId === undefined || !regionIds.has(w.regionId) || w.door !== null) continue
    const d = distancePointToSegment(mid, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })
    if (d < bestDistance) {
      best = w
      bestDistance = d
    }
  }
  if (!best) return map
  const before = new Set(map.walls.map((w) => w.id))
  const withDoor = addDoorOnWall(map, best.id, mid, length, door.kind)
  return {
    ...withDoor,
    walls: withDoor.walls.map((w) => (!before.has(w.id) && w.door !== null ? { ...w, door: { ...door } } : w)),
  }
}

/**
 * Recalcula a Sala de fora de `regionId` depois de mover: a sala mais funda
 * DO MESMO PISO que contém a movida (fora da própria subárvore; a casa do
 * térreo não é mãe do quarto de cima) vira mãe e a subárvore vai
 * para logo depois da subárvore dela no array; fora de todas vira sala de
 * topo, no mesmo lugar do array. Cor não muda. Quem ganha mãe perde a parede
 * lisa do lado que a dela já fecha (`semParedesQueAMaeFecha`). Sem mudança (ou
 * região que não é Sala) devolve `map` pela mesma referência.
 */
export function reparentRoom(map: MapData, regionId: string, before?: MapData, sourceId: string = regionId): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region || region.room === undefined) return map
  const subtree = subtreeIds(map.regions, regionId)
  const others = map.regions.filter((r) => !subtree.has(r.id))
  const parent = findContainingRoom(others.filter((r) => pisoDe(r) === pisoDe(region)), region.points)
  const currentParentId = region.parentId !== undefined && others.some((r) => r.id === region.parentId) ? region.parentId : undefined
  // `before` é o mapa de antes do gesto (mover, redimensionar, duplicar a partir de `sourceId`).
  const newWalls = before ? wallsForEdgesLeftByParent(before, sourceId, map.walls, region, parent ?? null) : []
  if (parent?.id === currentParentId) return newWalls.length === 0 ? map : { ...map, walls: [...map.walls, ...newWalls] }

  const { parentId: _previousParent, ...withoutParent } = region
  const updated: Region = parent ? { ...withoutParent, parentId: parent.id } : withoutParent
  const block = map.regions.filter((r) => subtree.has(r.id)).map((r) => (r.id === regionId ? updated : r))
  // O primeiro índice da subárvore já é a posição dela entre as outras (nada da subárvore vem antes).
  const at = parent ? insertIndexAfterSubtree(others, parent.id) : map.regions.findIndex((r) => subtree.has(r.id))
  const walls = parent ? semParedesQueAMaeFecha(map.walls, region, parent) : map.walls
  return {
    ...map,
    regions: [...others.slice(0, at), ...block, ...others.slice(at)],
    walls: newWalls.length === 0 ? walls : [...walls, ...newWalls],
  }
}

/** A parede como `wallsForEdgesLeftByParent` a faz: o lado inteiro, sem porta nem nada que o mestre tenha mexido. */
const CAMPOS_DA_PAREDE_LISA: ReadonlySet<string> = new Set(['id', 'x1', 'y1', 'x2', 'y2', 'blocksLight', 'blocksMove', 'door', 'regionId', 'regionEdgeIndex', 'piso'])

function ehLisaNoLadoInteiro(w: Wall, from: RegionPoint, to: RegionPoint): boolean {
  const inteira = (w.x1 === from.x && w.y1 === from.y && w.x2 === to.x && w.y2 === to.y) || (w.x1 === to.x && w.y1 === to.y && w.x2 === from.x && w.y2 === from.y)
  return inteira && w.door === null && w.blocksLight && w.blocksMove && Object.keys(w).every((campo) => CAMPOS_DA_PAREDE_LISA.has(campo))
}

/**
 * O par de `wallsForEdgesLeftByParent`, na volta: o cômodo que saiu da casa (outro piso, ou arrastado) ganhou parede no lado
 * que era dela, e de volta encostado na casa essa parede tapava a porta e a janela da casa. A Sala que ganha mãe fica como a
 * desenhada dentro dela (`placeNewRoom`): sem parede própria no lado que a da mãe, do mesmo piso, já fecha.
 */
function semParedesQueAMaeFecha(walls: Wall[], region: Region, parent: Region): Wall[] {
  const cobertos = edgesCoveredByParent(region.points, walls.filter((w) => pisoDe(w) === pisoDe(parent)), parent)
  if (cobertos.size === 0) return walls
  const n = region.points.length
  return walls.filter((w) => {
    const lado = w.regionEdgeIndex
    if (w.regionId !== region.id || lado === undefined || !cobertos.has(lado)) return true
    const from = region.points[lado]
    const to = region.points[(lado + 1) % n]
    return from === undefined || to === undefined || !ehLisaNoLadoInteiro(w, from, to)
  })
}

/**
 * Sub-sala nasce sem parede nas arestas que estavam sobre a parede da mãe.
 * Depois de mover, redimensionar ou duplicar, a aresta que ESTAVA coberta pela
 * mãe antiga (sala `sourceId` em `before`) e não está coberta pela mãe nova
 * ganha parede vinculada — com ou sem troca de mãe. Buraco feito pelo usuário
 * (aresta sem parede que não estava sobre a mãe) continua buraco; aresta que
 * já tem parede (ou pedaço) não é tocada. A parede nova é do piso da Sala: o
 * fim do arrasto não passa pelo `nascemNoPiso`.
 */
function wallsForEdgesLeftByParent(before: MapData, sourceId: string, walls: readonly Wall[], region: Region, parent: Region | null): Wall[] {
  const old = before.regions.find((r) => r.id === sourceId)
  if (!old || old.parentId === undefined || old.points.length !== region.points.length) return []
  const oldParentId = old.parentId
  const oldParent = before.regions.find((r) => r.id === oldParentId && r.room !== undefined && pisoDe(r) === pisoDe(old))
  if (!oldParent) return []
  const wasCovered = edgesCoveredByParent(old.points, before.walls, oldParent)
  if (wasCovered.size === 0) return []
  const covered = parent ? edgesCoveredByParent(region.points, walls, parent) : new Set<number>()
  const noPiso = region.piso === undefined ? {} : { piso: region.piso }
  const linked = new Set(walls.filter((w) => w.regionId === region.id).map((w) => w.regionEdgeIndex))
  const n = region.points.length
  const out: Wall[] = []
  for (let edge = 0; edge < n; edge += 1) {
    if (!wasCovered.has(edge) || linked.has(edge) || covered.has(edge)) continue
    const from = region.points[edge]
    const to = region.points[(edge + 1) % n]
    out.push({ id: crypto.randomUUID(), x1: from.x, y1: from.y, x2: to.x, y2: to.y, blocksLight: true, blocksMove: true, door: null, regionId: region.id, regionEdgeIndex: edge, ...noPiso })
  }
  return out
}

/** Move a região e as sub-salas dela no mesmo piso (`subtreeDoPiso`), com as paredes vinculadas e as peças da planta. */
export function moveRegion(map: MapData, regionId: string, dx: number, dy: number): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region) return map

  const ids = subtreeDoPiso(map.regions, regionId)
  const planta = pecasDaPlantaDaCasa(map, regionId)
  let walls = map.walls
  for (const id of ids) walls = translateLinkedWalls(walls, id, dx, dy)
  const levadas = comAsPecasDaPlanta(
    walls,
    map.props,
    planta,
    (w) => ({ ...w, x1: w.x1 + dx, y1: w.y1 + dy, x2: w.x2 + dx, y2: w.y2 + dy }),
    (p) => ({ ...p, x: p.x + dx, y: p.y + dy }),
  )
  return {
    ...comOChaoLevado(map, ids, (p) => ({ x: p.x + dx, y: p.y + dy })),
    regions: map.regions.map((r) =>
      ids.has(r.id) ? { ...r, points: r.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : r,
    ),
    walls: levadas.walls,
    props: levadas.props,
  }
}

/** Em volta de onde `rotateRegion` gira: o pivô da grade do quarto de volta, ou sempre o centróide. */
export type PivoDoGiro = 'grade' | 'centro'

/**
 * Gira a região e as sub-salas dela (subárvore inteira) `degrees` graus —
 * positivo = sentido horário na tela — em torno do centróide de área da
 * região girada (no quarto de volta de uma sala na grade, o ponto da grade
 * mais perto dele, para a sala continuar na grade — `rotationPivot`), com as
 * paredes vinculadas. O alcance é o de `moveRegion`:
 * sala, sub-salas, paredes e portas (a porta mora na parede) vão juntas, e as
 * paredes e os móveis da planta da casa (`pecasDaPlantaDaCasa`); o resto que
 * está DENTRO (ficha, móvel posto à mão, pino, luz, escada, desenho) fica onde está.
 *
 * O pivô é UM só para a subárvore inteira: a sub-sala gira em volta do centro
 * da mãe, não do dela, senão o quarto giraria dentro da casa em vez de ir
 * junto com ela. Cada parede vinculada é reposicionada pela posição relativa
 * na aresta (`syncLinkedWallsToPoints`, a mesma conta de arrastar vértice e de
 * redimensionar), então a porta continua no mesmo ponto do lado dela. Parede
 * com vínculo mas sem aresta (arquivo antigo) gira inteira, do mesmo jeito que
 * `moveRegion` a desloca inteira.
 *
 * Nas Salas giradas, `room.rotation` acumula o giro e `room.labelOffset` gira
 * junto: o nome fica no mesmo lugar em relação à sala, e sempre em pé (o texto
 * não gira, só o ponto onde ele mora).
 *
 * NÃO recalcula a sala de fora (`reparentRoom`) nem a ordem dos cantos da sala
 * retangular (`normalizeRectRoomOrder`): os dois precisam do mapa de antes do
 * gesto e, no arrasto, rodam uma vez só, ao soltar — o mesmo contrato de
 * `moveRegion`. Giro nulo (0°, 360°) ou região inexistente devolve `map` pela
 * mesma referência, para `commitDragHistory` não gravar entrada vazia.
 *
 * `pivo`: `'grade'` (botão, campo) usa `rotationPivot`, e a sala que sai de
 * um ângulo livre e chega a um quarto de volta (o campo de 30° para 90°) vai
 * para a grade do mapa (`landOnGridAtQuarterAngle`); `'centro'` (cada
 * quadro do arrasto) gira sempre em volta do centróide, mesmo num passo de
 * exatos 90° — senão o passo de volta do Esc e o `alignQuarterTurnToGrid` do
 * soltar, que contam com o centro parado, deixam a sala fora do lugar.
 */
export function rotateRegion(map: MapData, regionId: string, degrees: number, pivo: PivoDoGiro = 'grade'): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  const turn = normalizeRotation(degrees)
  if (!region || turn === 0 || region.points.length === 0) return map

  const anguloAntes = roomRotationOf(region.room)
  const trig = rotationTrig(turn)
  const pivot = pivo === 'centro'
    ? roomCentroid(region.points)
    : rotationPivot(region.points, anguloAntes, turn, map.grid)
  const ids = subtreeDoPiso(map.regions, regionId)
  const planta = pecasDaPlantaDaCasa(map, regionId)
  const vertexCount = new Map<string, number>()
  let walls = map.walls
  const regions = map.regions.map((r) => {
    if (!ids.has(r.id)) return r
    const points = r.points.map((p) => rotatePointAround(p, pivot, trig))
    vertexCount.set(r.id, points.length)
    walls = syncLinkedWallsToPoints(walls, r.id, r.points, points)
    return r.room ? { ...r, points, room: rotateRoomMeta(r.room, turn, trig) } : { ...r, points }
  })
  const vinculadas = walls.map((wall) => {
    if (wall.regionId === undefined || !ids.has(wall.regionId)) return wall
    const edge = wall.regionEdgeIndex
    // Na aresta: `syncLinkedWallsToPoints` já a pôs no lugar — só sai o ruído de conta.
    if (edge !== undefined && edge < (vertexCount.get(wall.regionId) ?? 0)) return wallWithoutRotationNoise(wall)
    return rotateWallAround(wall, pivot, trig)
  })
  // As peças da planta giram inteiras em volta do MESMO pivô, e o móvel soma o giro ao dele.
  const levadas = comAsPecasDaPlanta(
    vinculadas,
    map.props,
    planta,
    (w) => wallWithoutRotationNoise(rotateWallAround(w, pivot, trig)),
    (p) => rotatePropAround(p, pivot, trig, turn),
  )
  const girado: MapData = { ...comOChaoLevado(map, ids, (p) => rotatePointAround(p, pivot, trig)), regions, walls: levadas.walls, props: levadas.props }
  return pivo === 'grade' && !isQuarterAngle(anguloAntes) ? landOnGridAtQuarterAngle(girado, regionId) : girado
}

/**
 * A sala saiu de um ângulo livre: se chegou a um quarto de volta e tinha saído
 * da grade do mapa (a desenhada fora dela com Alt fica onde está), desloca a
 * subárvore de volta à grade (`quarterAngleGridShift`) e tira o ruído de
 * conta que o giro deixou — numa
 * sala em L o centróide não cai em meia casa, e o canto chega a
 * 716.7999999999996. Só na grade quadrada: hex e triângulo não têm linha reta
 * para alinhar. Nada a deslocar devolve `map` pela mesma referência.
 */
function landOnGridAtQuarterAngle(map: MapData, regionId: string): MapData {
  const region = map.regions.find((r) => r.id === regionId)
  if (!region || map.gridShape !== 'square') return map
  const desvio = quarterAngleGridShift(region.points, roomRotationOf(region.room), map.grid)
  if (desvio.x === 0 && desvio.y === 0) return map
  const movido = moveRegion(map, regionId, desvio.x, desvio.y)
  const ids = subtreeDoPiso(movido.regions, regionId)
  return {
    ...movido,
    regions: movido.regions.map((r) =>
      ids.has(r.id) ? { ...r, points: r.points.map((p) => ({ x: withoutRotationNoise(p.x), y: withoutRotationNoise(p.y) })) } : r,
    ),
    walls: movido.walls.map((w) => (w.regionId !== undefined && ids.has(w.regionId) ? wallWithoutRotationNoise(w) : w)),
  }
}

/**
 * Fecha o arrasto da alça na grade. O arrasto gira em passos, cada um em volta
 * do centróide (o único pivô que não anda no meio do gesto); se o total do
 * gesto deu um quarto de volta, a sala acabou onde o giro em volta do centro a
 * deixa — numa sala 3 x 4, a meia casa da grade. Girar em volta de outro pivô
 * é o mesmo giro mais um deslocamento, então basta deslocar a subárvore pelo
 * que falta para ela ficar onde o botão +90° a poria (`rotationPivot`).
 * Arrasto que começou num ângulo livre e soltou num quarto de volta (a 30°,
 * arrastada até 90°) vai para a grade do mapa, como o campo
 * (`landOnGridAtQuarterAngle`).
 * `before` é o mapa de antes do gesto; sem quarto de volta, ou com a sala já
 * no lugar, devolve `map` pela mesma referência.
 */
export function alignQuarterTurnToGrid(map: MapData, regionId: string, before: MapData): MapData {
  const antes = before.regions.find((r) => r.id === regionId)
  const agora = map.regions.find((r) => r.id === regionId)
  if (!antes || !agora || antes.points.length === 0) return map
  const anguloAntes = roomRotationOf(antes.room)
  if (!isQuarterAngle(anguloAntes)) return landOnGridAtQuarterAngle(map, regionId)
  const turn = rotationDelta(anguloAntes, roomRotationOf(agora.room))
  if (turn !== 90 && turn !== -90 && turn !== 180) return map
  const centro = roomCentroid(antes.points)
  const pivot = rotationPivot(antes.points, anguloAntes, turn, before.grid)
  const fora = { x: pivot.x - centro.x, y: pivot.y - centro.y }
  if (fora.x === 0 && fora.y === 0) return map
  const girado = rotateVector(fora, rotationTrig(turn))
  return moveRegion(map, regionId, fora.x - girado.x, fora.y - girado.y)
}

/** Ângulo acumulado e rótulo da Sala depois de girar `turn` graus. */
export function rotateRoomMeta(room: RoomMeta, turn: number, trig: RotationTrig): RoomMeta {
  const { rotation: _anterior, ...semAngulo } = room
  const rotation = normalizeRotation(roomRotationOf(room) + turn)
  // De volta a 0°, o campo sai: a sala fica igual à que nunca girou — ida e
  // volta exato, e o arquivo salvo não ganha `"rotation": 0` à toa.
  const next: RoomMeta = rotation === 0 ? semAngulo : { ...semAngulo, rotation }
  return room.labelOffset ? { ...next, labelOffset: rotateVector(room.labelOffset, trig) } : next
}

function wallWithoutRotationNoise(wall: Wall): Wall {
  const x1 = withoutRotationNoise(wall.x1)
  const y1 = withoutRotationNoise(wall.y1)
  const x2 = withoutRotationNoise(wall.x2)
  const y2 = withoutRotationNoise(wall.y2)
  if (x1 === wall.x1 && y1 === wall.y1 && x2 === wall.x2 && y2 === wall.y2) return wall
  return { ...wall, x1, y1, x2, y2 }
}

function rotateWallAround(wall: Wall, pivot: { x: number; y: number }, trig: RotationTrig): Wall {
  const a = rotatePointAround({ x: wall.x1, y: wall.y1 }, pivot, trig)
  const b = rotatePointAround({ x: wall.x2, y: wall.y2 }, pivot, trig)
  return { ...wall, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

/**
 * O móvel da planta girando com a casa: o centro gira em volta do pivô e o `rotation` soma `turn`. O giro fica de 0° a
 * 360°, como o arranjo o grava (`GiroReto`): `lib/vida/jeitos/palpite.ts` acha o deitado por `% 180`, e -90 não daria.
 * De volta a 0°, o campo sai (ausente = 0, como o móvel que nunca girou).
 */
export function rotatePropAround(prop: Prop, pivot: { x: number; y: number }, trig: RotationTrig, turn: number): Prop {
  const centro = rotatePointAround({ x: prop.x, y: prop.y }, pivot, trig)
  const x = withoutRotationNoise(centro.x)
  const y = withoutRotationNoise(centro.y)
  const giro = normalizeRotation((prop.rotation ?? 0) + turn)
  const { rotation: _anterior, ...semGiro } = prop
  return giro === 0 ? { ...semGiro, x, y } : { ...semGiro, x, y, rotation: giro < 0 ? giro + 360 : giro }
}

/**
 * Devolve às Salas retangulares RETAS de `ids` a ordem de vértices da
 * convenção `RoomCorner` (0 = canto de cima à esquerda, sentido horário),
 * remapeando junto o índice de aresta das paredes vinculadas. Girar 90° uma
 * sala em pé deixa o vértice 0 em cima à direita: sem isto, o próximo arrasto
 * de canto puxaria o canto errado e `rectFromCorners` (que devolve a ordem
 * padrão) trocaria as paredes de lado. Roda DEPOIS de `reparentRoom`, que
 * compara as arestas de antes e de depois do gesto pelo índice. Sala torta ou
 * já na ordem: nada muda, e sem mudança nenhuma volta `map` pela mesma referência.
 */
export function normalizeRectRoomOrder(map: MapData, ids: ReadonlySet<string>): MapData {
  let walls = map.walls
  let mudou = false
  const regions = map.regions.map((r) => {
    if (!ids.has(r.id) || r.room?.shape !== 'rect') return r
    const shift = rectCornerShift(r.points)
    if (shift === null || shift === 0) return r
    mudou = true
    // Aresta nova j = aresta velha (j + shift): a velha i vira (i − shift).
    walls = walls.map((w) =>
      w.regionId === r.id && w.regionEdgeIndex !== undefined && w.regionEdgeIndex < 4
        ? { ...w, regionEdgeIndex: (w.regionEdgeIndex - shift + 4) % 4 }
        : w,
    )
    return { ...r, points: r.points.map((_, i) => r.points[(i + shift) % 4]) }
  })
  return mudou ? { ...map, regions, walls } : map
}

/**
 * Redimensiona uma Sala RETANGULAR (`room.shape === 'rect'`) por
 * largura/altura numérica — âncora em `points[0]`, ver `roomOps.resizeRoomDimensions`.
 * COM histórico (chamado a partir do campo numérico do painel, não de um
 * arrasto contínuo). Sala Circular/Polígono ou região sem `room`: `map` sem
 * mudança. Sala retangular TORTA (girada fora de 0/90/180/−90°) também: a
 * conta reconstrói um retângulo reto e desmontaria a sala (`isAxisAlignedRect`).
 */
export function resizeRoomDimensions(map: MapData, id: string, wPx: number, hPx: number): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || region.room?.shape !== 'rect' || !isAxisAlignedRect(region.points)) return map

  const points = resizeRoomDimensionsPoints(region.points, wPx, hPx)
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id ? { ...r, points } : r)),
    walls: syncLinkedWallsToPoints(map.walls, id, region.points, points),
  }
}

/**
 * Variante "live" de `resizeRoomDimensions`/mover-canto, restrita ao arrasto
 * de UM canto: aplica no `map` direto, SEM histórico — pensada pro pointermove
 * do arrasto da alça de canto (drawRoomHandles.ts). Par de `commitDragHistory`
 * no pointerup, mesmo padrão de `updateLightRadiusLive`/`updateCurvePointLive`
 * (mapStore.ts). Sala Circular/Polígono ou região sem `room`: `map` sem mudança.
 * Sala retangular girada fora de 90° estica no eixo dela
 * (`roomOps.resizeRoomCornerInOwnAxis`, pedido de 11/11/2026); `passo` é o
 * encaixe da grade nesse eixo (ausente = livre; a reta não o usa).
 */
export function resizeRoomCornerLive(map: MapData, id: string, corner: RoomCorner, x: number, y: number, passo?: number): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (!region || region.room?.shape !== 'rect') return map

  const points = resizeRoomCornerInOwnAxis(region.points, corner, x, y, passo)
  if (points === region.points) return map
  return {
    ...map,
    regions: map.regions.map((r) => (r.id === id ? { ...r, points } : r)),
    walls: syncLinkedWallsToPoints(map.walls, id, region.points, points),
  }
}
