import type { DoorState, Drawing, FloorPiece, MapData, MapMarker, Pin, Region, RegionPoint, Stair, Wall } from '../../types/map'
import { recalledList, recallItems, type RecallRules } from './memoriaDaPlanta'
import { stairMidpoint } from '../stairCurve'
import { contourSamples, DOOR_EXPLORED_PROBE_CELLS, DOOR_VISION_PROBE, doorSamples, drawingSamplePoints, FLOOR_SEEN_DEPTH, floorPieceSamples, interiorSamples, isStrokeDrawing, mostly, PEEK_WALL_HIT, stairSamples, wallLineSamples, wallMidpoint, wallSeenSamples, wallSideSamples } from './amostras'
import { type BoxedRoom, boxOf, boxRings, inAnyRing, inRoomStrictly, ringReachesInto } from './caixas'
import { NESTING_TOLERANCE, pointInPolygonInclusive } from '../roomNesting'
import { type Exploration, exploredCellInside, isPointExplored } from '../exploration'
import { drawingOutline, floorInCells, floorPieceForPlayer, wallRunsWhere } from './pincelNoChao'
import { doorForPlayer, unseenDoor, withoutLock } from './pecasParaJogador'
import { pieceBounds, pieceDistance } from '../floorSdf'
import { distanceToWall } from '../doorReach'
import { cellsWhere } from './vislumbres'
import { REVEAL_BRUSH_CELL } from '../revealBrushCell'
import { cellKeyAt } from '../concealBrush'
import { amostrasDoTerreno, semMaterial, temMaterial } from '../terrenoDoChao'
import type { PlayerOnlyView } from './tiposDaVista'
import type { faseDosComodos } from './faseDosComodos'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { faseDasZonasOcultas } from './faseDasZonasOcultas'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'

