import type { DoorState, Drawing, FloorPiece, MapData, MapMarker, Pin, Region, RegionPoint, Stair, Wall } from '../../types/map'
import type { FormaNoLugar } from './formaNoLugar'
import { byId, ordemComOsApagados, recalledList, recallItems, type RecallRules } from './memoriaDaPlanta'
import { stairMidpoint } from '../stairCurve'
import { contourSamples, DOOR_EXPLORED_PROBE_CELLS, DOOR_VISION_PROBE, doorSamples, drawingSamplePoints, FLOOR_SEEN_DEPTH, floorPieceSamples, interiorSamples, mostly, PEEK_WALL_HIT, stairSamples, wallLineSamples, wallMidpoint, wallSeenSamples, wallSideSamples } from './amostras'
import { type Box, type BoxedShape, boxOf, boxRings, inAnyRing, inRoomStrictly, ringReachesInto } from './caixas'
import { NESTING_TOLERANCE } from '../roomNesting'
import { dentroOuNaBorda } from '../faixasDoPoligono'
import { type Exploration, exploredCellInside, isPointExplored } from '../exploration'
import { mudancasAVista } from './mudouAVista'
import type { TetosDela } from './tetosQueElaConhece'
import { curvasLembradas, ehFecho } from './paredesForaDaZona'
import { drawingOutline, floorInCells, floorPieceForPlayer, wallRunsWhere } from './pincelNoChao'
import { doorForPlayer, unseenDoor, withoutLock } from './pecasParaJogador'
import { pieceBounds, pieceDistance } from '../floorSdf'
import { distanceToWall } from '../doorReach'
import { cellsWhere } from './vislumbres'
import { amostrasDaPeca, bordaDoConhecidoEntraNaPeca } from './chaoConhecido'
import { foraDoChaoLivre } from '../offFloor'
import { REVEAL_BRUSH_CELL } from '../revealBrushCell'
import { cellKeyAt } from '../concealBrush'
import { semMaterial, temMaterial } from '../terrenoDoChao'
import type { PlayerOnlyView } from './tiposDaVista'
import type { OndeConhece } from './ondeConhece'
import { ruasLongeDoConhecido, ruasQueSaemEmTrechos, trechosConhecidos } from './ruaEmTrechos'
import { chaoComAsRuas, mesmaRua, pedacosDaRuaMexida, ruasParaJogador } from './ruasLembradas'
import type { faseDosComodos } from './faseDosComodos'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'

