import type { Graphics } from 'pixi.js'
import type { Light, MapData, Drawing, Region, Stair } from '../types/map'
import type { Selection, DrawingTool } from '../types/tools'
import type { Point } from './world'
import { alcasDeCurvar, meiosDoContorno, pontasDaParedeInteira } from '../lib/alcasDaCurva'
import { curvasDoContorno } from '../regras/paredeCurva/noMapa'
import { alcasDoDesenho, editavelPorPontos } from '../lib/pontosChave'
import { hasRoomCornerHandles } from '../lib/roomOps'
import { propRotateHandle, ROOM_ROTATE_HANDLE, roomRotateHandle, roomRotationOf, rotationTrig, type RoomRotateHandle } from '../lib/roomRotation'
import { noEixoDoCone } from '../regras/luz/formaDaLuz'
import { isLocked } from '../lib/itemTransform'
import { cornerHandleExtent, drawCornerHandle, drawCornerHandlesOnScreen, drawRoomHandles } from './drawRoomHandles'
import { stairHandles } from '../lib/stairHandles'
import { stairLength } from '../lib/stairCurve'
import { stairRotateHandle } from '../lib/stairRotation'
import { alcaDaCurvaDaCerca } from '../lib/cercaCurva'
import { alcasDaFicha, drawingBoundingBox, propBoundingBox, propCorners } from '../lib/objectTransform'
import { drawBoxResizeHandles } from './drawResizeHandles'
import { caixaDoCarimbo, carimboPorId } from '../lib/carimbos'
import { alcaDeGirarDoCarimbo, carimboComAlcas } from '../lib/alcasDoCarimbo'
import { alignToPixel, pixelGrid, strokeWidthInWorld } from './pixelAlign'
import { selectionOutlineWidth } from './drawWalls'
import {
  SELECTION_COLOR, STROKE_WEIGHT, HANDLE_VISUAL_RADIUS, HANDLE_MIDPOINT_RADIUS, CORNER_HANDLE_KEYLINE_COLOR,
  CORNER_HANDLE_KEYLINE_WIDTH,
} from './constants'

/** Tolerância de clique/arrasto sobre a alça de raio da Luz, em px de mundo —
 *  mesma ordem de grandeza de VERTEX_MAGNET_TOLERANCE (12) usada pros outros
 *  ímãs de vértice do app. */
export const LIGHT_RADIUS_HANDLE_TOLERANCE = 10

/**
 * Forma mínima que a alça de raio precisa pra desenhar/hit-testar: um centro
 * e um raio. `Light` a satisfaz nativamente (`x`/`y`/`radius`) — generalizado
 * de `Light` pra este tipo estrutural (item 18 do plano) pra a MESMA alça
 * servir também o Drawing 'circle', que guarda o centro em `cx`/`cy` em vez
 * de `x`/`y`; quem chama com um Drawing circle passa um objeto adaptado
 * (ver `circleDrawingRadiusHandle` abaixo) em vez desta função ganhar uma
 * segunda versão. Todo call site existente (`PixiCanvas.tsx`,
 * `lib/hoverHitTest.ts`) já passa um `Light` de verdade, que satisfaz este
 * tipo estruturalmente — nenhum deles precisa mudar.
 */
export interface RadiusHandleTarget {
  x: number
  y: number
  radius: number
  /** Só a Luz: com cone, a alça vai para o meio dele. */
  forma?: Light['forma']
}

/**
 * Ponto onde a alça de raio é desenhada e onde o arrasto de raio deve
 * responder — sempre sobre a borda do círculo, no eixo +x a partir do centro
 * (com cone, no meio dele: a alça do outro lado ficaria no escuro).
 * Função pura: usada tanto pelo desenho abaixo quanto pelo hit-test do
 * PixiCanvas (que não reimporta pixi.js, só matemática).
 */
export function lightRadiusHandlePosition(target: RadiusHandleTarget): Point {
  return noEixoDoCone(target, target.radius)
}

/**
 * A ALÇA QUE VIRA O CONE (22/12/2026, item 11): a de girar da Sala e do Objeto (traço + bolinha oca, tamanho fixo na
 * tela), saindo da ponta do cone, para fora da alça do raio. Sem cone, `null`.
 */