/**
 * MEMÓRIA: marcadores, linhas, escadas, desenhos, Salas, paredes, portas e chão como o jogador os vê agora ou os lembra.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDaMemoria(ctx: {
  anyInConcealZone: ReturnType<typeof faseDasZonasOcultas>['anyInConcealZone']
  authorityByToken: ReturnType<typeof faseDasParedesTetosEVisao>['authorityByToken']
  brokenRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['brokenRoofIds']
  camadas: ReturnType<typeof faseDasCamadasEDosOlhos>['camadas']
  closedRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofIds']
  closedRoofs: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofs']
  cobertoDeCima: ReturnType<typeof faseDosComodos>['cobertoDeCima']
  explored: Exploration | undefined
  exploredShapeOpen: ReturnType<typeof faseDosComodos>['exploredShapeOpen']
  glimpses: ReturnType<typeof faseDasParedesTetosEVisao>['glimpses']
  hiddenByAncestorIds: ReturnType<typeof faseDasSalasSecretas>['hiddenByAncestorIds']
  hiddenByZone: ReturnType<typeof faseDasParedesTetosEVisao>['hiddenByZone']
  hiddenFloorIds: ReturnType<typeof faseDasParedesTetosEVisao>['hiddenFloorIds']
  inBrushReveal: ReturnType<typeof faseDasParedesTetosEVisao>['inBrushReveal']
  inComodoSeenNow: ReturnType<typeof faseDosComodos>['inComodoSeenNow']
  inConcealZone: ReturnType<typeof faseDasZonasOcultas>['inConcealZone']
  inGlimpse: ReturnType<typeof faseDasParedesTetosEVisao>['inGlimpse']
  inHiddenPlace: ReturnType<typeof faseDosComodos>['inHiddenPlace']
  inKnownComodo: ReturnType<typeof faseDosComodos>['inKnownComodo']
  inPeekCone: ReturnType<typeof faseDasParedesTetosEVisao>['inPeekCone']
  inRoof: ReturnType<typeof faseDasParedesTetosEVisao>['inRoof']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  insideClosedSecretRoom: ReturnType<typeof faseDasParedesTetosEVisao>['insideClosedSecretRoom']
  interiorRoofOf: ReturnType<typeof faseDasParedesTetosEVisao>['interiorRoofOf']
  inUnseenComodo: ReturnType<typeof faseDosComodos>['inUnseenComodo']
  inZoneRing: ReturnType<typeof faseDasParedesTetosEVisao>['inZoneRing']
  isClosedSecret: ReturnType<typeof faseDasSalasSecretas>['isClosedSecret']
  isPeekInterior: ReturnType<typeof faseDasParedesTetosEVisao>['isPeekInterior']
  isPointExploredOpen: ReturnType<typeof faseDosComodos>['isPointExploredOpen']
  isPointKnown: ReturnType<typeof faseDosComodos>['isPointKnown']
  isShapeVisible: ReturnType<typeof faseDosComodos>['isShapeVisible']
  isVisible: ReturnType<typeof faseDosComodos>['isVisible']
  jogadorVeItem: ReturnType<typeof faseDasCamadasEDosOlhos>['jogadorVeItem']
  knownComodos: ReturnType<typeof faseDosComodos>['knownComodos']
  map: MapData
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
  nadaOcultoDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['nadaOcultoDoJogador']
  olhoDeCima: boolean
  outsideZones: ReturnType<typeof faseDasParedesTetosEVisao>['outsideZones']
  ownTokens: ReturnType<typeof faseDasCamadasEDosOlhos>['ownTokens']
  peekedRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['peekedRoofIds']
  peekRings: ReturnType<typeof faseDasParedesTetosEVisao>['peekRings']
  peekVision: ReturnType<typeof faseDasParedesTetosEVisao>['peekVision']
  remembered: PlayerOnlyView['remembered']
  rings: ReturnType<typeof faseDasParedesTetosEVisao>['rings']
  roofHides: ReturnType<typeof faseDasParedesTetosEVisao>['roofHides']
  secretRoomIds: ReturnType<typeof faseDasSalasSecretas>['secretRoomIds']
  secretRoomRings: ReturnType<typeof faseDasSalasSecretas>['secretRoomRings']
  seenDoors: ReadonlyMap<string, DoorState> | undefined
  shownCells: ReturnType<typeof faseDasParedesTetosEVisao>['shownCells']
  swallowedByClosedRoof: ReturnType<typeof faseDasParedesTetosEVisao>['swallowedByClosedRoof']
  touchesZone: ReturnType<typeof faseDasParedesTetosEVisao>['touchesZone']
  underRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['underRoofIds']
}) {
  const { anyInConcealZone, authorityByToken, brokenRoofIds, camadas, closedRoofIds, closedRoofs, cobertoDeCima, explored, exploredShapeOpen, glimpses, hiddenByAncestorIds, hiddenByZone, hiddenFloorIds, inBrushReveal, inComodoSeenNow, inConcealZone, inGlimpse, inHiddenPlace, inKnownComodo, inPeekCone, inRoof, inSecretRoom, insideClosedSecretRoom, interiorRoofOf, inUnseenComodo, inZoneRing, isClosedSecret, isPeekInterior, isPointExploredOpen, isPointKnown, isShapeVisible, isVisible, jogadorVeItem, knownComodos, map, naCamadaDoJogador, nadaOcultoDoJogador, olhoDeCima, outsideZones, ownTokens, peekedRoofIds, peekRings, peekVision, remembered, rings, roofHides, secretRoomIds, secretRoomRings, seenDoors, shownCells, swallowedByClosedRoof, touchesZone, underRoofIds } = ctx


  /**
   * Planta estática: visível agora, ou lembrada (`recallItems`). Nunca usar
   * para entidade dinâmica. Sem memória da planta (`remembered` ausente), vale
   * a regra antiga: o explorado sozinho mostra o presente, e o que sai para a
   * TELA segue `isPointKnown`/`isShapeKnown` (cômodo incluso), abaixo. Com
   * memória, a TELA recebe a versão que `recallItems` escolheu
   * (`recalledList`), com as regras de cada tipo por cima; e `plan` é a
   * memória DEPOIS deste recorte.
   *
   * CÔMODO LEMBRADO com memória: a planta nunca vista dentro do cômodo
   * conhecido sai na versão de agora, como a parede dele (`recalledWall`) —
   * o cômodo levanta a névoa inteiro, sem precisar de célula explorada.
   */
  const memoryMode = remembered !== undefined
  const exploredPoint = (point: RegionPoint): boolean => (memoryMode ? inKnownComodo(point) : isPointExploredOpen(point))
  const exploredShape = (points: readonly RegionPoint[]): boolean =>
    memoryMode ? outsideZones(points).some(inKnownComodo) : exploredShapeOpen(outsideZones(points))
  /** Com memória: ponto no cômodo que ele vê AGORA (`inComodoSeenNow`) conta como visto agora. */
  const comodoSeenPoint = (point: RegionPoint): boolean => memoryMode && inComodoSeenNow(point)
  const comodoSeenShape = (points: readonly RegionPoint[]): boolean => memoryMode && outsideZones(points).some(inComodoSeenNow)

  const markerCenter = (m: MapMarker): RegionPoint => ({ x: m.cx, y: m.cy })
  const markers = recallItems(map.markers, remembered?.markers, {
    allowed: () => true,
    shown: (m) => jogadorVeItem('marcador', m),
    placeOk: (m) => !inHiddenPlace(markerCenter(m)) && !inConcealZone(markerCenter(m)),
    seenNow: (m) => isVisible(markerCenter(m)) || comodoSeenPoint(markerCenter(m)),
    unseenOk: (m) => exploredPoint(markerCenter(m)),
  })

  const lines = recallItems(map.lines, remembered?.lines, {
    allowed: () => true,
    shown: (l) => jogadorVeItem('linha', l),
    placeOk: (l) => !l.points.some(inHiddenPlace) && !anyInConcealZone(l.points),
    seenNow: (l) => isShapeVisible(l.points) || comodoSeenShape(l.points),
    unseenOk: (l) => exploredShape(l.points),
  })

  // O meio da escada desenhada: na curva, o meio do arco, não o da corda.
  const stairMid = (s: Stair): RegionPoint | null => stairMidpoint(s)
  const stairs = recallItems(map.stairs, remembered?.stairs, {
    allowed: (s) => !s.hidden && !s.secret,
    shown: (s) => jogadorVeItem('escada', s),
    placeOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && !inConcealZone(mid) && !stairSamples(s).some(inHiddenPlace)
    },
    seenNow: (s) => {
      const mid = stairMid(s)
      return mid !== null && (isVisible(mid) || comodoSeenPoint(mid))
    },
    unseenOk: (s) => {
      const mid = stairMid(s)
      return mid !== null && exploredPoint(mid)
    },
  })

  /**
   * Desenho que o jogador não recebe por causa da SALA. Cômodo não visto:
   * qualquer amostra lá dentro tira o desenho (nada cobre o formato dele).
   * Teto fechado: só o desenho que mora DENTRO do prédio (a maioria das
   * amostras sob o teto, a mobília). O chão grande que passa por baixo (um
   * cais, uma praça) continua do jogador, com o telhado por cima — a mesma
   * régua da Área que contém o prédio (`swallowedByClosedRoof`). Uma ponta do
   * cais sob a casa apagava o cais inteiro e a textura dele (12/11/2026).
   *
   * SALA SECRETA FECHADA, a mesma régua da maioria (caça de 12/11/2026, N5;
   * decisão 21 do mestre): o desenho que MORA nela (o tapete, o piso dela)
   * continua sumido; o que só passa por ela (a estrada, o gramado de 458
   * pontos do Reino de Goa) sai INTEIRO, também no trecho de dentro, e nunca
   * cortado na borda — o corte desenharia a sala. O trecho de dentro é a
   * continuação do que ele já vê fora: a vista atravessa a sala e mostra o fundo.
   */
  const drawingInHiddenPlace = (samples: readonly RegionPoint[]): boolean =>
    samples.some(inUnseenComodo) || mostly(samples, inSecretRoom) || mostly(samples, roofHides)

  /**
   * A VISÃO ENTRA NA FORMA FECHADA `points`: vértice ou meio de aresta de algum
   * anel de visão ESTRITAMENTE dentro dela, fora de zona oculta e de lugar
   * escondido (`ringReachesInto`). É a régua da Sala vista pela fresta
   * (`ringEntersRegion`), que agora vale também para o desenho com área e para
   * a área de paredes da textura (`knownFromInside`).
   */
  const ringEntersShape = (points: readonly RegionPoint[]): boolean => {
    const box = boxOf(points)
    if (box === null) return false
    const shape: BoxedRoom = { id: '', points: [...points], ...box }
    return rings.some(
      (b) =>
        b.maxX >= box.minX &&
        b.minX <= box.maxX &&
        b.maxY >= box.minY &&
        b.minY <= box.maxY &&
        // TERRENO ALTO: de cima, o ponto que o chão de quem olha cobre não diz que a visão entrou na forma.
        ringReachesInto(b.ring, shape, (p) => !hiddenByZone(p) && !inHiddenPlace(p) && (cobertoDeCima === null || !cobertoDeCima(p))),
    )
  }
  /** Algum vértice da forma dentro (ou em cima da borda) de sala secreta fechada ou de zona oculta. */
  const touchesSecretOrZone = (points: readonly RegionPoint[]): boolean =>
    points.some(
      (p) =>
        inZoneRing(p) ||
        secretRoomRings.some(
          (b) =>
            p.x >= b.minX - NESTING_TOLERANCE &&
            p.x <= b.maxX + NESTING_TOLERANCE &&
            p.y >= b.minY - NESTING_TOLERANCE &&
            p.y <= b.maxY + NESTING_TOLERANCE &&
            pointInPolygonInclusive(p, b.ring),
        ),
    )
  /**
   * FORMA FECHADA CONHECIDA POR DENTRO (modo teste do mestre, 12/11/2026: a
   * ficha em cima do cais não recebia o cais). As amostras de uma forma grande
   * ficam junto do contorno, e a visão curta no meio dela não pega nenhuma.
   * Conta a visão que entra nela agora e, com `comExplorado`, a célula
   * explorada dentro dela (`exploredCellInside`). Nunca perto de sala secreta
   * ou zona oculta (`touchesSecretOrZone`): o contorno que segue as paredes
   * delas levaria a silhueta do que escondem; lá vale só a regra das amostras.
   */
  const knownFromInside = (points: readonly RegionPoint[], comExplorado: boolean): boolean => {
    if (points.length < 3 || touchesSecretOrZone(points)) return false
    if (ringEntersShape(points)) return true
    return comExplorado && explored !== undefined && exploredCellInside(explored, points, (p) => !hiddenByZone(p) && !inHiddenPlace(p))
  }
  /** O contorno do desenho PINTADO com área (polígono, retângulo, círculo, elipse); traço, texto e forma vazada não têm. */
  const filledDrawingArea = (d: Drawing): readonly RegionPoint[] | null =>
    (d.kind === 'polygon' || d.kind === 'rect' || d.kind === 'circle' || d.kind === 'ellipse') && d.filled ? drawingOutline(d).points : null
  const drawingKnownFromInside = (d: Drawing, comExplorado: boolean): boolean => {
    const area = filledDrawingArea(d)
    return area !== null && knownFromInside(area, comExplorado)
  }

  const drawings = recallItems(map.drawings, remembered?.drawings, {
    allowed: (d) => !d.secret,
    shown: (d) => jogadorVeItem('desenho', d),
    placeOk: (d) => {
      const samples = drawingSamplePoints(d)
      if (drawingInHiddenPlace(samples)) return false
      // Traço com uma ponta na zona desenharia o que ela esconde.
      if (isStrokeDrawing(d) && anyInConcealZone(samples)) return false
      return outsideZones(samples).length > 0
    },
    seenNow: (d) => isShapeVisible(drawingSamplePoints(d)) || comodoSeenShape(drawingSamplePoints(d)) || drawingKnownFromInside(d, false),
    unseenOk: (d) => exploredShape(drawingSamplePoints(d)),
  })

  // Teto fechado: o "conhecido" é medido NO CONTORNO, nunca no interior —
  // que está bloqueado justamente por causa do teto. Ver `contourSamples`.
  const regionSamples = (r: Region): RegionPoint[] =>
    closedRoofIds.has(r.id) ? contourSamples(r.points) : interiorSamples(r.points, r.points)
  /**
   * SALA VISTA PELA FRESTA: o cone que entra pela porta numa sala larga e
   * baixa não alcança o centróide nem os cantos puxados (`regionSamples`), e a
   * Sala não saía — o jogador via o chão cru dentro do cone, sem cor, sem nome
   * e sem memória dela. Mesma régua do cômodo (`ringReachesInto`): vértice ou
   * meio de aresta do anel ESTRITAMENTE dentro; em cima da parede não conta,
   * senão a sala do outro lado vazaria. Teto fechado segue só o contorno.
   */
  const ringEntersRegion = (r: Region): boolean => !closedRoofIds.has(r.id) && ringEntersShape(r.points)
  const regions = recallItems(map.regions, remembered?.regions, {
    // DENTRO DA SALA SECRETA: a secreta aberta para ESTE jogador (ficha dentro,
    // ou já descoberta por ele) é Sala comum para ele (`isClosedSecret`).
    allowed: (r) => !r.hidden && !isClosedSecret(r) && !hiddenByAncestorIds.has(r.id),
    shown: (r) => jogadorVeItem('regiao', r),
    // Sala de teto que a geometria não sabe julgar não vira silhueta: some.
    // Cômodo órfão dentro do prédio, Área sem `parentId`, prédio de teto
    // dentro de outro prédio de teto: tudo isso é interior. Ver `swallowedByClosedRoof`.
    placeOk: (r) =>
      !underRoofIds.has(r.id) && !brokenRoofIds.has(r.id) && !swallowedByClosedRoof(r) && outsideZones(regionSamples(r)).length > 0,
    seenNow: (r) => isShapeVisible(regionSamples(r)) || comodoSeenShape(regionSamples(r)) || ringEntersRegion(r),
    unseenOk: (r) => exploredShape(regionSamples(r)),
  })
  /** Versão ATUAL de cada região: o nome que o mestre esconde agora não volta pela memória. */
  const currentRegions = new Map(map.regions.map((r) => [r.id, r]))

  const visibleDoorIds: string[] = []
  const walls = recallItems(map.walls, remembered?.walls, {
    allowed: (w) => !w.hidden,
    shown: (w) => jogadorVeItem('parede', w),
    placeOk: (w) => {
      if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return false
      // A solta dentro da sala secreta fechada também: a autoridade olha através da sala (F09), e ela é de dentro.
      if (insideClosedSecretRoom(w)) return false
      if (interiorRoofOf(w) !== undefined) return false
      // Porta com o meio escondido não sai nem pelas amostras dos lados.
      if (w.door !== null) return !inConcealZone(wallMidpoint(w))
      // Parede que encosta na zona: o trecho escondido sai cortado no pacote (`wallForPlayer`), não a parede inteira.
      return true
    },
    seenNow: (w) => {
      // Parede com textura: também a meia espessura + 1 px (`wallSeenSamples`).
      if (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE).some(isVisible) : wallSeenSamples(w, map.grid).some(isVisible)) return true
      // Cômodo visto agora: as mesmas amostras de `inKnownComodoWall`, fora da sala escondida.
      if (!memoryMode || inHiddenPlace(wallMidpoint(w))) return false
      const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
      const samples = w.door !== null ? doorSamples(w, probe) : wallSideSamples(w, map.grid, probe)
      return samples.some((p) => !inHiddenPlace(p) && comodoSeenPoint(p))
    },
    // Parede ou porta que o jogador nunca viu NÃO sai. A névoa cobria a planta
    // na tela, mas a rede entregava o nível inteiro (12.724 de 15.073 paredes
    // na a09) para quem abrisse o DevTools. Com memória da planta, só sai o
    // visto agora ou lembrado (`recallItems`); sem ela, a regra antiga: o
    // explorado mostra o presente. Sem explorado, só a visão atual conta.
    unseenOk: (w) => {
      if (memoryMode || explored === undefined) return false
      const probe = explored.cell * DOOR_EXPLORED_PROBE_CELLS
      if (w.door !== null) return doorSamples(w, probe).some(isPointExploredOpen)
      return [...wallSeenSamples(w, map.grid), ...wallSideSamples(w, map.grid, probe)].some(isPointExploredOpen)
    },
  })
  /**
   * PAREDES SÓ AS VISTAS no pacote. `walls` decide pelos ids do mapa do
   * mestre; o pacote sai de `knownWalls`, onde a porta secreta já virou
   * parede, a emenda levou o id da vizinha e o disfarce da sala secreta
   * partiu a parede em `<id>-<i>` (cada pedaço responde pela parede de origem).
   */
  const recalledWalls = new Map(walls.items.map((entry) => [entry.item.id, entry]))
  const mapWallsById = new Map(map.walls.map((w) => [w.id, w]))
  /** Amostras dos lados da parede (porta: as do vão), a `distance` px: as mesmas de `walls`. */
  const wallProbeSamples = (w: Wall, distance: number): RegionPoint[] =>
    w.door !== null ? doorSamples(w, distance) : wallSideSamples(w, map.grid, distance)
  /** Parede de cômodo lembrado: sai como a porta dele (`doorWallForPlayer`), nunca pela sala escondida. */
  const inKnownComodoWall = (w: Wall): boolean => {
    if (inHiddenPlace(wallMidpoint(w))) return false
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    return wallProbeSamples(w, probe).some((p) => !inHiddenPlace(p) && inKnownComodo(p))
  }
  /** As amostras de "à vista" da parede: porta, as do vão a `DOOR_VISION_PROBE`; parede, `wallSeenSamples` (com textura, também a meia espessura). */
  const wallSeenProbe = (w: Wall): RegionPoint[] => (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE) : wallSeenSamples(w, map.grid))
  /** Parede vista agora ou com o lado explorado (a regra de antes da memória da planta). */
  const wallSeenOrExplored = (w: Wall): boolean => {
    if (wallSeenProbe(w).some(isVisible)) return true
    if (explored === undefined) return false
    return [...wallSeenProbe(w), ...wallProbeSamples(w, explored.cell * DOOR_EXPLORED_PROBE_CELLS)].some(isPointExploredOpen)
  }
  /**
   * A versão de `w` (de `knownWalls`) que o jogador recebe; `null` = ele nunca
   * a viu. Parede como o mestre a desenhou responde por `walls` (a lembrada
   * troca a de agora). A que mudou no caminho — porta secreta virada parede,
   * emenda, pedaço do disfarce — não tem id no mapa que responda por ela:
   * sai se está à vista ou com o lado explorado, sempre a versão de agora (a
   * lembrada de uma porta secreta sairia como porta).
   */
  const recalledWall = (w: Wall): Wall | null => {
    if (mapWallsById.get(w.id) !== w) return wallSeenOrExplored(w) || inKnownComodoWall(w) ? w : null
    const entry = recalledWalls.get(w.id)
    if (entry === undefined) return inKnownComodoWall(w) ? w : null
    return entry.source === 'lembrado' ? entry.item : w
  }
  /** A parede que o mestre apagou e o jogador ainda lembra (não viu o lugar vazio): sai como ele a viu. */
  const forgottenWallsStillRemembered = (): Wall[] =>
    walls.items.flatMap(({ item: w, source }) => {
      if (source !== 'lembrado' || mapWallsById.has(w.id)) return []
      if (w.door === null) return wallForPlayer(w)
      if (inConcealZone(wallMidpoint(w))) return []
      return [{ ...w, door: doorForPlayer(withoutLock(seenDoors?.get(w.id) ?? unseenDoor(w.door))) }]
    })

  // MEMÓRIA POR FICHA: a porta entra na lista da ficha cujo anel a vê (o
  // pincel do mestre não conta — ele mostra, não vira memória). Por ficha,
  // e não por anel: com escuro uma ficha tem vários (`authorityByToken`).
  const eyeRings = authorityByToken.map((tokenRings) => boxRings(tokenRings))
  const eyeDoorIds: string[][] = ownTokens.map(() => [])
  /**
   * Porta dentro da visão sai com o estado real; explorada fora dela, com o
   * lembrado; senão não sai. O CADEADO nunca sai: a porta trancada chega como
   * porta fechada comum, e o jogador só descobre que está trancada tentando
   * abrir (a recusa `locked` do host). A lembrança (`seenDoors`) é gravada a
   * partir deste recorte, então também nasce sem cadeado.
   */
  const doorWallForPlayer = (w: Wall, door: DoorState): Wall[] => {
    // Porta com o meio escondido não sai nem pelas amostras dos lados.
    if (inConcealZone(wallMidpoint(w))) return []
    const samples = doorSamples(w, DOOR_VISION_PROBE)
    if (samples.some(isVisible)) {
      visibleDoorIds.push(w.id)
      eyeRings.forEach((boxed, i) => {
        if (samples.some((p) => !hiddenByZone(p) && inAnyRing(boxed, p))) eyeDoorIds[i].push(w.id)
      })
      return [{ ...w, door: doorForPlayer(withoutLock(door)) }]
    }
    // Porta de cômodo lembrado sai mesmo sem célula explorada ao lado (o
    // cômodo acabou de ser visto): com o estado LEMBRADO, nunca o atual.
    // A lembrança do cômodo não vence sala secreta nem teto fechado lá dentro
    // (`inHiddenPlace`): porta solta, sem `regionId`, com o meio na sala
    // escondida é dela — a amostra do lado que cai no cômodo não a leva junto.
    const probe = (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS
    const comodoCounts = !inHiddenPlace(wallMidpoint(w))
    const known = (p: RegionPoint): boolean => isPointExploredOpen(p) || (comodoCounts && !inHiddenPlace(p) && inKnownComodo(p))
    if (!doorSamples(w, probe).some(known)) return []
    const rememberedDoor = seenDoors?.get(w.id)
    // A lembrada já é a porta que o jogador recebeu (`hostSession` guarda a do recorte), mas o chamador
    // pode guardar outra coisa: passa pelo mesmo corte.
    return [{ ...w, door: doorForPlayer(rememberedDoor === undefined ? unseenDoor(door) : withoutLock(rememberedDoor)) }]
  }

  /**
   * Peça de chão na visão atual. As amostras de `floorPieceSamples` sozinhas
   * perdem peça grande vista só pela beirada; o token dentro dela ou um
   * vértice do anel de visão FUNDO dentro dela (não em cima da borda, que é a
   * parede que a separa da vizinha) também contam.
   */
  const floorSeenNow = (f: FloorPiece): boolean => {
    const b = pieceBounds(f)
    const near = rings.filter((r) => b.maxX >= r.minX && b.minX <= r.maxX && b.maxY >= r.minY && b.minY <= r.maxY)
    if (near.length === 0) return false
    if (floorPieceSamples(f).some(isVisible)) return true
    if (!olhoDeCima && ownTokens.some((t) => !inConcealZone({ x: t.x, y: t.y }) && pieceDistance(f, t.x, t.y) <= 0)) return true
    return near.some((r) =>
      r.ring.some(
        (v) => v.x >= b.minX && v.x <= b.maxX && v.y >= b.minY && v.y <= b.maxY && !inConcealZone(v) && pieceDistance(f, v.x, v.y) < -FLOOR_SEEN_DEPTH,
      ),
    )
  }
  const regrasDoChao: RecallRules<FloorPiece> = {
    allowed: (f) => !f.hidden,
    shown: (f) => jogadorVeItem('peca', f),
    placeOk: (f) => !hiddenFloorIds.has(f.id),
    seenNow: floorSeenNow,
    unseenOk: (f) => !memoryMode || !floorPieceSamples(f).some(isPointExploredOpen),
  }
  const floor = recallItems(map.floor, remembered?.floor, regrasDoChao)

  // A memória dos pinos (`pins`) é lida mais abaixo, depois dos objetos do
  // recorte (`propsDoRecorte`): o selo de desafio posto num objeto depende deles.
  const pinPoint = (p: Pin): RegionPoint => ({ x: p.x, y: p.y })

  /** Ponto no cone de quem espia e fora do que a zona esconde. */
  const seenByPeek = (point: RegionPoint): boolean => inPeekCone(point) && !hiddenByZone(point)
  /**
   * Parede de dentro do prédio espiado, no pacote. Só o trecho que o cone VÊ:
   * a amostra na própria reta cai na borda do anel (o raio para nela), então a
   * pergunta é feita também a `DOOR_VISION_PROBE` px de cada lado. Porta de
   * dentro vista sai inteira, aberta ou fechada como está — ela é pequena, e
   * cortá-la mudaria o id que o toque usa —, mas sem cadeado nem chave: olhar
   * não conta que está trancada, igual à porta vista de fora. Parede que
   * nenhum raio de quem espia acerta nem é amostrada (`peekTouchesWall`): prédio grande tem muita parede longe
   * do cone.
   */
  const peekedWallForPlayer = (w: Wall): Wall[] => {
    if (!isPeekInterior(w)) return []
    if (w.door !== null) {
      if (inConcealZone(wallMidpoint(w)) || !doorSamples(w, DOOR_VISION_PROBE).some((p) => seenByPeek(p) && isVisible(p))) return []
      visibleDoorIds.push(w.id)
      return [{ ...w, door: withoutLock(w.door) }]
    }
    if (!peekTouchesWall(w)) return []
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (len === 0) return []
    const nx = (-(w.y2 - w.y1) / len) * DOOR_VISION_PROBE
    const ny = ((w.x2 - w.x1) / len) * DOOR_VISION_PROBE
    const runs = wallRunsWhere(
      w,
      (p) => !inConcealZone(p) && (seenByPeek(p) || seenByPeek({ x: p.x + nx, y: p.y + ny }) || seenByPeek({ x: p.x - nx, y: p.y - ny })),
    )
    // Vista de ponta a ponta: sai a própria parede, com o id de sempre.
    const whole = runs.length === 1 && runs[0].x1 === w.x1 && runs[0].y1 === w.y1 && runs[0].x2 === w.x2 && runs[0].y2 === w.y2
    return whole ? [w] : runs
  }
  /**
   * Algum raio de quem espia termina nesta parede, ou (parede que não segura a
   * luz) alguma amostra dela está no cone. Todo trecho visto de uma parede que
   * segura a luz tem vértice do anel em cima: é onde o raio para.
   */
  const peekTouchesWall = (w: Wall): boolean => {
    if (!w.blocksLight) return wallLineSamples(w).some(seenByPeek)
    return peekVision.some((ring) => ring.some((v) => distanceToWall(v, w) <= PEEK_WALL_HIT))
  }

  /** Preenchida no recorte das regiões abaixo: só entra Sala que saiu no pacote. */
  const occupiedRooms: string[] = []

  /**
   * Células do cone pelo vão: centro no olhar da ficha junto ao vão, fora de
   * zona que esconde e de sala secreta. É o recorte do chão do prédio que sai e
   * o buraco que a tela do jogador abre no telhado (`glimpses`).
   */
  const glimpseCells = cellsWhere(
    glimpses.map((g) => g.box),
    (p) => inGlimpse(p) && !hiddenByZone(p) && !inSecretRoom(p),
  )

  /**
   * Células (da grade do pincel) do chão do prédio espiado que o cone mostra:
   * o CENTRO dentro do prédio, fora de qualquer teto que ainda esconde, de sala
   * secreta e de zona oculta, e à vista. Varre só a caixa do prédio cortada
   * pela caixa do cone, e só com espiada.
   */
  function peekFloorCells(): string[] {
    if (peekRings.length === 0) return []
    const keys = new Set<string>()
    for (const roof of closedRoofs) {
      if (!peekedRoofIds.has(roof.id)) continue
      for (const ring of peekRings) {
        const minX = Math.max(roof.minX, ring.minX)
        const maxX = Math.min(roof.maxX, ring.maxX)
        const minY = Math.max(roof.minY, ring.minY)
        const maxY = Math.min(roof.maxY, ring.maxY)
        if (minX > maxX || minY > maxY) continue
        for (let row = Math.floor(minY / REVEAL_BRUSH_CELL); row <= Math.floor(maxY / REVEAL_BRUSH_CELL); row += 1) {
          for (let col = Math.floor(minX / REVEAL_BRUSH_CELL); col <= Math.floor(maxX / REVEAL_BRUSH_CELL); col += 1) {
            const center = { x: (col + 0.5) * REVEAL_BRUSH_CELL, y: (row + 0.5) * REVEAL_BRUSH_CELL }
            if (inRoof(roof, center) && !roofHides(center) && !inSecretRoom(center) && isVisible(center)) keys.add(cellKeyAt(center))
          }
        }
      }
    }
    return [...keys]
  }
  const peekCells = peekFloorCells()

  /**
   * Chão que o jogador recebe. Peça escondida (`hiddenFloorIds`) continua sem
   * sair, mas o pedaço dela sob o corredor pintado sai recortado nas células
   * pintadas (`floorInCells`): sem isso o corredor revelado aparecia como uma
   * faixa do fundo, sem o chão que o mestre vê ali. A ordem das peças se
   * mantém, então 'subtract' continua abrindo buraco no que vem antes. O chão
   * do prédio espiado sai do mesmo jeito, nas células que o cone mostra.
   */
  // O cone pelo vão e a espiada devolvem o chão do prédio do mesmo jeito: só nas células deles.
  const floorCells = peekCells.length === 0 && glimpseCells.length === 0 ? shownCells : [...new Set([...shownCells, ...peekCells, ...glimpseCells])]
  /**
   * TERRENO onde ele não conhece nada (F-N02 e F-N14 da 0.5.62): o chão do
   * lugar ainda não visto vai (a forma, como o Liso de lá), mas o MATERIAL é a
   * textura dele e segue a regra das Texturas, que não saem do lugar que ele
   * não conhece (`texturasDoJogador`). A peça vai Lisa até ele conhecer algum
   * pedaço dela: vista agora, explorada ou num cômodo lembrado. Sem isso a
   * praça do cômodo nunca visto viajava com o material, e trocar só ele mudava
   * as beiradas do terreno visível (a escala da máscara e a ordem dos
   * materiais saem do terreno inteiro, `lib/terrenoDoChao.ts`).
   */
  // Antes de `isPointKnown` (que varre zonas, salas secretas e cômodos), o que ele exige: explorado, num anel de
  // visão, no pincel de revelar ou num cômodo conhecido. O resultado é o mesmo; a estrada que ele nunca viu não
  // paga a varredura inteira em cada amostra (no Goa, ~8 ms a mais por recorte sem isto).
  const talvezConheca = (p: RegionPoint): boolean =>
    (explored !== undefined && isPointExplored(explored, p)) || inAnyRing(rings, p) || inBrushReveal(p) || knownComodos.some((room) => inRoomStrictly(room, p))
  const conheceOTerreno = (p: RegionPoint): boolean => talvezConheca(p) && isPointKnown(p) && !inHiddenPlace(p) && !inConcealZone(p)
  // "Vista agora" é a resposta de `floorSeenNow` que `recallItems` já deu (`floor`): não refaz a conta.
  const chaoVistoAgora = new Set(floor.items.filter((i) => i.source === 'agora').map((i) => i.item.id))
  const terrenoConhecido = (f: FloorPiece): boolean => chaoVistoAgora.has(f.id) || amostrasDoTerreno(f, map.grid).some(conheceOTerreno)
  // MEMÓRIA SEM SPOILER: com memória, o chão sai na versão lembrada (`floor`); o recortado pelo pincel é o de agora.
  // CAMADAS: chão de camada escondida dos jogadores não sai (antes saía e só a tela dele escondia).
  const floorForPlayer = (f: FloorPiece): FloorPiece[] => {
    if (f.hidden) return []
    if (!hiddenFloorIds.has(f.id)) return [temMaterial(f) && !terrenoConhecido(f) ? semMaterial(floorPieceForPlayer(f)) : floorPieceForPlayer(f)]
    const clipped = floorCells.length > 0 ? floorInCells(f, floorCells) : null
    return clipped === null ? [] : [clipped]
  }
  const playerFloor = naCamadaDoJogador('peca', recalledList(map.floor, floor, memoryMode, (f) => hiddenFloorIds.has(f.id))).flatMap(floorForPlayer)
  /**
   * O CHÃO DO CÉU das nuvens (`ceuDasNuvensDoRecorte`), só a caixa, nunca o
   * chão. Mapa antigo: o de ANTES do corte por camada (`shown` de sempre, sem
   * olhar camada) — com Salas escondida o chão não sai, mas o céu segue a caixa
   * do chão conhecido, como em b934f2a1 (sem chão nenhum ele viraria o
   * retângulo do mapa inteiro). Mapa v2 com Chão escondido dos jogadores: céu
   * nenhum, que a caixa diria até onde vai o chão escondido. `null` = sem céu.
   */
  const chaoDoCeu: FloorPiece[] | null =
    map.versaoDasCamadas === 2
      ? camadas.jogadorVe('chao')
        ? playerFloor
        : null
      : nadaOcultoDoJogador
        ? playerFloor
        : recalledList(map.floor, recallItems(map.floor, remembered?.floor, { ...regrasDoChao, shown: () => true }), memoryMode, (f) => hiddenFloorIds.has(f.id)).flatMap(floorForPlayer)

  /**
   * Parede sem porta com algum trecho DENTRO da zona (`touchesZone`, amostrada
   * ao longo dela): sai recortada nos trechos que a zona NÃO esconde — fora
   * dela, ou no pedaço pintado (`wallRunsWhere` com `!hiddenByZone`). Mesma
   * regra de `zoneCutWall`: inteira fora da zona, só no pintado dentro dela.
   * Recortar só no pintado (`inBrushReveal`, que exige `inZoneRing`) apagava
   * também o trecho de FORA da zona: a parede lisa que só atravessa a zona
   * sumia inteira para o jogador, mas seguia na visão como parede invisível.
   * Amostra pintada não vale como "sem trecho escondido" para sair inteira:
   * o recorte é amostra a amostra, então o trecho escondido nunca vai junto.
   */
  const wallForPlayer = (w: Wall): Wall[] => {
    if (!touchesZone(w)) return [w]
    return wallRunsWhere(w, (p) => !hiddenByZone(p))
  }
  return { memoryMode, exploredPoint, comodoSeenPoint, markers, lines, stairs, drawingInHiddenPlace, touchesSecretOrZone, knownFromInside, drawingKnownFromInside, drawings, ringEntersRegion, regions, currentRegions, visibleDoorIds, walls, recalledWall, forgottenWallsStillRemembered, eyeDoorIds, doorWallForPlayer, floor, pinPoint, peekedWallForPlayer, occupiedRooms, glimpseCells, playerFloor, chaoDoCeu, wallForPlayer }
}