/**
 * MEMÓRIA: marcadores, linhas, escadas, desenhos, Salas, paredes, portas e chão como o jogador os vê agora ou os lembra.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDaMemoria(ctx: {
  authorityByToken: ReturnType<typeof faseDasParedesTetosEVisao>['authorityByToken']
  brokenRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['brokenRoofIds']
  /** A cena tem bairro, mesmo com as casas numa camada que a jogadora não vê. */
  cenaComBairro: boolean
  /** O Chão ainda com o que a zona oculta tapa: é por ele que se sabe o que mudou. */
  chaoDaCena: MapData['floor']
  /** Tira de uma rua o que a zona oculta de hoje tapa; `undefined` = não há zona. */
  cortarRua: ((peca: FloorPiece) => readonly FloorPiece[]) | undefined
  closedRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofIds']
  closedRoofs: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofs']
  cobertoDeCima: ReturnType<typeof faseDosComodos>['cobertoDeCima']
  conhecidoSemASalaSecreta: ReturnType<typeof faseDosComodos>['conhecidoSemASalaSecreta']
  /** As caixas, em px, de tudo o que ela vê agora. */
  caixasDoOlhar: readonly Box[]
  casasMexidas: TetosDela['casasMexidas']
  explored: Exploration | undefined
  exploredShapeOpen: ReturnType<typeof faseDosComodos>['exploredShapeOpen']
  glimpses: ReturnType<typeof faseDasParedesTetosEVisao>['glimpses']
  hiddenByAncestorIds: ReturnType<typeof faseDasSalasSecretas>['hiddenByAncestorIds']
  hiddenFloorIds: ReturnType<typeof faseDasParedesTetosEVisao>['hiddenFloorIds']
  paredesAparadas: ReturnType<typeof faseDasParedesTetosEVisao>['paredesAparadas']
  paredeLembrada: ReturnType<typeof faseDasParedesTetosEVisao>['paredeLembrada']
  chaoDeFora: ReturnType<typeof faseDasParedesTetosEVisao>['chaoDeFora']
  inBrushReveal: ReturnType<typeof faseDasParedesTetosEVisao>['inBrushReveal']
  inComodoSeenNow: ReturnType<typeof faseDosComodos>['inComodoSeenNow']
  inGlimpse: ReturnType<typeof faseDasParedesTetosEVisao>['inGlimpse']
  inHiddenPlace: ReturnType<typeof faseDosComodos>['inHiddenPlace']
  inKnownComodo: ReturnType<typeof faseDosComodos>['inKnownComodo']
  inPeekCone: ReturnType<typeof faseDasParedesTetosEVisao>['inPeekCone']
  inRoof: ReturnType<typeof faseDasParedesTetosEVisao>['inRoof']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  insideClosedSecretRoom: ReturnType<typeof faseDasParedesTetosEVisao>['insideClosedSecretRoom']
  escondidoSemASalaSecreta: ReturnType<typeof faseDosComodos>['escondidoSemASalaSecreta']
  passaAVista: ReturnType<typeof faseDosComodos>['passaAVista']
  naSecreta: FormaNoLugar
  interiorRoofOf: ReturnType<typeof faseDasParedesTetosEVisao>['interiorRoofOf']
  inUnseenComodo: ReturnType<typeof faseDosComodos>['inUnseenComodo']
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
  olhoDeCima: boolean
  olhosNoChao: ReturnType<typeof faseDasCamadasEDosOlhos>['olhosNoChao']
  /** Só na cena com bairro (`ondeConhece.ts`). */
  onde: OndeConhece | undefined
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
  soltasNaTela: ReturnType<typeof faseDasParedesTetosEVisao>['soltasNaTela']
  swallowedByClosedRoof: ReturnType<typeof faseDasParedesTetosEVisao>['swallowedByClosedRoof']
  underRoofIds: ReturnType<typeof faseDasParedesTetosEVisao>['underRoofIds']
}) {
  const { authorityByToken, brokenRoofIds, caixasDoOlhar, casasMexidas, escondidoSemASalaSecreta, naSecreta, passaAVista, paredesAparadas, paredeLembrada, cenaComBairro, chaoDaCena, cortarRua, chaoDeFora, closedRoofIds, closedRoofs, cobertoDeCima, conhecidoSemASalaSecreta, explored, exploredShapeOpen, glimpses, hiddenByAncestorIds, hiddenFloorIds, inBrushReveal, inComodoSeenNow, inGlimpse, inHiddenPlace, inKnownComodo, inPeekCone, inRoof, inSecretRoom, insideClosedSecretRoom, interiorRoofOf, inUnseenComodo, isClosedSecret, isPeekInterior, isPointExploredOpen, isPointKnown, isShapeVisible, isVisible, jogadorVeItem, knownComodos, map, naCamadaDoJogador, olhoDeCima, olhosNoChao, onde, ownTokens, peekedRoofIds, peekRings, peekVision, remembered, rings, roofHides, secretRoomIds, secretRoomRings, seenDoors, soltasNaTela, swallowedByClosedRoof, underRoofIds } = ctx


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
    memoryMode ? points.some(inKnownComodo) : exploredShapeOpen(points)
  /** Com memória: ponto no cômodo que ele vê AGORA (`inComodoSeenNow`) conta como visto agora. */
  const comodoSeenPoint = (point: RegionPoint): boolean => memoryMode && inComodoSeenNow(point)
  const comodoSeenShape = (points: readonly RegionPoint[]): boolean => memoryMode && points.some(inComodoSeenNow)

  /** À vista, com a sala secreta fechada como chão aberto: para o que só passa por ela. */
  const vistaComoChao = (p: RegionPoint): boolean => isVisible(p) || (naSecreta.dentro(p) && passaAVista([p]))
  const mudancas = mudancasAVista({ grid: map.grid, aVista: vistaComoChao, olhares: caixasDoOlhar })
  const markerCenter = (m: MapMarker): RegionPoint => ({ x: m.cx, y: m.cy })
  const markers = recallItems(map.markers, remembered?.markers, {
    allowed: () => true,
    shown: (m) => jogadorVeItem('marcador', m),
    placeOk: (m) => !inHiddenPlace(markerCenter(m)),
    seenNow: (m) => isVisible(markerCenter(m)) || comodoSeenPoint(markerCenter(m)),
    unseenOk: (m) => exploredPoint(markerCenter(m)),
  })

  const lines = recallItems(map.lines, remembered?.lines, {
    allowed: () => true,
    shown: (l) => jogadorVeItem('linha', l),
    // Na sala secreta fechada vale o que sai dela (`formaNoLugar.ts`).
    placeOk: (l) => naSecreta.linha(l)?.points.some(escondidoSemASalaSecreta) === false,
    seenNow: (l) => passaAVista(naSecreta.linha(l)?.points ?? []) || comodoSeenShape(l.points),
    unseenOk: (l) => exploredShape(l.points),
    comoElaVe: mudancas.linha,
  })

  // O meio da escada desenhada: na curva, o meio do arco, não o da corda.
  const stairMid = (s: Stair): RegionPoint | null => stairMidpoint(s)
  const stairs = recallItems(map.stairs, remembered?.stairs, {
    allowed: (s) => !s.hidden && !s.secret,
    shown: (s) => jogadorVeItem('escada', s),
    placeOk: (s) => stairMid(s) !== null && !stairSamples(s).some(inHiddenPlace),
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
   * SALA SECRETA FECHADA (30/12/2026): as amostras já vêm sem o que acaba nela (`formaNoLugar.ts`). O desenho que está todo lá
   * (o tapete, o piso dela) não tem nenhuma; o que só passa por ela (a estrada, o gramado) sai INTEIRO, também no trecho de
   * dentro: a vista atravessa a sala e mostra o fundo.
   */
  const drawingInHiddenPlace = (samples: readonly RegionPoint[]): boolean =>
    samples.length === 0 || samples.some(inUnseenComodo) || mostly(samples, roofHides)
  const amostrasDeFora = (d: Drawing): readonly RegionPoint[] => {
    const deFora = naSecreta.desenho(d)
    return deFora === null ? [] : drawingSamplePoints(deFora)
  }

  /**
   * A VISÃO ENTRA NA FORMA FECHADA `points`: vértice ou meio de aresta de algum
   * anel de visão ESTRITAMENTE dentro dela, fora de lugar escondido (`ringReachesInto`). É a régua da Sala vista pela fresta
   * (`ringEntersRegion`), que agora vale também para o desenho com área e para
   * a área de paredes da textura (`knownFromInside`).
   */
  const ringEntersShape = (points: readonly RegionPoint[]): boolean => {
    const box = boxOf(points)
    if (box === null) return false
    // A própria lista, não uma cópia: as faixas dela ficam guardadas de um passo a outro (`lib/faixasDoPoligono.ts`).
    const shape: BoxedShape = { points, ...box }
    return rings.some(
      (b) =>
        b.maxX >= box.minX &&
        b.minX <= box.maxX &&
        b.maxY >= box.minY &&
        b.minY <= box.maxY &&
        // TERRENO ALTO: de cima, o ponto que o chão de quem olha cobre não diz que a visão entrou na forma.
        ringReachesInto(b.ring, shape, (p) => !(naSecreta.aparado(points) ? escondidoSemASalaSecreta : inHiddenPlace)(p) && (cobertoDeCima === null || !cobertoDeCima(p))),
    )
  }
  /** Algum vértice da forma dentro (ou em cima da borda) de sala secreta fechada. */
  const touchesSecretRoom = (points: readonly RegionPoint[]): boolean =>
    points.some((p) =>
      secretRoomRings.some(
        (b) =>
          p.x >= b.minX - NESTING_TOLERANCE &&
          p.x <= b.maxX + NESTING_TOLERANCE &&
          p.y >= b.minY - NESTING_TOLERANCE &&
          p.y <= b.maxY + NESTING_TOLERANCE &&
          dentroOuNaBorda(p, b.ring),
      ),
    )
  /**
   * FORMA FECHADA CONHECIDA POR DENTRO (modo teste do mestre, 12/11/2026: a
   * ficha em cima do cais não recebia o cais). As amostras de uma forma grande
   * ficam junto do contorno, e a visão curta no meio dela não pega nenhuma.
   * Conta a visão que entra nela agora e, com `comExplorado`, a célula
   * explorada dentro dela (`exploredCellInside`). Nunca perto de sala secreta
   * (`touchesSecretRoom`): o contorno que segue as paredes dela levaria a
   * silhueta do que ela esconde; lá vale só a regra das amostras.
   */
  const knownFromInside = (points: readonly RegionPoint[], comExplorado: boolean): boolean => {
    if (points.length < 3 || (touchesSecretRoom(points) && !naSecreta.aparado(points))) return false
    if (ringEntersShape(points)) return true
    return comExplorado && explored !== undefined && exploredCellInside(explored, points, (p) => !inHiddenPlace(p))
  }
  /** O contorno do desenho PINTADO com área (polígono, retângulo, círculo, elipse); traço, texto e forma vazada não têm. */
  const filledDrawingArea = (d: Drawing): readonly RegionPoint[] | null =>
    (d.kind === 'polygon' || d.kind === 'rect' || d.kind === 'circle' || d.kind === 'ellipse') && d.filled ? drawingOutline(d).points : null
  const drawingKnownFromInside = (d: Drawing, comExplorado: boolean): boolean => {
    const deFora = naSecreta.desenho(d)
    const area = deFora === null ? null : filledDrawingArea(deFora)
    return area !== null && knownFromInside(area, comExplorado)
  }

  const drawings = recallItems(map.drawings, remembered?.drawings, {
    allowed: (d) => !d.secret,
    shown: (d) => jogadorVeItem('desenho', d),
    placeOk: (d) => !drawingInHiddenPlace(amostrasDeFora(d)),
    seenNow: (d) => passaAVista(amostrasDeFora(d)) || comodoSeenShape(amostrasDeFora(d)) || drawingKnownFromInside(d, false),
    unseenOk: (d) => exploredShape(amostrasDeFora(d)),
    comoElaVe: mudancas.desenho,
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
      !underRoofIds.has(r.id) && !brokenRoofIds.has(r.id) && !swallowedByClosedRoof(r) && regionSamples(r).length > 0,
    seenNow: (r) => isShapeVisible(regionSamples(r)) || comodoSeenShape(regionSamples(r)) || ringEntersRegion(r),
    unseenOk: (r) => exploredShape(regionSamples(r)),
    // Da casa de telhado, a resposta é a que já decidiu o que o telhado cobre (`tetosQueElaConhece.ts`).
    comoElaVe: (era, eh) => casasMexidas.get(eh.id) ?? mudancas.sala(era, eh),
  })
  /** Versão ATUAL de cada região: o nome que o mestre esconde agora não volta pela memória. */
  const currentRegions = new Map(map.regions.map((r) => [r.id, r]))

  const visibleDoorIds: string[] = []
  /** Da parede curva que o mestre refez ou apagou, os pedaços que ela lembra: seguem como ela os viu, também onde só passam pela sala secreta fechada. */
  const daCurvaLembrada = new Set(curvasLembradas([...(remembered?.walls.values() ?? [])], new Set(map.walls.map((w) => w.id)), naSecreta.dentro).map(([id]) => id))
  const walls = recallItems(map.walls, remembered?.walls, {
    allowed: (w) => !w.hidden,
    shown: (w) => jogadorVeItem('parede', w),
    placeOk: (w) => {
      if (w.regionId !== undefined && secretRoomIds.has(w.regionId)) return false
      // A solta dentro da sala secreta fechada também: a autoridade olha através da sala (F09), e ela é de dentro.
      if (insideClosedSecretRoom(w) && !daCurvaLembrada.has(w.id)) return false
      return interiorRoofOf(w) === undefined
    },
    seenNow: (w) => {
      // Parede com textura: também a meia espessura + 1 px (`wallSeenSamples`).
      // O pedaço da parede curva que só passa pela sala secreta fechada é parede como em volta.
      const aVista = soltasNaTela.has(w) || daCurvaLembrada.has(w.id) ? vistaComoChao : isVisible
      if (w.door !== null ? doorSamples(w, DOOR_VISION_PROBE).some(aVista) : wallSeenSamples(w, map.grid).some(aVista)) return true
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
      return [...wallSeenSamples(w, map.grid), ...wallSideSamples(w, map.grid, probe)].some(soltasNaTela.has(w) ? conhecidoSemASalaSecreta : isPointExploredOpen)
    },
    comoElaVe: mudancas.parede,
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
    // O lado solto em que ela esbarrou mora na sala secreta fechada, e lá nenhum ponto conta como à vista: a pergunta é a de quem só passa por ela.
    if (soltasNaTela.has(w)) return [...wallSeenProbe(w), ...wallProbeSamples(w, (explored?.cell ?? map.grid) * DOOR_EXPLORED_PROBE_CELLS)].some(conhecidoSemASalaSecreta)
    if (wallSeenProbe(w).some(isVisible)) return true
    if (explored === undefined) return false
    return [...wallSeenProbe(w), ...wallProbeSamples(w, explored.cell * DOOR_EXPLORED_PROBE_CELLS)].some(isPointExploredOpen)
  }
  /**
   * A versão de `w` (de `knownWalls`) que o jogador recebe; `null` = ele nunca
   * a viu. Parede como o mestre a desenhou responde por `walls` (a lembrada
   * troca a de agora). A que mudou no caminho — porta secreta virada parede,
   * emenda, pedaço do disfarce, fim da Sala cortada — não tem id no mapa que responda por ela:
   * sai se está à vista ou com o lado explorado, sempre a versão de agora (a
   * lembrada de uma porta secreta sairia como porta).
   */
  const recalledWall = (w: Wall): Wall | null => {
    if ((mapWallsById.get(w.id) !== w && !paredesAparadas.has(w)) || ehFecho(w)) return wallSeenOrExplored(w) || inKnownComodoWall(w) ? w : null
    const entry = recalledWalls.get(w.id)
    if (entry === undefined) return inKnownComodoWall(w) ? w : null
    // A que o mestre não mexeu sai como está em `knownWalls`: a que entra na sala secreta fechada, já aparada.
    return entry.item === mapWallsById.get(w.id) ? w : paredeLembrada(entry.item)
  }
  /** A parede que o mestre apagou e o jogador ainda lembra (não viu o lugar vazio): sai como ele a viu. */
  const forgottenWallsStillRemembered = (): Wall[] =>
    walls.items.flatMap(({ item, source }) => {
      const w = source !== 'lembrado' || mapWallsById.has(item.id) ? null : daCurvaLembrada.has(item.id) ? item : paredeLembrada(item)
      if (w === null) return []
      if (w.door === null) return [w]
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
    const samples = doorSamples(w, DOOR_VISION_PROBE)
    if (samples.some(isVisible)) {
      visibleDoorIds.push(w.id)
      eyeRings.forEach((boxed, i) => {
        if (samples.some((p) => inAnyRing(boxed, p))) eyeDoorIds[i].push(w.id)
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
    // A da casa de telhado fechado, que ela só viu por dentro, fica na parede: o explorado de lá se apaga, e a lembrança da planta não.
    const lembrada = recalledWalls.get(w.id)?.source === 'lembrado'
    if (!doorSamples(w, probe).some((p) => known(p) || (lembrada && roofHides(p)))) return []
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
    if (!olhoDeCima && olhosNoChao.some((t) => pieceDistance(f, t.x, t.y) <= 0)) return true
    return near.some((r) =>
      r.ring.some(
        (v) => v.x >= b.minX && v.x <= b.maxX && v.y >= b.minY && v.y <= b.maxY && pieceDistance(f, v.x, v.y) < -FLOOR_SEEN_DEPTH && (cobertoDeCima === null || !cobertoDeCima(v)),
      ),
    )
  }
  const regrasDoChao: RecallRules<FloorPiece> = {
    allowed: (f) => !f.hidden,
    shown: (f) => jogadorVeItem('peca', f),
    placeOk: (f) => !hiddenFloorIds.has(f.id),
    // Da que passa por baixo de um teto fechado, só a parte de fora conta como vista.
    seenNow: (f) => (hiddenFloorIds.has(f.id) ? floorSeenNow(f) : chaoDeFora(f).some(floorSeenNow)),
    unseenOk: (f) => !memoryMode || !floorPieceSamples(f).some(isPointExploredOpen),
    comoElaVe: mudancas.chao,
  }
  // CIDADE (P30): a rua pintada vai em trechos. A que está longe de tudo o que ela conhece (P35) nem entra nas perguntas.
  const emTrechos = ruasQueSaemEmTrechos(map, cenaComBairro)
  const ruasLonge = ruasLongeDoConhecido(map.floor, (f) => emTrechos(f) && !hiddenFloorIds.has(f.id) && remembered?.floor.has(f.id) !== true, onde)
  const talvezNaCaixa = conhecidoSemASalaSecreta.talvezNaCaixa
  const trechoTalvez = talvezNaCaixa === undefined ? undefined : (b: Box): boolean => talvezNaCaixa(b.minX, b.minY, b.maxX, b.maxY)
  const chaoPerto = ruasLonge.size === 0 ? map.floor : map.floor.filter((f) => !ruasLonge.has(f))
  const floor = recallItems(chaoPerto, remembered?.floor, regrasDoChao)

  // A memória dos pinos (`pins`) é lida mais abaixo, depois dos objetos do
  // recorte (`propsDoRecorte`): o selo de desafio posto num objeto depende deles.
  const pinPoint = (p: Pin): RegionPoint => ({ x: p.x, y: p.y })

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
      if (!doorSamples(w, DOOR_VISION_PROBE).some((p) => inPeekCone(p) && isVisible(p))) return []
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
      (p) => inPeekCone(p) || inPeekCone({ x: p.x + nx, y: p.y + ny }) || inPeekCone({ x: p.x - nx, y: p.y - ny }),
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
    if (!w.blocksLight) return wallLineSamples(w).some(inPeekCone)
    return peekVision.some((ring) => ring.some((v) => distanceToWall(v, w) <= PEEK_WALL_HIT))
  }

  /** Preenchida no recorte das regiões abaixo: só entra Sala que saiu no pacote. */
  const occupiedRooms: string[] = []

  /**
   * Células do cone pelo vão: centro no olhar da ficha junto ao vão, fora de
   * sala secreta. É o recorte do chão do prédio que sai e
   * o buraco que a tela do jogador abre no telhado (`glimpses`).
   */
  const glimpseCells = cellsWhere(
    glimpses.map((g) => g.box),
    (p) => inGlimpse(p) && !inSecretRoom(p),
  )

  /**
   * Células (da grade do pincel) do chão do prédio espiado que o cone mostra:
   * o CENTRO dentro do prédio, fora de qualquer teto que ainda esconde, de sala
   * secreta, e à vista. Varre só a caixa do prédio cortada pela caixa do cone,
   * e só com espiada.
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
   * Chão que o jogador recebe. Peça escondida (`hiddenFloorIds`) não sai, e da
   * que passa para fora de um teto fechado sai o que está fora (`chaoDeFora`), mas
   * o cone pelo vão e a espiada devolvem o chão do prédio recortado nas células
   * deles (`floorInCells`). A ordem das peças se mantém, então 'subtract'
   * continua abrindo buraco no que vem antes. O pedaço pintado da zona oculta já
   * vem recortado no próprio mapa (`zonaComoChao.ts`).
   */
  const floorCells = peekCells.length === 0 ? glimpseCells : [...new Set([...peekCells, ...glimpseCells])]
  /**
   * TERRENO onde ele não conhece nada (F-N02 e F-N14 da 0.5.62): o MATERIAL é a
   * textura da peça e segue a regra das Texturas, que não saem do lugar que ele
   * não conhece (`texturasDoJogador`). A peça que a visão dele só raspou vai Lisa
   * até ele conhecer algum pedaço dela: vista agora, explorada ou num cômodo
   * lembrado; a que ele nunca viu nem vai (`vaiNoFio`, 27/12/2026). Sem isso a
   * praça do cômodo nunca visto viajava com o material, e trocar só ele mudava
   * as beiradas do terreno visível (a escala da máscara e a ordem dos
   * materiais saem do terreno inteiro, `lib/terrenoDoChao.ts`).
   */
  // Antes de `isPointKnown` (que varre salas secretas e cômodos), o que ele exige: explorado, num anel de
  // visão, no pincel de revelar ou num cômodo conhecido. O resultado é o mesmo; a estrada que ele nunca viu não
  // paga a varredura inteira em cada amostra (no Goa, ~8 ms a mais por recorte sem isto).
  const talvezConheca = (p: RegionPoint): boolean =>
    (explored !== undefined && isPointExplored(explored, p)) || inAnyRing(rings, p) || inBrushReveal(p) || knownComodos.some((room) => inRoomStrictly(room, p))
  const conheceOTerreno = (p: RegionPoint): boolean => talvezConheca(p) && isPointKnown(p) && !inHiddenPlace(p)
  // "Vista agora" é a resposta de `floorSeenNow` que `recallItems` já deu (`floor`): não refaz a conta.
  const chaoVistoAgora = new Set(floor.items.filter((i) => i.source === 'agora').map((i) => i.item.id))
  const terrenoConhecido = (f: FloorPiece): boolean => amostrasDaPeca(f, map.grid).some(conheceOTerreno)
  // MEMÓRIA SEM SPOILER: com memória, o chão sai na versão lembrada (`floor`); o recortado pelo pincel é o de agora.
  // CAMADAS: chão de camada escondida dos jogadores não sai (antes saía e só a tela dele escondia).
  // Da cortada por um teto fechado (`chaoDeFora`), cada pedaço responde por si: ver o de cá da casa não conta o do outro lado.
  const cortada = (f: FloorPiece): boolean => !hiddenFloorIds.has(f.id) && chaoDeFora(f)[0] !== f
  const floorForPlayer = (f: FloorPiece, vai: (pedaco: FloorPiece) => boolean = () => true): FloorPiece[] => {
    if (f.hidden) return []
    const inteira = !hiddenFloorIds.has(f.id) && !cortada(f)
    const visto = (pedaco: FloorPiece): boolean => (inteira ? chaoVistoAgora.has(f.id) : floorSeenNow(pedaco)) || terrenoConhecido(pedaco)
    const deFora = hiddenFloorIds.has(f.id)
      ? []
      : chaoDeFora(f).filter(vai).map((pedaco) => (temMaterial(pedaco) && !visto(pedaco) ? semMaterial(floorPieceForPlayer(pedaco)) : floorPieceForPlayer(pedaco)))
    const peloVao = !inteira && floorCells.length > 0 ? floorInCells(f, floorCells) : null
    return peloVao === null ? deFora : [...deFora, peloVao]
  }
  const chaoDaCamada = naCamadaDoJogador('peca', recalledList(chaoPerto, floor, memoryMode, (f) => hiddenFloorIds.has(f.id)))
  const nuncaVistas = new Set(floor.items.filter((i) => i.source === 'nunca-visto').map((i) => i.item.id))
  // Sem as da sala secreta fechada, que não seguram o olhar dele: citá-las aqui faria o buraco atrás dela faltar.
  const limitesDoOlhar = {
    grid: map.grid,
    coberto: cobertoDeCima,
    paredes: foraDoChaoLivre(map) ? null : map.walls.filter((w) => w.regionId === undefined || !secretRoomIds.has(w.regionId)),
  }
  /**
   * A peça que ele nunca viu não vai, nem lisa. Vai a que tem um pedaço no que ele conhece, até a lasca que a visão ou a lembrança
   * dele raspou, que a tela a pinta. A sala secreta fechada conta como chão aberto (`conhecidoSemASalaSecreta`).
   * TERRENO ALTO: o pedaço embaixo do chão de quem olha não conta.
   */
  const temPedacoConhecido = (f: FloorPiece): boolean =>
    amostrasDaPeca(f, map.grid).some((p) => talvezConheca(p) && conhecidoSemASalaSecreta(p) && (cobertoDeCima === null || !cobertoDeCima(p))) ||
    bordaDoConhecidoEntraNaPeca(f, rings, explored?.rings ?? [], limitesDoOlhar)
  const vaiNoFio = (f: FloorPiece): boolean => !nuncaVistas.has(f.id) || temPedacoConhecido(f)
  // A rua que sai em trechos só responde por eles, abaixo.
  const emPedacos = (f: FloorPiece): boolean => emTrechos(f) && !hiddenFloorIds.has(f.id)
  const chaoPronto = chaoDaCamada.map((f): FloorPiece[] => {
    if (emPedacos(f)) return []
    if (cortada(f)) return floorForPlayer(f, temPedacoConhecido)
    return vaiNoFio(f) ? floorForPlayer(f) : []
  })
  // A rua mexida é lembrada casa por casa (`ruasLembradas.ts`); a que está como ela a conhece sai do Chão de agora.
  const ehRua = ruasQueSaemEmTrechos({ offFloor: map.offFloor, floor: chaoDaCena }, cenaComBairro)
  /** A rua no lugar fechado é a que ela pode ver: quando ele se abre longe dela, o que havia ali é novo. */
  const comoElaPodeVer = (f: FloorPiece): readonly FloorPiece[] => {
    const deFora = !ehRua(f) || cortarRua === undefined ? [f] : cortarRua(f)
    return deFora.length === 0 || (deFora.length === 1 && deFora[0].id === f.id) ? deFora : [f]
  }
  const ruas = ruasParaJogador({
    floor: cortarRua === undefined ? chaoDaCena : chaoDaCena.flatMap(comoElaPodeVer),
    lembrado: remembered?.ruas,
    conhecidas: remembered?.floor,
    grid: map.grid,
    emTrechos: ehRua,
    conhece: talvezConheca,
    talvez: onde,
    aVista: vistaComoChao,
    lembra: (id) => cenaComBairro && floor.plan.has(id),
    naTela: (f) => (ehRua(f) ? trechosConhecidos(f, map.grid, conheceOTerreno, trechoTalvez).length > 0 : chaoPronto.some((pecas) => pecas.some((p) => p.id === f.id))),
    emDia: (id, nova) => mesmaRua(floor.plan.get(id) ?? null, nova, map.grid),
  })
  const daCena = byId(chaoDaCena.filter((f) => ruas?.mexidas.has(f.id) === true))
  /** A rua num lugar fechado para ela é a do lado de fora: acaba na entrada dele, ou passa inteira, e ali conta como em volta. */
  const semASecreta = (f: FloorPiece): readonly FloorPiece[] => {
    const deFora = naSecreta.rua(f)
    return deFora === null ? [] : [deFora]
  }
  const semAZona = (f: FloorPiece): readonly FloorPiece[] => (cortarRua?.(f) ?? [f]).flatMap(semASecreta)
  const conheceARua = (p: RegionPoint): boolean => talvezConheca(p) && conhecidoSemASalaSecreta(p)
  const pedacosDeMexida = new Set([...(ruas?.mexidas.keys() ?? []), ...[...daCena.values()].flatMap((f) => semAZona(f).map((pedaco) => pedaco.id))])
  const deAgora = byId(chaoPerto)
  // Quem decide se a rua sai em trechos é a peça do mestre: a que a visão só raspa já perdeu o material em `floorForPlayer`, e iria
  // inteira.
  const saidas = chaoDaCamada.map((f, i) => {
    if (!emPedacos(f)) return { id: f.id, pecas: chaoPronto[i] }
    const atual = pedacosDeMexida.has(f.id) ? undefined : deAgora.get(f.id)
    const trechos = atual === undefined ? [] : semASecreta(atual).flatMap((parte) => trechosConhecidos(parte, map.grid, conheceARua, trechoTalvez))
    return { id: f.id, pecas: trechos.length > 0 && vaiNoFio(f) ? trechos : [] }
  })
  const playerFloor = chaoComAsRuas(saidas, ruas, (id, rua) => {
    const atual = daCena.get(id)
    if (atual?.hidden === true) return []
    const nova = atual !== undefined && ehRua(atual) && !hiddenFloorIds.has(id) ? atual : null
    return pedacosDaRuaMexida(rua, nova, { grid: map.grid, conhece: conheceARua, cortar: (f) => (f.hidden === true || !jogadorVeItem('peca', f) ? [] : semAZona(f)) })
  })
  /** As paredes que vão para ela, com a apagada que ela lembra no lugar em que estava: a ordem delas é a do desenho. */
  const comAsParedesLembradas = (saem: Wall[]): Wall[] => {
    const lembradas = forgottenWallsStillRemembered()
    if (lembradas.length === 0) return saem
    const porId = new Map(lembradas.map((w) => [w.id, w]))
    // Uma parede do mapa pode sair em pedaços, um depois do outro: o primeiro de cada id guarda o lugar.
    const daqui = new Map<string, Wall[]>()
    for (const w of saem) daqui.set(w.id, [...(daqui.get(w.id) ?? []), w])
    const ordem = ordemComOsApagados([...daqui.keys()], [...walls.plan.keys()], (id) => porId.has(id))
    return ordem.flatMap((id) => daqui.get(id) ?? porId.get(id) ?? [])
  }

  return { memoryMode, exploredPoint, comodoSeenPoint, markers, lines, stairs, drawingInHiddenPlace, touchesSecretRoom, knownFromInside, drawingKnownFromInside, drawings, ringEntersRegion, regions, currentRegions, visibleDoorIds, walls, recalledWall, comAsParedesLembradas, eyeDoorIds, doorWallForPlayer, floor, pinPoint, peekedWallForPlayer, occupiedRooms, glimpseCells, playerFloor, ruas }
}