export function coneRotateHandle(luz: RadiusHandleTarget, cameraScale: number): RoomRotateHandle | null {
  if (luz.forma?.cone === undefined) return null
  const escala = Number.isFinite(cameraScale) && cameraScale > 0 ? cameraScale : 1
  const { sin, cos } = rotationTrig(luz.forma.giro ?? 0)
  return {
    pivot: { x: luz.x, y: luz.y },
    base: noEixoDoCone(luz, luz.radius),
    knob: noEixoDoCone(luz, luz.radius + ROOM_ROTATE_HANDLE.offsetPx / escala),
    up: { x: cos, y: sin },
    radius: ROOM_ROTATE_HANDLE.radiusPx / escala,
    hitRadius: ROOM_ROTATE_HANDLE.hitRadiusPx / escala,
  }
}

/**
 * Hit-test da alça de raio — usado no pointerdown da ferramenta Selecionar
 * (com a Luz, ou o Drawing 'circle', já selecionado) pra decidir se o clique
 * começou um arrasto de raio em vez de mover a seleção/fazer pan.
 */
export function findLightRadiusHandleAt(target: RadiusHandleTarget, point: Point, tolerance = LIGHT_RADIUS_HANDLE_TOLERANCE): boolean {
  const handle = lightRadiusHandlePosition(target)
  return Math.hypot(point.x - handle.x, point.y - handle.y) <= tolerance
}

/**
 * Bolinha cheia de vértice (ponta de parede solta, ponta de linha, vértice de
 * região, alça de raio): `HANDLE_VISUAL_RADIUS` px de TELA em qualquer zoom.
 */
function drawVertexHandle(graphics: Graphics, x: number, y: number, cameraScale: number): void {
  graphics.circle(x, y, HANDLE_VISUAL_RADIUS / cameraScale).fill({ color: SELECTION_COLOR })
}

/**
 * Contorno do alcance atual (vazado, sem fill — mesma convenção de ponto
 * médio usada por drawRegionHandles) + a alça preenchida na borda, arrastável
 * pra redimensionar o raio. O círculo do alcance é do mundo (é o raio de
 * verdade); o traço dele e a bolinha é que têm tamanho de tela.
 */
function drawLightRadiusHandle(graphics: Graphics, target: RadiusHandleTarget, cameraScale: number): void {
  drawLightReach(graphics, target, target.radius, 0.6, cameraScale)
  // O fim do raio claro, mais apagado: é o meio da luz, não o alcance dela.
  if (target.forma?.claro !== undefined) drawLightReach(graphics, target, (target.radius * target.forma.claro) / 100, 0.35, cameraScale)
  const handle = lightRadiusHandlePosition(target)
  drawVertexHandle(graphics, handle.x, handle.y, cameraScale)
}

/** O contorno até `radius`: o círculo inteiro ou, com cone, a fatia dele. */
function drawLightReach(graphics: Graphics, target: RadiusHandleTarget, radius: number, alpha: number, cameraScale: number): void {
  const traco = { width: STROKE_WEIGHT.hairline / cameraScale, color: SELECTION_COLOR, alpha }
  const cone = target.forma?.cone
  if (cone === undefined) {
    graphics.circle(target.x, target.y, radius).stroke(traco)
    return
  }
  const meio = target.forma?.giro ?? 0
  const emRadianos = Math.PI / 180
  graphics.moveTo(target.x, target.y).arc(target.x, target.y, radius, (meio - cone / 2) * emRadianos, (meio + cone / 2) * emRadianos).closePath().stroke(traco)
}

type CircleDrawing = Extract<Drawing, { kind: 'circle' }>

/**
 * Item 18 do plano: adapta um Drawing 'circle' (`cx`/`cy`/`radius`) pro
 * formato que a alça de raio espera (`x`/`y`/`radius`) — ponto de entrada de
 * uma linha só pro integrador, tanto pra desenhar (dentro de
 * `drawEditHandles`, abaixo) quanto pro hit-test no pointerdown de
 * `PixiCanvas.tsx`, espelhando exatamente o bloco que já existe pra Luz
 * (`findLightRadiusHandleAt(light, worldPoint)`, `PixiCanvas.tsx:1054`) —
 * ver CONTRATO no relatório do agente.
 */
export function circleDrawingRadiusHandle(drawing: CircleDrawing): RadiusHandleTarget {
  return { x: drawing.cx, y: drawing.cy, radius: drawing.radius }
}

