import type { AreaBounds, AreaSelection } from '../../../lib/areaSelection'
import type { GuidePointKind } from '../../../lib/guideBoxes'
import { vizinhosDoVertice } from '../../../lib/alinhamento'
import { findBoxCornerHandleAt, findNearestVertexHandleAt, findRoomCornerHandleAt, findVertexHandleAt, isOnRadiusHandle } from '../../../lib/handleHitArea'
import { canInteract } from '../../../lib/itemTransform'
import { drawingBoundingBox, tokenBoundingBox, type Corner } from '../../../lib/objectTransform'
import { alcasDoDesenho, editavelPorPontos, type DesenhoPorPontos } from '../../../lib/pontosChave'
import { regionEdgeMidpoints } from '../../../lib/roomLink'
import { hasRoomCornerHandles, type RoomCorner } from '../../../lib/roomOps'
import type { SelectionItem } from '../../../lib/selectionModel'
import { pointBox } from '../../../lib/smartGuides'
import { useMapStore } from '../../../stores/mapStore'
import type { Drawing, MapData } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import type { createCarimboAlcaGesture } from '../../carimboAlcaGesture'
import type { createDoorEndGesture } from '../../doorEndGesture'
import { circleDrawingRadiusHandle } from '../../drawEditHandles'
import type { ModoDoGesto } from '../../modoDoGesto'
import type { createRoomRotateGesture } from '../../roomRotateGesture'
import type { createStairHandleGesture } from '../../stairHandleGesture'
import type { Point } from '../../world'

/**
 * AS ALÇAS DA SELEÇÃO ÚNICA no pointerdown do Selecionar (`PixiCanvas.tsx`,
 * Fase 3 da arrumação, pedaços 2 e 3): com UM item escolhido, o aperto numa
 * alça dele (canto, raio, ponto, ponta, chip, bolinha de girar; na Sala também
 * o vértice e o meio de lado) começa o gesto da alça em vez do arrasto do
 * corpo. Saiu do `useEffect` gigante sem mudar o
 * comportamento: a ordem dos ramos é a de antes, e o estado do gesto que cada
 * ramo arma continua morando no canvas, exposto por get/set no contexto.
 */

/** O estado do gesto que as alças armam. Cada campo é get/set sobre o `let` do canvas. */
export interface ContextoDasAlcas {
  mode: ModoDoGesto
  resizingDrawingId: string | null
  resizingDrawingCorner: Corner | null
  resizingDrawingSnapshot: MapData | null
  draggingCurveId: string | null
  draggingCurvePointIndex: number
  curveDragSnapshot: MapData | null
  draggingLineId: string | null
  draggingLinePointIndex: 0 | 1
  pointGuideBoxes: AreaBounds[]
  draggingLightId: string | null
  lightRadiusDragSnapshot: MapData | null
  draggingWallPointId: string | null
  draggingWallPointIndex: 0 | 1
  pointDragSnapshot: MapData | null
  pointDragAnchors: Point[]
  resizingTokenId: string | null
  resizingTokenSnapshot: MapData | null
  resizingRoomId: string | null
  resizingCorner: RoomCorner | null
  roomCornerDragSnapshot: MapData | null
  draggingRegionId: string | null
  draggingRegionPointIndex: number
  /** A escala da câmera agora: o alcance da alça é em px de tela. */
  readonly escala: number

  readonly stairHandleGesture: Pick<ReturnType<typeof createStairHandleGesture>, 'begin'>
  readonly roomRotateGesture: Pick<ReturnType<typeof createRoomRotateGesture>, 'begin' | 'beginStair' | 'beginCarimbo'>
  readonly doorEndGesture: Pick<ReturnType<typeof createDoorEndGesture>, 'begin'>
  readonly carimboAlcaGesture: Pick<ReturnType<typeof createCarimboAlcaGesture>, 'begin'>
  readonly startKeyPointDrag: (drawing: DesenhoPorPontos, chave: number, alca: Point, pegouEm: Point, snapshot: MapData | null) => void
  readonly startPointGuides: (moving: Partial<AreaSelection>, points: GuidePointKind) => AreaBounds[]
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly updateCursor: () => void
  readonly redrawEditHandles: () => void
}