/**
 * Vértice: círculo preenchido. Ponto médio de aresta: círculo vazado (só
 * stroke, sem fill) — mesma distinção visual usada pelo draft de Região
 * (`drawRegionDraft`) e pelos handles de Curva em `drawDrawings.ts`.
 */
function drawRegionHandles(graphics: Graphics, points: readonly Point[], midpoints: readonly Point[], cameraScale: number): void {
  for (const point of points) {
    drawVertexHandle(graphics, point.x, point.y, cameraScale)
  }
  for (const midpoint of midpoints) {
    graphics
      .circle(midpoint.x, midpoint.y, HANDLE_MIDPOINT_RADIUS / cameraScale)
      .stroke({ width: STROKE_WEIGHT.thin / cameraScale, color: SELECTION_COLOR })
  }
}

/**
 * Alças de PONTO-CHAVE do traço do Pincel e do polígono (`lib/pontosChave.ts`):
 * a linguagem da sala livre — cheia no ponto, vazada no meio — com a faixa
 * escura dos chips de canto (`CORNER_HANDLE_KEYLINE_*`) em volta. Sem a faixa
 * elas sumiam: o contorno de seleção do traço é uma faixa amarela da largura
 * do traço + 2 px de cada lado, e a bolinha amarela de 7 px cabia inteira
 * dentro dela (visto na prova de 08/10/2026). A vazada tem fundo escuro: o
 * miolo mostra que ela é oca mesmo em cima da faixa amarela.
 */
function drawKeyPointHandles(graphics: Graphics, vertices: readonly Point[], midpoints: readonly Point[], cameraScale: number): void {
  const keyline = CORNER_HANDLE_KEYLINE_WIDTH / cameraScale
  const vertexRadius = HANDLE_VISUAL_RADIUS / cameraScale
  const midpointRadius = HANDLE_MIDPOINT_RADIUS / cameraScale
  const ring = STROKE_WEIGHT.thin / cameraScale
  for (const point of vertices) {
    graphics.circle(point.x, point.y, vertexRadius + keyline).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
    graphics.circle(point.x, point.y, vertexRadius).fill({ color: SELECTION_COLOR })
  }
  for (const midpoint of midpoints) {
    graphics.circle(midpoint.x, midpoint.y, midpointRadius + ring / 2 + keyline).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
    graphics.circle(midpoint.x, midpoint.y, midpointRadius).stroke({ width: ring, color: SELECTION_COLOR })
  }
}

/**
 * RISCO Nº 7 do plano (docs/PLANO-FASES.md §5): `drawEditHandles` serve
 * Wall/Region/Line, e é o único lugar que decide "esta Região é uma Sala
 * retangular?" antes de desenhar. `region.room?.shape === 'rect'` → alças
 * quadradas de resize (`drawRoomHandles`); QUALQUER outro caso — sem `room`
 * (região comum) OU `room.shape === 'polygon'` (Sala Circular/Polígono
 * Regular) — mantém os handles redondos de sempre (`drawRegionHandles`).
 * Guard estreito de propósito (`=== 'rect'`, não `room !== undefined`): um
 * guard largo aqui quebraria a edição de região comum, não só de Sala — ver
 * `drawEditHandles.test.ts` para os 3 casos cobertos.
 */
function drawRegionOrRoomHandles(graphics: Graphics, map: Pick<MapData, 'walls'>, region: Region, semMeio: number | undefined, cameraScale: number): void {
  if (region.room?.shape === 'rect') {
    // Torta (girada fora de 0/90/180/−90°) também tem chip de canto desde
    // 11/11/2026: o arrasto estica no eixo dela (`resizeRoomCornerInOwnAxis`).
    if (hasRoomCornerHandles(region.points)) drawRoomHandles(graphics, region.points, cameraScale)
  } else {
    // O lado curvo não mostra canto nem meio no miolo dele: quem o muda é a alça de curvar (`lib/alcasDaCurva.ts`).
    const { vertices } = curvasDoContorno(map.walls, region)
    drawRegionHandles(graphics, region.points.filter((_, i) => !vertices.has(i)), meiosDoContorno(map, region, semMeio).map(({ p }) => p), cameraScale)
  }
}

/**
 * Todas as alças de uma Região/Sala selecionada (por si ou pela parede dona).
 * Travada não tem NENHUMA: o pointerdown não deixa pegar canto, vértice, meio
 * de aresta nem a alça de girar (`canInteract` em `PixiCanvas.tsx`), e
 * controle que não faz nada é pior que nenhum. A seleção continua visível
 * pelo contorno, que é de outra camada.
 */
function drawRegionSelectionHandles(graphics: Graphics, map: Pick<MapData, 'walls'>, region: Region, view: EditHandlesView, semMeio?: number): void {
  if (isLocked(region)) return
  drawRegionOrRoomHandles(graphics, map, region, semMeio, view.cameraScale ?? 1)
  drawRoomRotateHandle(graphics, region, view)
}

/** O que o desenho das alças precisa saber da câmera e do gesto em curso — nada disso mora no mapa. */
export interface EditHandlesView {
  /** Zoom: a alça de girar tem tamanho fixo na TELA. Ausente = 1. */
  cameraScale?: number
  /** Resolução do renderer, para o traço fino da alça cair inteiro num pixel físico. Ausente = 1. */
  rendererResolution?: number
  /** A sala está sendo girada agora: a alça aparece acesa, "pega". */
  rotating?: boolean
  /**
   * MAPA DE CONTINENTE: fichas desenhadas como pino. Pino tem tamanho fixo na
   * tela, então não ganha alça de canto — ela emoldurava um disco que não está
   * desenhado e caía em cima do pino e do nome. A seleção do pino é o anel no
   * pé (`pixi/tokensRenderer.ts`).
   */
  pinos?: Pick<ReadonlySet<string>, 'has'>
}

/**
 * A alça de GIRAR SALA: bolinha acima do topo da sala, ligada a ele por um
 * traço fino. Linguagem do minimapa — linha clara e fina sobre fundo escuro: a
 * cabeça é o escuro das alças (`CORNER_HANDLE_KEYLINE_COLOR`) com um aro fino
 * amarelo, o negativo do chip de canto. É a única coisa redonda e oca do
 * canvas, então não se confunde com o vértice (bolinha amarela cheia) nem com
 * o canto (quadrado amarelo). Pega, durante o arrasto, a cabeça acende inteira.
 *
 * Sem animação de entrada, pelo mesmo motivo do chip de canto: o "dá para
 * pegar aqui" precisa estar na tela no mesmo quadro da seleção.
 *
 * Tamanho fixo na TELA em qualquer zoom, como o contorno de seleção. Sala
 * travada não tem alça — o gesto não existe, e controle que não faz nada é
 * pior que nenhum (o mesmo `canInteract` do pointerdown).
 */
function drawRoomRotateHandle(graphics: Graphics, region: Region, view: EditHandlesView): void {
  if (!region.room || isLocked(region)) return
  drawRotateHandle(graphics, roomRotateHandle(region.points, roomRotationOf(region.room), view.cameraScale ?? 1), view)
}

/** A alça de girar (traço + bolinha) — a mesma na Sala, no Objeto (`propRotateHandle`) e na Escada (`stairRotateHandle`). */
export function drawRotateHandle(graphics: Graphics, handle: RoomRotateHandle | null, view: EditHandlesView): void {
  if (!handle) return
  const scale = view.cameraScale ?? 1
  let { base, knob } = handle
  // Traço fino nítido: com a sala reta o traço fica em pé (ou deitado) e,
  // centrado no meio do pixel físico, pinta 1 coluna forte em vez de 2 meio
  // apagadas (`pixi/pixelAlign.ts`). Torta, o traço é diagonal e o
  // antisserrilhado é inevitável.
  const grid = pixelGrid(scale, view.rendererResolution ?? 1, STROKE_WEIGHT.hairline)
  if (handle.up.x === 0) {
    const x = alignToPixel(knob.x, grid)
    base = { x, y: base.y }
    knob = { x, y: knob.y }
  } else if (handle.up.y === 0) {
    const y = alignToPixel(knob.y, grid)
    base = { x: base.x, y }
    knob = { x: knob.x, y }
  }
  graphics.moveTo(base.x, base.y).lineTo(knob.x, knob.y).stroke({ width: strokeWidthInWorld(grid), color: SELECTION_COLOR })
  // O aro tem o peso do contorno de seleção (2 px de tela): a alça é parte da
  // seleção. Com 1,5 px ela sumia ao lado dos chips de canto (medido na tela).
  graphics
    .circle(knob.x, knob.y, handle.radius)
    .fill({ color: view.rotating ? SELECTION_COLOR : CORNER_HANDLE_KEYLINE_COLOR })
    .stroke({ width: selectionOutlineWidth(scale), color: SELECTION_COLOR })
}