/** O aperto que pode cair numa alça. */
export interface ApertoNaAlca {
  readonly activeTool: DrawingTool
  readonly single: SelectionItem | null
  readonly button: number
  readonly worldPoint: Point
  readonly map: MapData
}

/**
 * Alças do desenho escolhido. Devolve `true` quando o aperto pegou uma alça
 * (o gesto já foi armado e o pointerdown para ali).
 */
function alcaDoDesenho(ctx: ContextoDasAlcas, id: string, worldPoint: Point, map: MapData): boolean {
  // Travado (E2): nenhuma alça pega o desenho.
  const drawing = map.drawings.find((d) => d.id === id && canInteract(d))

  // B3 (bug3 "mover e redimensionar"): alça de canto de rect/ellipse,
  // ANTES de curve/line abaixo — um clique numa alça tem prioridade
  // sobre qualquer outro gesto dessa seleção. O polígono saiu daqui em
  // 08/10/2026: tem alça de vértice, logo abaixo.
  if (drawing && (drawing.kind === 'rect' || drawing.kind === 'ellipse')) {
    const box = drawingBoundingBox(drawing)
    const corner = box ? findBoxCornerHandleAt(box, worldPoint, ctx.escala) : null
    if (corner !== null) {
      ctx.mode = 'resizing-drawing-corner'
      ctx.resizingDrawingId = id
      ctx.resizingDrawingCorner = corner
      ctx.resizingDrawingSnapshot = map
      return true
    }
  }

  // Traço do Pincel e polígono (forma Polígono e pintura do balde):
  // alças de ponto-chave, como a sala livre (lib/pontosChave.ts). A
  // cheia arrasta o ponto e o trecho em volta acompanha; a vazada cria
  // um ponto-chave no meio do trecho e já sai arrastando, num Ctrl+Z só.
  if (drawing && editavelPorPontos(drawing)) {
    const alcas = alcasDoDesenho(drawing, ctx.escala)
    const vertice = findNearestVertexHandleAt(alcas.vertices, worldPoint, ctx.escala)
    if (vertice !== null) {
      const alca = alcas.vertices[vertice]
      ctx.startKeyPointDrag(drawing, alca.chave, alca, worldPoint, map)
      return true
    }
    const meio = findNearestVertexHandleAt(alcas.meios, worldPoint, ctx.escala)
    if (meio !== null) {
      const alca = alcas.meios[meio]
      const chave = useMapStore.getState().insertDrawingKeyPoint(id, alca.depoisDaChave)
      if (chave !== null) {
        ctx.startKeyPointDrag(drawing, chave, alca, worldPoint, null)
        return true
      }
    }
  }

  // Onda 3, item 18 (Frente B) — círculo era o único Drawing sem
  // alça NENHUMA. Mesma alça de raio da Luz (drawLightRadiusHandle,
  // generalizada em drawEditHandles.ts), adaptando cx/cy pra x/y via
  // `circleDrawingRadiusHandle`.
  if (drawing && drawing.kind === 'circle' && isOnRadiusHandle(circleDrawingRadiusHandle(drawing), worldPoint, ctx.escala)) {
    ctx.mode = 'resizing-drawing-radius'
    ctx.resizingDrawingId = id
    ctx.resizingDrawingSnapshot = map
    return true
  }

  if (drawing && drawing.kind === 'curve' && alcaDaCurva(ctx, id, drawing, worldPoint, map)) return true

  if (drawing && drawing.kind === 'line') {
    const index = findVertexHandleAt(
      [{ x: drawing.x1, y: drawing.y1 }, { x: drawing.x2, y: drawing.y2 }],
      worldPoint,
      ctx.escala,
    )
    if (index !== null) {
      ctx.mode = 'dragging-line-point'
      ctx.draggingLineId = id
      // findVertexHandleAt é genérico sobre number; o array de entrada
      // tem exatamente 2 pontos (x1,y1 e x2,y2), então o índice retornado
      // só pode ser 0 ou 1 — o mesmo par que updateLinePoint espera.
      ctx.draggingLinePointIndex = index as 0 | 1
      ctx.pointGuideBoxes = ctx.startPointGuides({ drawings: [id] }, 'wall-ends')
      return true
    }
  }
  return false
}