/**
 * Handles de edição de vértice/aresta/canto para Parede, Região, Drawing
 * (line / rect / ellipse / polygon), Token e Prop — só aparecem com a
 * ferramenta Selecionar ativa e algo relevante selecionado. Uma Parede
 * vinculada a uma Região (`wall.regionId` definido, caso da ferramenta Sala)
 * delega para os handles da região dona inteira, é assim que "clicar na
 * parede da sala mostra os vértices da sala inteira" se comporta — inclusive
 * quando essa região é uma Sala retangular (`drawRegionOrRoomHandles` decide
 * qual conjunto de alças usar). A Curva mantém seu próprio mecanismo de
 * handle em `drawDrawings.ts` — não mexer.
 *
 * Agente B3 (dossiê F4, bug3): `rect`/`ellipse` (Drawing), Token e
 * Prop ganharam alça de canto quadrada (`drawBoxResizeHandles`, mesma
 * linguagem visual de `drawRoomHandles` — quadrado preenchido = "isto
 * redimensiona"), via bounding box (`lib/objectTransform.ts`). `text` (Drawing)
 * e `curve` não ganham handle NENHUM aqui (a curva desenha as dela).
 *
 * `freehand` (traço do Pincel) e `polygon` (forma Polígono e pintura do balde)
 * têm alças de PONTO-CHAVE, como a sala livre: cheia no ponto, vazada no meio
 * do trecho (`lib/pontosChave.ts`). O polígono tinha a caixa de 4 cantos; o
 * pedido de 08/10/2026 ("editar igual à sala livre") trocou pelos vértices.
 *
 * Frente B, Onda 3 (item 18): `circle` (Drawing) ganhou a alça de raio
 * redonda (`drawLightRadiusHandle`, a mesma da Luz) — era o único Drawing
 * sem handle nenhum, o que parecia bug.
 *
 * Girar sala: toda Sala (qualquer forma) ganha a alça de girar acima dela
 * (`drawRoomRotateHandle`), selecionada por si ou pela parede.
 *
 * Zoom (`view.cameraScale`, ausente = 1): toda alça tem tamanho fixo na TELA,
 * como o contorno de seleção — a camada `handles` já repinta a cada zoom
 * (`shapesRedraw.ts`), e o desenho usa a escala que recebe. Item travado
 * (Região/Sala, Token, Prop) não tem alça: o pointerdown não deixa pegar
 * nenhuma (`canInteract`).
 */
/**
 * Quem tem alça desenhada com a ferramenta aberta. Caça 12/11 (E9): com a
 * ferramenta Objeto, o objeto selecionado mostra as mesmas alças do
 * Selecionar. A chave da camada `handles` (`shapesRedraw.ts`) usa esta mesma
 * regra: se as duas divergem, a camada não repinta e a alça fica invisível.
 * O carimbo (16/11/2026) entra pelo Selecionar, como todo item: a ferramenta
 * Carimbos não seleciona — o clique dela põe outro carimbo.
 */
export function alcasAparecem(activeTool: DrawingTool, kind: NonNullable<Selection>['kind']): boolean {
  // A ferramenta Construção (12/11/2026) põe o mesmo tipo de peça e tem as mesmas alças.
  return activeTool === 'select' || ((activeTool === 'mobilia' || activeTool === 'construcao') && kind === 'prop')
}

export function drawEditHandles(
  graphics: Graphics,
  map: MapData,
  selection: Selection | null,
  activeTool: DrawingTool,
  view: EditHandlesView = {},
): void {
  graphics.clear()
  if (!selection || !alcasAparecem(activeTool, selection.kind)) return
  const scale = view.cameraScale ?? 1

  if (selection.kind === 'region') {
    const region = map.regions.find((r) => r.id === selection.id)
    if (region) drawRegionSelectionHandles(graphics, map, region, view)
    return
  }

  if (selection.kind === 'wall') {
    const wall = map.walls.find((w) => w.id === selection.id)
    if (!wall) return

    if (wall.regionId !== undefined) {
      const region = map.regions.find((r) => r.id === wall.regionId)
      // No meio do lado da parede escolhida fica a alça de curvar, e não a de mais um canto.
      if (region) drawRegionSelectionHandles(graphics, map, region, view, wall.door === null ? wall.regionEdgeIndex : undefined)
    }

    // PORTA (pedido de 12/11/2026): o chip de canto da casa em cada ponta, que
    // alarga ou estreita o vão ao longo da parede (`pixi/doorEndGesture.ts`).
    // Na porta de parede solta ele substitui as bolinhas de ponta, que moviam
    // a ponta para qualquer lado e tiravam a porta da reta da parede.
    if (wall.door !== null) {
      if (isLocked(wall)) return
      const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
      drawCornerHandlesOnScreen(graphics, [{ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }], length, length, scale)
      return
    }
    // Travada (22/12/2026, item 26): sem alça, como a luz e a escada; o pointerdown também não a pega.
    if (isLocked(wall)) return
    // CURVAR A PAREDE (31/12/2026): a alça redonda no meio dela, e até três na curva (`pixi/paredeCurvaGesture.ts`).
    for (const alca of alcasDeCurvar(map, wall, scale)) drawStairCurveHandle(graphics, alca, scale)
    if (wall.regionId !== undefined) return

    for (const ponta of pontasDaParedeInteira(map.walls, wall)) drawVertexHandle(graphics, ponta.x, ponta.y, scale)
    return
  }

  if (selection.kind === 'drawing') {
    const drawing = map.drawings.find((d) => d.id === selection.id)
    // Desenho travado (caça 12/11, E2): sem alça, como o objeto travado.
    if (!drawing || isLocked(drawing)) return

    if (drawing.kind === 'line') {
      drawVertexHandle(graphics, drawing.x1, drawing.y1, scale)
      drawVertexHandle(graphics, drawing.x2, drawing.y2, scale)
      return
    }

    // Item 18 do plano: círculo era o único Drawing sem alça NENHUMA
    // (drawingBoundingBox devolve null pra ele, de propósito — não é uma
    // bounding box que faça sentido redimensionar por canto). Reaproveita a
    // MESMA alça de raio da Luz (drawLightRadiusHandle, generalizada acima
    // de Light pra RadiusHandleTarget) em vez de duplicar a lógica — só
    // adapta cx/cy (nome do campo no Drawing) pra x/y (nome que a alça
    // espera), via circleDrawingRadiusHandle.
    if (drawing.kind === 'circle') {
      drawLightRadiusHandle(graphics, circleDrawingRadiusHandle(drawing), scale)
      return
    }

    // Traço do Pincel e polígono (forma Polígono e pintura do balde): alças
    // nos pontos-chave, como a sala livre (`lib/pontosChave.ts`). No polígono
    // elas substituem a caixa de 4 cantos — pedido de 08/10/2026.
    if (editavelPorPontos(drawing)) {
      const alcas = alcasDoDesenho(drawing, scale)
      drawKeyPointHandles(graphics, alcas.vertices, alcas.meios, scale)
      return
    }

    // rect/ellipse: alça de canto por bounding box. `drawingBoundingBox`
    // devolve null pros kinds restantes (text — circle, freehand e polygon já
    // retornaram acima) — nenhum desenho nesse caso, mesmo padrão de "seleção
    // órfã não desenha nada" abaixo.
    const box = drawingBoundingBox(drawing)
    if (box) drawBoxResizeHandles(graphics, box, scale)
    return
  }

  // Token/Prop travados: o pointerdown não deixa pegar o canto (`canInteract`).
  if (selection.kind === 'token') {
    const token = map.tokens.find((t) => t.id === selection.id)
    if (token && !isLocked(token) && view.pinos?.has(token.id) !== true) {
      const { cantos, largura, altura } = alcasDaFicha(token, map.grid)
      drawCornerHandlesOnScreen(graphics, cantos, largura, altura, scale)
    }
    return
  }

  if (selection.kind === 'prop') {
    const prop = map.props.find((p) => p.id === selection.id)
    if (!prop || isLocked(prop)) return
    // Os chips nos cantos do DESENHO: girado, a caixa sem giro gira com ele (`propCorners`).
    const box = propBoundingBox(prop)
    drawCornerHandlesOnScreen(graphics, propCorners(prop), box.maxX - box.minX, box.maxY - box.minY, scale)
    // CERCA: além dos cantos (que esticam o trecho), a bolinha vazada de curvar no meio do fio (`lib/cercaCurva.ts`).
    const alca = alcaDaCurvaDaCerca(prop)
    if (alca !== null) drawStairCurveHandle(graphics, alca, scale)
    // A alça de girar da sala, em volta do centro do objeto (pedido de 11/11/2026).
    drawRotateHandle(graphics, propRotateHandle(prop, scale), view)
    return
  }

  // CARIMBO (pedido de 16/11/2026): as alças do objeto — os chips nos cantos do
  // contorno amarelo (a caixa do corpo, `caixaDoCarimbo`), que mudam o tamanho, e
  // a bolinha de girar. Travado, ou na camada travada, fica só com o contorno.
  if (selection.kind === 'carimbo') {
    const carimbo = carimboPorId(map.carimbos, selection.id)
    if (carimbo === undefined || !carimboComAlcas(map, carimbo)) return
    drawBoxResizeHandles(graphics, caixaDoCarimbo(carimbo), scale)
    drawRotateHandle(graphics, alcaDeGirarDoCarimbo(carimbo, scale), view)
    return
  }

  if (selection.kind === 'light') {
    const light = map.lights.find((l) => l.id === selection.id)
    if (light && !isLocked(light)) {
      // O traço da alça de girar nasce na ponta do cone: a bolinha do raio fica por cima dele.
      drawRotateHandle(graphics, coneRotateHandle(light, scale), view)
      drawLightRadiusHandle(graphics, light, scale)
    }
    return
  }

  // Escada travada: o pointerdown não pega alça nenhuma (`pixi/stairHandleGesture.ts`).
  if (selection.kind === 'stair') {
    const stair = map.stairs.find((s) => s.id === selection.id)
    if (stair && !isLocked(stair)) {
      // A alça de girar da sala e do objeto, acima da caixa da escada (pedido de 12/11/2026).
      // Antes das alças dela: o traço nasce na lateral, e o chip da lateral fica por cima.
      drawRotateHandle(graphics, stairRotateHandle(stair, scale), view)
      drawStairHandles(graphics, stair, scale)
    }
  }
}