/** Ponto da curva, ou o meio de um trecho (insere o ponto ali e já o arrasta). */
function alcaDaCurva(ctx: ContextoDasAlcas, id: string, drawing: Extract<Drawing, { kind: 'curve' }>, worldPoint: Point, map: MapData): boolean {
  const index = findVertexHandleAt(drawing.points, worldPoint, ctx.escala)
  if (index !== null) {
    ctx.mode = 'dragging-curve-point'
    ctx.draggingCurveId = id
    ctx.draggingCurvePointIndex = index
    ctx.curveDragSnapshot = map
    return true
  }

  // Ponto médio de cada trecho consecutivo (i, i+1) — Curva NÃO fecha
  // como polígono, então são length-1 midpoints, não length. Achou um
  // perto do clique: insere o ponto ali (mapFactory.insertCurvePoint)
  // e já entra arrastando ele, mesmo padrão "insere e já arrasta" do
  // midpoint de aresta de Região logo abaixo.
  const midpoints: Point[] = []
  for (let i = 0; i < drawing.points.length - 1; i += 1) {
    const a = drawing.points[i]
    const b = drawing.points[i + 1]
    midpoints.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
  const midpointIndex = findVertexHandleAt(midpoints, worldPoint, ctx.escala)
  if (midpointIndex === null) return false
  const midpoint = midpoints[midpointIndex]
  useMapStore.getState().insertCurvePoint(id, midpointIndex, midpoint.x, midpoint.y)
  ctx.mode = 'dragging-curve-point'
  ctx.draggingCurveId = id
  ctx.draggingCurvePointIndex = midpointIndex + 1
  // insertCurvePoint acima já empurrou seu próprio snapshot (o `map`
  // de antes da inserção) pro `past` — o drag do ponto recém-criado
  // que começa agora não deve commitar um segundo, senão um Ctrl+Z
  // só desfaria o arrasto e deixaria o ponto inserido (sem forma) pra
  // trás, exigindo um segundo Ctrl+Z pra remover a inserção em si.
  ctx.curveDragSnapshot = null
  return true
}

/** Bolinha de ponta da parede solta (a da sala e a porta têm alça própria). */
function alcaDaParede(ctx: ContextoDasAlcas, id: string, worldPoint: Point, map: MapData): boolean {
  const wall = map.walls.find((w) => w.id === id)
  // A porta não tem bolinha de ponta: a ponta dela anda pela alça da porta, ao longo da parede.
  if (!wall || wall.regionId !== undefined || wall.door !== null) return false
  const index = findVertexHandleAt(
    [{ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }],
    worldPoint,
    ctx.escala,
  )
  if (index === null) return false
  ctx.mode = 'dragging-wall-point'
  ctx.draggingWallPointId = wall.id
  // findVertexHandleAt é genérico sobre number; o array de entrada
  // tem exatamente 2 pontos (x1,y1 e x2,y2), então o índice retornado
  // só pode ser 0 ou 1 — o mesmo par que updateWallPoint espera.
  ctx.draggingWallPointIndex = index as 0 | 1
  // A outra ponta fica parada o gesto inteiro: é a âncora do grude
  // de ângulo e entra nas candidatas da guia, como o ponto de partida
  // ao desenhar (`DraftGuide.endBoxes`) — a guia magenta acende
  // quando a ponta puxada cai na reta dela.
  const outraPonta = index === 0 ? { x: wall.x2, y: wall.y2 } : { x: wall.x1, y: wall.y1 }
  ctx.pointDragSnapshot = map
  ctx.pointDragAnchors = [outraPonta]
  ctx.pointGuideBoxes = [...ctx.startPointGuides({ walls: [wall.id] }, 'wall-ends'), pointBox(outraPonta)]
  return true
}

/**
 * Alças da Sala ou da região escolhida (ou da parede de uma sala, que edita a
 * sala dona): girar, canto da sala retangular, vértice e meio de lado.
 */
function alcaDaSala(ctx: ContextoDasAlcas, single: SelectionItem, worldPoint: Point, map: MapData): boolean {
  let editRegionId: string | null = null
  if (single.kind === 'region') {
    editRegionId = single.id
  } else if (single.kind === 'wall') {
    const wall = map.walls.find((w) => w.id === single.id)
    if (wall && wall.regionId !== undefined) editRegionId = wall.regionId
  }
  if (editRegionId === null) return false

  const region = map.regions.find((r) => r.id === editRegionId)
  // `canInteract`: travada agora fica SELECIONADA, então as alças de
  // canto/vértice/midpoint passariam a ser alcançáveis. Travado vale
  // pra geometria também, não só pro corpo.
  if (!region || !canInteract(region)) return false
  // Alça de girar (bolinha acima da Sala): antes do canto — ela
  // fica FORA da sala, e é o que está por cima nesse ponto.
  if (region.room && ctx.roomRotateGesture.begin(editRegionId, worldPoint, ctx.escala)) {
    ctx.mode = 'rotating-room'
    ctx.redrawEditHandles()
    ctx.updateCursor()
    return true
  }
  // Sala retangular (Region.room?.shape === 'rect'): resize SÓ
  // pelos 4 cantos (findRoomCornerHandleAt, lib/handleHitArea.ts) — nunca cai
  // no arrasto de vértice/midpoint genérico abaixo, que deixaria a
  // sala virar um quadrilátero torto e dessincronizaria as 4
  // paredes vinculadas (resizeRoomCornerLive já cuida da sync,
  // ver mapFactory.ts). Girada torta, o canto estica no eixo
  // dela (`hasRoomCornerHandles`, pedido de 11/11/2026).
  if (region.room?.shape === 'rect') {
    const corner = hasRoomCornerHandles(region.points) ? findRoomCornerHandleAt(region.points, worldPoint, ctx.escala) : null
    if (corner === null) return false
    ctx.mode = 'resizing-room-corner'
    ctx.resizingRoomId = editRegionId
    ctx.resizingCorner = corner
    ctx.roomCornerDragSnapshot = map
    return true
  }

  const vertexIndex = findVertexHandleAt(region.points, worldPoint, ctx.escala)
  if (vertexIndex !== null) {
    ctx.mode = 'dragging-region-point'
    ctx.draggingRegionId = editRegionId
    ctx.draggingRegionPointIndex = vertexIndex
    ctx.pointDragSnapshot = map
    ctx.pointDragAnchors = vizinhosDoVertice(region.points, vertexIndex)
    ctx.pointGuideBoxes = [...ctx.startPointGuides({ regions: [editRegionId] }, 'room-vertices'), ...ctx.pointDragAnchors.map(pointBox)]
    return true
  }

  const midpoints = regionEdgeMidpoints(region.points)
  const midpointIndex = findVertexHandleAt(midpoints, worldPoint, ctx.escala)
  if (midpointIndex === null) return false
  const midpoint = midpoints[midpointIndex]
  useMapStore.getState().insertRegionPoint(editRegionId, midpointIndex, midpoint.x, midpoint.y, crypto.randomUUID())
  ctx.mode = 'dragging-region-point'
  ctx.draggingRegionId = editRegionId
  ctx.draggingRegionPointIndex = midpointIndex + 1
  // Sem `pointDragSnapshot`: o `insertRegionPoint` acima já é o
  // passo de desfazer deste gesto (um Ctrl+Z tira o vértice
  // novo, onde quer que ele tenha parado). Os vizinhos do
  // vértice novo são as duas pontas do lado em que ele nasceu.
  ctx.pointDragSnapshot = null
  const depoisDoLado = region.points[(midpointIndex + 1) % region.points.length]
  ctx.pointDragAnchors = [
    { x: region.points[midpointIndex].x, y: region.points[midpointIndex].y },
    { x: depoisDoLado.x, y: depoisDoLado.y },
  ]
  ctx.pointGuideBoxes = [...ctx.startPointGuides({ regions: [editRegionId] }, 'room-vertices'), ...ctx.pointDragAnchors.map(pointBox)]
  return true
}

/**
 * O aperto do Selecionar numa alça do item escolhido sozinho. Devolve `true`
 * quando pegou uma (o gesto da alça já está armado); `false` deixa o
 * pointerdown seguir para o arrasto do corpo e a seleção por clique.
 */
export function pegarAlcaDaSelecaoUnica(ctx: ContextoDasAlcas, aperto: ApertoNaAlca): boolean {
  const { activeTool, single, button, worldPoint, map } = aperto
  if (activeTool !== 'select' || single === null) return false

  if (single.kind === 'drawing' && alcaDoDesenho(ctx, single.id, worldPoint, map)) return true

  // Alças da escada selecionada: antes do arrasto do corpo (o hit-test
  // genérico lá embaixo pegaria a escada e a moveria inteira). Escada
  // travada, ou na camada travada, não começa nada aqui.
  if (single.kind === 'stair' && button === 0 && ctx.stairHandleGesture.begin(single.id, worldPoint, ctx.escala)) {
    ctx.mode = 'resizing-stair'
    ctx.updateCursor()
    return true
  }
  // Alça de girar da escada (a bolinha da sala e do objeto, acima da caixa dela):
  // depois das alças de tamanho e curva, que seguem como eram.
  if (single.kind === 'stair' && button === 0 && ctx.roomRotateGesture.beginStair(single.id, worldPoint, ctx.escala)) {
    ctx.mode = 'rotating-room'
    ctx.redrawEditHandles()
    ctx.updateCursor()
    return true
  }

  if (single.kind === 'light') {
    const light = map.lights.find((l) => l.id === single.id)
    if (light && isOnRadiusHandle(light, worldPoint, ctx.escala)) {
      ctx.mode = 'dragging-light-radius'
      ctx.draggingLightId = light.id
      ctx.lightRadiusDragSnapshot = map
      return true
    }
  }

  // Alça de ponta da PORTA selecionada (pixi/doorEndGesture.ts): antes das
  // bolinhas da parede solta e das alças da sala dona — o chip da ponta é
  // o que está por cima ali.
  if (single.kind === 'wall' && button === 0 && ctx.doorEndGesture.begin(single.id, worldPoint, ctx.escala)) {
    ctx.mode = 'resizing-door'
    ctx.updateCursor()
    return true
  }

  if (single.kind === 'wall' && alcaDaParede(ctx, single.id, worldPoint, map)) return true

  // B3 (bug3 "mover e redimensionar"): alça de canto de Token/Prop.
  // Respeita `canInteract` (item travado não ganha alça de resize),
  // mesmo padrão de dragging-token/dragging-prop mais abaixo.
  if (single.kind === 'token') {
    const token = map.tokens.find((t) => t.id === single.id)
    // Ficha-pino (MAPA DE CONTINENTE) não tem alça de canto (`drawEditHandles`): o aperto ali arrasta o pino.
    if (token && canInteract(token) && !ctx.pinosDaCena(map).has(token.id)) {
      const corner = findBoxCornerHandleAt(tokenBoundingBox(token, map.grid), worldPoint, ctx.escala)
      if (corner !== null) {
        ctx.mode = 'resizing-token'
        ctx.resizingTokenId = token.id
        ctx.resizingTokenSnapshot = map
        return true
      }
    }
  }

  // ALÇAS DO CARIMBO (16/11/2026): o chip de canto muda o tamanho e a bolinha gira,
  // como no objeto — antes do arrasto do corpo, que pegaria o carimbo e o moveria.
  // Travado, ou na camada travada, não começa nada aqui (os dois `begin` conferem).
  if (single.kind === 'carimbo' && button === 0) {
    if (ctx.carimboAlcaGesture.begin(single.id, worldPoint, ctx.escala)) {
      ctx.mode = 'resizing-carimbo'
      ctx.updateCursor()
      return true
    }
    if (ctx.roomRotateGesture.beginCarimbo(single.id, worldPoint, ctx.escala)) {
      ctx.mode = 'rotating-room'
      ctx.redrawEditHandles()
      ctx.updateCursor()
      return true
    }
  }

  return alcaDaSala(ctx, single, worldPoint, map)
}