/**
 * Alças da escada selecionada (`lib/stairHandles.ts`). Pontas e laterais
 * mudam o TAMANHO, então falam a língua do canto de Sala e de Token: o chip
 * quadrado amarelo com a faixa escura (`drawCornerHandle`), do tamanho que a
 * escada tem na tela. A do meio CURVA, e fala a língua do meio de trecho do
 * Pincel e da sala livre: a bolinha vazada de fundo escuro — puxar dela dobra
 * a forma em vez de redimensionar.
 */
function drawStairHandles(graphics: Graphics, stair: Stair, cameraScale: number): void {
  const handles = stairHandles(stair)
  if (handles.length === 0) return
  const { radius, keyline } = cornerHandleExtent(stair.stepWidth, stairLength(stair), cameraScale)
  for (const handle of handles) {
    if (handle.kind === 'curve') drawStairCurveHandle(graphics, handle.point, cameraScale)
    else drawCornerHandle(graphics, handle.point.x, handle.point.y, radius, keyline)
  }
}

/**
 * A alça de CURVAR: a vazada do meio de trecho, no tamanho da bolinha de
 * vértice e não no do meio de trecho (`HANDLE_MIDPOINT_RADIUS`). Lá ela é um
 * extra (criar ponto); aqui é um dos três gestos da escada, e com o raio menor
 * ela se perdia entre os degraus (visto no print de 10/10/2026). O fundo
 * escuro corta o degrau que passa por baixo. A cerca curva usa a mesma alça,
 * no meio do fio — o mesmo gesto, a mesma cara.
 */
function drawStairCurveHandle(graphics: Graphics, point: Point, cameraScale: number): void {
  const ring = STROKE_WEIGHT.thin / cameraScale
  const radius = HANDLE_VISUAL_RADIUS / cameraScale
  const keyline = CORNER_HANDLE_KEYLINE_WIDTH / cameraScale
  graphics.circle(point.x, point.y, radius + ring / 2 + keyline).fill({ color: CORNER_HANDLE_KEYLINE_COLOR })
  graphics.circle(point.x, point.y, radius).stroke({ width: ring, color: SELECTION_COLOR })
}
