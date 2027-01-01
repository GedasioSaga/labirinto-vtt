/**
 * Ferramenta "Selecionar área" (pedido N3 do usuário: "eu seleciono uma área
 * e eu posso mover os objetos para um outro local"). Duas responsabilidades
 * puras, sem PixiJS nem store:
 *
 *  1. `selectEntitiesInArea` — dado um retângulo em coordenadas de mundo,
 *     decide quais entidades do MapData caem dentro (contenção ou
 *     interseção, ver `areaSelectionMode`).
 *  2. `moveAreaSelection` — dado o resultado de (1) e um delta (dx, dy),
 *     devolve um MapData novo com todas essas entidades deslocadas.
 *
 * Reusa (nunca reimplementa) o que já existe: `lib/layers.ts` para o filtro
 * de camada oculta, `lib/itemTransform.ts` para o filtro de item travado, e
 * `lib/selectionHitTest.ts` (`isPointInPolygon`/`estimateTextWidth`) para os
 * dois pedaços de geometria que já tinham uma fonte única de verdade.
 * `lib/selectionHitTest.ts` NÃO é editado por este arquivo — é do agente B3
 * nesta fase.
 */
import { areaDoPino, type PinosNoToque } from './marcadorDeContinente'
import type { MapData, Wall, Region, Light, Token, Prop, Stair, Drawing } from '../types/map'
import type { Point } from './selectionHitTest'
import { isPointInPolygon, estimateTextWidth } from './selectionHitTest'
import { canInteract } from './itemTransform'
import { contextoDeCamadas } from './camadas/consulta'
import type { ItemPorTipo, TipoDeObjeto } from './camadas/padrao'
import { isDegenerateRegion } from '../pixi/shapes'
import { moveWall, moveRegion, moveStair, moveFloorPiece, pecasDaPlantaDaCasa, setTokenPosition } from './mapFactory'
import { presasNaSalaTravada } from './fabricaDoMapa/salas'
import { pieceBounds } from './floorSdf'
import { ancestorsDoPiso, subtreeDoPiso } from './roomNesting'
import { carryAttachedLights } from './lightAttachment'
import { circuloDaEscada } from './escadaDeBueiro'
import { stairCenterline } from './stairCurve'
import { paredesInteiras, pedacosDaEscolha, pedacosDaParede } from '../regras/paredeCurva/noMapa'
import { cantosDoCorpo, temCorpo } from '../regras/veiculo/corpo'
import { contornoDaCercaCurva } from './cercaCurva'
import { carryAttachedPins, carryPinsByTokenSteps } from './pinAttach'
import { carrierIdOf, followStep } from './carry'
import { mapaDoPiso, pisoDe } from './pisos'
import { leaveVehiclesLeftBehind, withRiders } from './vehicle'
import { caixaDoCarimbo, carimboPorId, moverCarimbos } from './carimbos'
import { abismosDoPiso, caixaDoAbismo, CAMADA_DO_ABISMO, moverAbismos } from './abismo'
import { caixasDosTrilhos, CAMADA_DOS_TRILHOS, comTrilhosMovidos, idsDosTrilhosNaArea } from './trilhosNaSelecao'
import { caixasNoChao, comNoChaoMovido, idsNoChaoNaArea } from './noChaoDaSelecao'
import { isStairPin } from './stairTravel'
import {
  CAMADA_DA_AGUA,
  aguaPresaNoLugar,
  CAMADA_DO_BARRANCO,
  caixaDaAguaNaSelecao,
  caixaDosPontos,
  camadaMexivel,
  moverAguas,
  moverPinos,
  moverRiscos,
  moverZonas,
  riscosDoPiso,
} from './terrenoNaSelecao'

// ─────────────────────────────────────────────────────────────
// Geometria genérica: todo tipo de entidade do mapa se reduz a um destes 5
// formatos. Escrever o teste de contenção/interseção UMA vez por formato (em
// vez de uma vez por tipo de entidade) é o que mantém esta seção pequena e
// testável — 7 tipos de entidade, só 5 formas geométricas.
// ─────────────────────────────────────────────────────────────

export interface AreaBounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

type AreaGeometryEntity =
  | { kind: 'point'; x: number; y: number }
  | { kind: 'circle'; cx: number; cy: number; radius: number }
  | { kind: 'rect'; minX: number; minY: number; maxX: number; maxY: number }
  | { kind: 'segments'; segments: Array<{ a: Point; b: Point }> }
  | { kind: 'polygon'; points: Point[] } // fechado (última aresta volta ao primeiro ponto)
  | { kind: 'polyline'; points: Point[] } // aberto

function pointInRect(point: Point, rect: AreaBounds): boolean {
  return point.x >= rect.minX && point.x <= rect.maxX && point.y >= rect.minY && point.y <= rect.maxY
}

function rectContainsRect(outer: AreaBounds, inner: AreaBounds): boolean {
  return inner.minX >= outer.minX && inner.maxX <= outer.maxX && inner.minY >= outer.minY && inner.maxY <= outer.maxY
}

function rectsOverlap(a: AreaBounds, b: AreaBounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
}

function rectCorners(rect: AreaBounds): Point[] {
  return [
    { x: rect.minX, y: rect.minY },
    { x: rect.maxX, y: rect.minY },
    { x: rect.maxX, y: rect.maxY },
    { x: rect.minX, y: rect.maxY },
  ]
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function circleIntersectsRect(cx: number, cy: number, radius: number, rect: AreaBounds): boolean {
  const closestX = clamp(cx, rect.minX, rect.maxX)
  const closestY = clamp(cy, rect.minY, rect.maxY)
  return Math.hypot(cx - closestX, cy - closestY) <= radius
}

/** Orientação do triplo (a,b,c) pelo sinal do produto vetorial — base do
 *  teste clássico de interseção segmento-segmento usado por `segmentsIntersect`. */
function orientation(a: Point, b: Point, c: Point): -1 | 0 | 1 {
  const value = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y)
  if (value === 0) return 0
  return value > 0 ? 1 : -1
}

/** Só chamada quando `a`, `b`, `c` já são colineares (orientation 0) — checa
 *  se `b` cai dentro da caixa delimitada por `a`/`c`. */
function onSegment(a: Point, b: Point, c: Point): boolean {
  return (
    Math.min(a.x, c.x) <= b.x && b.x <= Math.max(a.x, c.x) && Math.min(a.y, c.y) <= b.y && b.y <= Math.max(a.y, c.y)
  )
}

/** Interseção segmento-segmento por orientação, incluindo o caso colinear
 *  (necessário porque as arestas do retângulo de seleção são sempre
 *  horizontais/verticais — colinear com paredes/linhas na mesma direção não
 *  é raro). */
function segmentsIntersect(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const o1 = orientation(p1, p2, p3)
  const o2 = orientation(p1, p2, p4)
  const o3 = orientation(p3, p4, p1)
  const o4 = orientation(p3, p4, p2)

  if (o1 !== o2 && o3 !== o4) return true

  if (o1 === 0 && onSegment(p1, p3, p2)) return true
  if (o2 === 0 && onSegment(p1, p4, p2)) return true
  if (o3 === 0 && onSegment(p3, p1, p4)) return true
  if (o4 === 0 && onSegment(p3, p2, p4)) return true

  return false
}

function segmentIntersectsRect(a: Point, b: Point, rect: AreaBounds): boolean {
  if (pointInRect(a, rect) || pointInRect(b, rect)) return true
  const corners = rectCorners(rect)
  for (let i = 0; i < 4; i += 1) {
    if (segmentsIntersect(a, b, corners[i], corners[(i + 1) % 4])) return true
  }
  return false
}

/** `closed=true` fecha o último ponto de volta ao primeiro (Região, Drawing
 *  'polygon'); `closed=false` trata como traço aberto (freehand, curve). */
function polylineIntersectsRect(points: Point[], rect: AreaBounds, closed: boolean): boolean {
  if (points.some((p) => pointInRect(p, rect))) return true
  // Um retângulo de seleção pode cair inteiro DENTRO de um polígono grande
  // (ex.: marquee pequeno no meio de uma Sala enorme) sem que nenhum vértice
  // do polígono nem nenhuma aresta cruze o retângulo — só um canto do
  // retângulo "dentro" do polígono acusa esse caso. Não se aplica a formato
  // aberto (freehand/curve não têm "dentro").
  if (closed && rectCorners(rect).some((corner) => isPointInPolygon(corner, points))) return true
  const n = points.length
  const segmentCount = closed ? n : n - 1
  for (let i = 0; i < segmentCount; i += 1) {
    if (segmentIntersectsRect(points[i], points[(i + 1) % n], rect)) return true
  }
  return false
}

function entityBounds(entity: AreaGeometryEntity): AreaBounds {
  switch (entity.kind) {
    case 'point':
      return { minX: entity.x, maxX: entity.x, minY: entity.y, maxY: entity.y }
    case 'circle':
      return {
        minX: entity.cx - entity.radius,
        maxX: entity.cx + entity.radius,
        minY: entity.cy - entity.radius,
        maxY: entity.cy + entity.radius,
      }
    case 'rect':
      return { minX: entity.minX, maxX: entity.maxX, minY: entity.minY, maxY: entity.maxY }
    case 'segments': {
      const xs = entity.segments.flatMap((s) => [s.a.x, s.b.x])
      const ys = entity.segments.flatMap((s) => [s.a.y, s.b.y])
      return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
    }
    case 'polygon':
    case 'polyline': {
      const xs = entity.points.map((p) => p.x)
      const ys = entity.points.map((p) => p.y)
      return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
    }
  }
}

/**
 * Teste único de contenção/interseção, genérico sobre a forma geométrica —
 * `mode='contain'` exige que a entidade caiba INTEIRA dentro do retângulo;
 * `mode='intersect'` basta tocar. Círculo usa bounding-box pra contenção
 * (exato: um círculo sempre cabe dentro do próprio bounding box, então "bbox
 * cabe no retângulo" ⟺ "círculo cabe no retângulo") e teste de distância
 * ponto-mais-perto pra interseção (também exato).
 */
function matchesArea(entity: AreaGeometryEntity, rect: AreaBounds, mode: AreaSelectionMode): boolean {
  switch (entity.kind) {
    case 'point':
      return pointInRect(entity, rect)
    case 'circle':
      if (mode === 'contain') return rectContainsRect(rect, entityBounds(entity))
      return circleIntersectsRect(entity.cx, entity.cy, entity.radius, rect)
    case 'rect':
      return mode === 'contain' ? rectContainsRect(rect, entity) : rectsOverlap(rect, entity)
    case 'segments':
      if (mode === 'contain') return entity.segments.every((s) => pointInRect(s.a, rect) && pointInRect(s.b, rect))
      return entity.segments.some((s) => segmentIntersectsRect(s.a, s.b, rect))
    case 'polygon':
      if (mode === 'contain') return entity.points.every((p) => pointInRect(p, rect))
      return polylineIntersectsRect(entity.points, rect, true)
    case 'polyline':
      if (mode === 'contain') return entity.points.every((p) => pointInRect(p, rect))
      return polylineIntersectsRect(entity.points, rect, false)
  }
}

// ─────────────────────────────────────────────────────────────
// Um construtor de AreaGeometryEntity por tipo de entidade do mapa.
// ─────────────────────────────────────────────────────────────

/** A parede curva é uma linha só, com todos os pedaços: o laço de "conter" pede ela inteira, o de tocar aceita um. */
function wallEntity(pedacos: readonly Wall[]): AreaGeometryEntity {
  return { kind: 'segments', segments: pedacos.map((wall) => ({ a: { x: wall.x1, y: wall.y1 }, b: { x: wall.x2, y: wall.y2 } })) }
}

function stairEntity(stair: Stair): AreaGeometryEntity {
  // Espiral e bueiro: a área cerca ou toca o círculo desenhado, não o lance arrastado.
  const circle = circuloDaEscada(stair)
  if (circle !== null) return { kind: 'circle', cx: circle.center.x, cy: circle.center.y, radius: circle.radius }
  return {
    kind: 'segments',
    // Escada curva: as cordas do arco desenhado (`lib/stairCurve.ts`).
    segments: stairCenterline(stair).map((seg) => ({ a: { x: seg.x1, y: seg.y1 }, b: { x: seg.x2, y: seg.y2 } })),
  }
}

function lightEntity(light: Light): AreaGeometryEntity {
  return { kind: 'point', x: light.x, y: light.y }
}

function regionEntity(region: Region): AreaGeometryEntity {
  return { kind: 'polygon', points: region.points }
}

/** Raio de seleção do Token = mesma fórmula de `findTokenAt`
 *  (`pixi/tokenInteraction.ts:82-86`: metade da célula de grade × `token.size`).
 *  A fórmula é duplicada aqui (não importada) de propósito: `findTokenAt`
 *  embute a varredura da lista inteira + prioridade de topo-pra-baixo junto
 *  com a conta do raio; só a conta interessa pra geometria de área, e
 *  importar a função inteira pra extrair 1 linha seria mais confuso que
 *  repetir a linha com a referência de onde ela vem. */
function tokenEntity(token: Token, gridSize: number, pinos?: PinosNoToque): AreaGeometryEntity {
  // MAPA DE CONTINENTE: a ficha desenhada como pino ocupa o pino inteiro (cabeça e nome), não o disco.
  if (pinos !== undefined && pinos.ids.has(token.id)) return { kind: 'rect', ...areaDoPino(token, pinos.cameraScale) }
  // V3 dos veículos: o que tem corpo é o retângulo girado dele.
  if (temCorpo(token)) return { kind: 'polygon', points: cantosDoCorpo(token, gridSize) }
  return { kind: 'circle', cx: token.x, cy: token.y, radius: (gridSize / 2) * token.size }
}

/** `prop.x`/`prop.y` é o CENTRO do objeto, não o canto — mesma convenção de
 *  `pixi/propInteraction.ts:6-9` (`findPropAt`), reusada aqui em vez de
 *  redefinida. A CERCA CURVA responde pela faixa dobrada no arco
 *  (`lib/cercaCurva.ts`): a contenção pede o arco inteiro, não a caixa reta. */
function propEntity(prop: Prop): AreaGeometryEntity {
  const curva = contornoDaCercaCurva(prop)
  if (curva !== null) return { kind: 'polygon', points: curva }
  const halfW = prop.width / 2
  const halfH = prop.height / 2
  return { kind: 'rect', minX: prop.x - halfW, maxX: prop.x + halfW, minY: prop.y - halfH, maxY: prop.y + halfH }
}

function drawingEntity(drawing: Drawing): AreaGeometryEntity {
  switch (drawing.kind) {
    case 'freehand':
      return { kind: 'polyline', points: drawing.points }
    case 'line':
      return {
        kind: 'segments',
        segments: [{ a: { x: drawing.x1, y: drawing.y1 }, b: { x: drawing.x2, y: drawing.y2 } }],
      }
    case 'circle':
      return { kind: 'circle', cx: drawing.cx, cy: drawing.cy, radius: drawing.radius }
    case 'curve':
      // Mesma aproximação de `findDrawingAt` (selectionHitTest.ts:119-120):
      // usa os pontos de CONTROLE brutos, não a curva bezier suavizada que
      // `catmullRomToBezierSegments` gera só na hora de desenhar — geometria
      // de seleção sempre trabalhou sobre o polígono de controle.
      return { kind: 'polyline', points: drawing.points }
    case 'text': {
      // Mesma caixa aproximada de `estimateTextWidth` (selectionHitTest.ts),
      // sem a folga de tolerância de clique (+4px) que a função de hit-test
      // usa — aqui é geometria de área, não alvo de clique.
      const width = estimateTextWidth(drawing.text, drawing.fontSize)
      return { kind: 'rect', minX: drawing.x, maxX: drawing.x + width, minY: drawing.y, maxY: drawing.y + drawing.fontSize }
    }
    case 'rect':
      return { kind: 'rect', minX: drawing.x, maxX: drawing.x + drawing.w, minY: drawing.y, maxY: drawing.y + drawing.h }
    case 'ellipse':
      // Bounding box, não a elipse exata — mesma classe de heurística de
      // `estimateTextWidth`: suficiente pra selecionar por área, só
      // super-inclui um pouco perto dos 4 cantos da caixa.
      return {
        kind: 'rect',
        minX: drawing.cx - drawing.rx,
        maxX: drawing.cx + drawing.rx,
        minY: drawing.cy - drawing.ry,
        maxY: drawing.cy + drawing.ry,
      }
    case 'polygon':
      return { kind: 'polygon', points: drawing.points }
    case 'path':
      // Traço ABERTO, como freehand/curve: a trilha nunca fecha sozinha, e
      // tratá-la como polígono selecionaria por engano tudo o que estivesse
      // dentro da área que ela contorna.
      return { kind: 'polyline', points: drawing.points }
  }
}

// Caixa da sala, da parede e do desenho pela MESMA conta do laço: as guias de
// alinhamento (lib/guideBoxes.ts) medem essas peças igual à seleção por área, e
// uma sala redonda tem uma caixa só, seja para selecionar, seja para alinhar.
// Objeto e escada não estão aqui: o laço ainda mede o objeto sem o giro e o
// lance pela linha do meio, e a guia precisa do que se desenha (guideBoxes.ts).
// Polígono sem ponto devolve caixa infinita: quem chama descarta a degenerada.

export function boundsOfRegion(region: Region): AreaBounds {
  return entityBounds(regionEntity(region))
}

export function boundsOfWall(...pedacos: readonly Wall[]): AreaBounds {
  return entityBounds(wallEntity(pedacos))
}

export function boundsOfDrawing(drawing: Drawing): AreaBounds {
  return entityBounds(drawingEntity(drawing))
}

// ─────────────────────────────────────────────────────────────
// API pública — 1. seleção por área
// ─────────────────────────────────────────────────────────────

export interface AreaRect {
  x1: number
  y1: number
  x2: number
  y2: number
}

export type AreaSelectionMode = 'contain' | 'intersect'

/**
 * Convenção padrão de editor 2D/CAD: arrasto da ESQUERDA pra DIREITA
 * (`x2 >= x1`) seleciona por CONTENÇÃO TOTAL — só entra o que cabe inteiro
 * dentro do retângulo. Arrasto da DIREITA pra ESQUERDA (`x2 < x1`) seleciona
 * por INTERSECÇÃO — entra tudo que toca o retângulo, mesmo que sobre pra
 * fora. A decisão olha só o eixo X (mesma convenção usada por AutoCAD e a
 * maioria dos editores vetoriais); o eixo Y do arrasto não muda o modo.
 */
export function areaSelectionMode(rect: AreaRect): AreaSelectionMode {
  return rect.x2 >= rect.x1 ? 'contain' : 'intersect'
}

function normalizeRect(rect: AreaRect): AreaBounds {
  return {
    minX: Math.min(rect.x1, rect.x2),
    maxX: Math.max(rect.x1, rect.x2),
    minY: Math.min(rect.y1, rect.y2),
    maxY: Math.max(rect.y1, rect.y2),
  }
}

/** Abaixo disso (em px de mundo, nos dois eixos) o arrasto é tratado como um
 *  clique acidental, não uma intenção de marquee — evita que um pointerdown/
 *  pointerup quase parado sem mover o mouse dispare uma seleção vazia ou,
 *  pior, selecione tudo que passa a colar na borda por erro de arredondamento
 *  de ponto flutuante. Mesma ordem de grandeza de `MIN_ROOM_DIMENSION`
 *  (`lib/roomOps.ts`), só que aplicada aos dois eixos, não a um só. */
const AREA_SELECTION_MIN_DRAG = 4

export interface AreaSelection {
  walls: string[]
  regions: string[]
  lights: string[]
  tokens: string[]
  props: string[]
  stairs: string[]
  drawings: string[]
  /**
   * CARIMBOS (Fase 2, 15/11/2026): os objetos da ferramenta Carimbos
   * (`MapData.carimbos`). Opcional de propósito: ausente = nenhum, e quem
   * monta a seleção dos outros tipos à mão não precisa saber do carimbo.
   */
  carimbos?: string[]
  /**
   * FASE 4 (15/11/2026, `lib/terrenoNaSelecao.ts`): pinos, zonas ocultas,
   * águas (e lava) e riscos do Barranco. Opcionais pelo mesmo motivo do
   * carimbo: ausente = nenhum.
   */
  pins?: string[]
  zonas?: string[]
  aguas?: string[]
  riscosDoBarranco?: string[]
  /** ABISMO (16/11/2026, `lib/abismo.ts`): mora em Terreno, como o risco do Barranco. Ausente = nenhum. */
  abismos?: string[]
  trilhos?: string[]
  pocas?: string[]
  plataformas?: string[]
  /** Só a gente da rua (`lib/noChaoDaSelecao.ts`). */
  gente?: string[]
  /**
   * PEÇA DE CHÃO (18/11/2026): entra na seleção pelo Shift+clique e pelo grupo
   * (o laço não a pega), e sem este campo o arrasto do conjunto levava a mesa
   * e deixava o chão. Ausente = nenhuma.
   */
  pecasDeChao?: string[]
}

export const EMPTY_AREA_SELECTION: AreaSelection = {
  walls: [],
  regions: [],
  lights: [],
  tokens: [],
  props: [],
  stairs: [],
  drawings: [],
}

export function isAreaSelectionEmpty(selection: AreaSelection): boolean {
  return (
    selection.walls.length === 0 &&
    selection.regions.length === 0 &&
    selection.lights.length === 0 &&
    selection.tokens.length === 0 &&
    selection.props.length === 0 &&
    selection.stairs.length === 0 &&
    selection.drawings.length === 0 &&
    (selection.carimbos ?? []).length === 0 &&
    (selection.pins ?? []).length === 0 &&
    (selection.zonas ?? []).length === 0 &&
    (selection.aguas ?? []).length === 0 &&
    (selection.riscosDoBarranco ?? []).length === 0 &&
    (selection.abismos ?? []).length === 0 &&
    (selection.trilhos ?? []).length === 0 &&
    (selection.pocas ?? []).length === 0 &&
    (selection.plataformas ?? []).length === 0 &&
    (selection.gente ?? []).length === 0 &&
    (selection.pecasDeChao ?? []).length === 0
  )
}

/**
 * Decide quais entidades do `map` caem dentro de `rect` (contenção ou
 * interseção — `areaSelectionMode`), agrupadas por tipo. Duas camadas de
 * filtro ANTES do teste geométrico, nesta ordem, pedidas explicitamente pela
 * tarefa:
 *
 *  1. Camada oculta (`map.hiddenLayers`) — via `visibleWalls`/`visibleRegions`/
 *     etc. de `lib/layers.ts`, a MESMA fonte de verdade que o render e o
 *     hit-test de clique (`findSelectableAt`) já usam. Item numa camada
 *     escondida nunca entra, mesmo que geometricamente esteja dentro do
 *     retângulo.
 *  2. Item travado (`locked === true`) — via `canInteract` de
 *     `lib/itemTransform.ts`. `Drawing` não tem campo `locked` no schema
 *     (types/map.ts), por isso não passa por este filtro.
 *
 * Região degenerada (`points.length < 3`, `pixi/shapes.ts` →
 * `isDegenerateRegion`) nunca entra — mesma guarda que `drawRegions.ts` usa
 * pra não desenhar uma região sem geometria válida.
 */
export function selectEntitiesInArea(map: MapData, rect: AreaRect, pinos?: PinosNoToque, piso = 0): AreaSelection {
  if (Math.abs(rect.x2 - rect.x1) < AREA_SELECTION_MIN_DRAG && Math.abs(rect.y2 - rect.y1) < AREA_SELECTION_MIN_DRAG) {
    return EMPTY_AREA_SELECTION
  }

  const normalized = normalizeRect(rect)
  const mode = areaSelectionMode(rect)
  const inArea = (entity: AreaGeometryEntity) => matchesArea(entity, normalized, mode)
  // Pelo CONTORNO da sala, como traço fechado: o laço de toque inteiro dentro dela não a toca, e ainda pega os móveis.
  const presas = presasNaSalaTravada(map, ({ points }) => points.length >= 3 && inArea({ kind: 'polyline', points: [...points, points[0]] }))

  // Parede presa a um desenho (`Wall.desenhoId`) não entra sozinha: ela anda,
  // muda e some com o desenho, que entra pela própria forma logo abaixo.
  const walls = paredesInteiras(alcancaveis(map, 'parede', map.walls).filter((wall) => wall.desenhoId === undefined && !presas.paredes.has(wall.id)))
    .filter(({ pedacos }) => inArea(wallEntity(pedacos)))
    .map(({ id }) => id)

  const regions = alcancaveis(map, 'regiao', map.regions)
    .filter((region) => !isDegenerateRegion(region.points))
    .filter((region) => inArea(regionEntity(region)))
    .map((region) => region.id)

  const lights = alcancaveis(map, 'luz', map.lights)
    .filter((light) => inArea(lightEntity(light)))
    .map((light) => light.id)

  const tokens = alcancaveis(map, 'ficha', map.tokens)
    .filter((token) => inArea(tokenEntity(token, map.grid, pinos)))
    .map((token) => token.id)

  const props = alcancaveis(map, 'objeto', map.props)
    .filter((prop) => !presas.moveis.has(prop.id) && inArea(propEntity(prop)))
    .map((prop) => prop.id)

  const stairs = alcancaveis(map, 'escada', map.stairs)
    .filter((stair) => inArea(stairEntity(stair)))
    .map((stair) => stair.id)

  const drawings = alcancaveis(map, 'desenho', map.drawings)
    .filter((drawing) => inArea(drawingEntity(drawing)))
    .map((drawing) => drawing.id)

  // Carimbo pela caixa do corpo (`caixaDoCarimbo`), a mesma do clique.
  const carimbos = alcancaveis(map, 'carimbo', map.carimbos ?? [])
    .filter((carimbo) => inArea({ kind: 'rect', ...caixaDoCarimbo(carimbo) }))
    .map((carimbo) => carimbo.id)

  // FASE 4: o pino pelo ponto em que ele finca (o da escada anda com a escada,
  // fica de fora); a zona e o lago pelo contorno; o rio e o risco pelo traço.
  // `piso`: o mapa do piso não recorta o barranco, então os riscos são filtrados aqui.
  const pins = alcancaveis(map, 'pino', map.pins)
    .filter((pin) => !isStairPin(pin) && inArea({ kind: 'point', x: pin.x, y: pin.y }))
    .map((pin) => pin.id)
  const zonas = map.concealZones.filter((zona) => zona.points.length >= 3 && inArea({ kind: 'polygon', points: zona.points })).map((zona) => zona.id)
  const aguas = camadaMexivel(map, CAMADA_DA_AGUA)
    ? (map.aguas ?? []).filter((agua) => agua.pontos.length > 0 && !aguaPresaNoLugar(map, agua.id) && inArea({ kind: agua.tipo === 'rio' ? 'polyline' : 'polygon', points: agua.pontos })).map((agua) => agua.id)
    : []
  const riscosDoBarranco = camadaMexivel(map, CAMADA_DO_BARRANCO)
    ? riscosDoPiso(map.barranco, piso).filter((risco) => risco.pontos.length > 0 && inArea({ kind: 'polyline', points: risco.pontos })).map((risco) => risco.id)
    : []
  // ABISMO: pela boca, como o lago; só os do piso (o mapa do piso não o recorta).
  const abismos = camadaMexivel(map, CAMADA_DO_ABISMO)
    ? abismosDoPiso(map.abismos, piso).filter((abismo) => abismo.pontos.length >= 3 && inArea({ kind: 'polygon', points: abismo.pontos })).map((abismo) => abismo.id)
    : []
  const trilhos = camadaMexivel(map, CAMADA_DOS_TRILHOS) ? idsDosTrilhosNaArea(map, inArea) : []

  return {
    walls,
    regions,
    lights,
    tokens,
    props,
    stairs,
    drawings,
    ...(carimbos.length > 0 ? { carimbos } : {}),
    ...(pins.length > 0 ? { pins } : {}),
    ...(zonas.length > 0 ? { zonas } : {}),
    ...(aguas.length > 0 ? { aguas } : {}),
    ...(riscosDoBarranco.length > 0 ? { riscosDoBarranco } : {}),
    ...(abismos.length > 0 ? { abismos } : {}),
    ...(trilhos.length > 0 ? { trilhos } : {}),
    ...idsNoChaoNaArea(map, piso, inArea),
  }
}

/**
 * O que o laço e o Ctrl+A alcançam, pelo ponto único de camadas: o mestre vê
 * a camada do item E pode mexer nele (item destravado numa camada
 * destravada). Sem camada oculta nem travada, a MESMA lista (nada a filtrar).
 */
function alcancaveis<K extends TipoDeObjeto>(map: MapData, tipo: K, itens: ItemPorTipo[K][]): ItemPorTipo[K][] {
  const camadas = contextoDeCamadas(map)
  return itens.filter((item) => camadas.mestreVe(camadas.camadaDe(tipo, item)) && camadas.podeMexer(tipo, item))
}

/**
 * Bounding box de todas as entidades HOJE presentes em `selection`, usada
 * pra desenhar o contorno do grupo já selecionado (`pixi/drawSelectionMarquee.ts`
 * → `drawAreaSelectionOutline`). `null` se a seleção estiver vazia ou se
 * nenhum dos ids ainda existir no mapa (ex.: tudo apagado entre o fim do
 * arrasto e o próximo redraw) — o chamador simplesmente não desenha nada
 * nesse caso.
 */
export function areaSelectionBounds(map: MapData, selection: AreaSelection): AreaBounds | null {
  const bounds: AreaBounds[] = []

  for (const id of selection.walls) {
    const pedacos = pedacosDaEscolha(map.walls, id)
    if (pedacos.length > 0) bounds.push(boundsOfWall(...pedacos))
  }
  for (const id of selection.regions) {
    const region = map.regions.find((r) => r.id === id)
    if (region) bounds.push(entityBounds(regionEntity(region)))
  }
  for (const id of selection.lights) {
    const light = map.lights.find((l) => l.id === id)
    if (light) bounds.push(entityBounds(lightEntity(light)))
  }
  for (const id of selection.tokens) {
    const token = map.tokens.find((t) => t.id === id)
    if (token) bounds.push(entityBounds(tokenEntity(token, map.grid)))
  }
  for (const id of selection.props) {
    const prop = map.props.find((p) => p.id === id)
    if (prop) bounds.push(entityBounds(propEntity(prop)))
  }
  for (const id of selection.stairs) {
    const stair = map.stairs.find((s) => s.id === id)
    if (stair) bounds.push(entityBounds(stairEntity(stair)))
  }
  for (const id of selection.drawings) {
    const drawing = map.drawings.find((d) => d.id === id)
    if (drawing) bounds.push(entityBounds(drawingEntity(drawing)))
  }
  // Carimbos aos milhares: um passo pela lista do mapa, nunca um `find` por id.
  // Um só vai pelo índice: "Alinhar e distribuir" pergunta item por item, e 1.500 passos pela lista de 1.500 pesavam.
  if (selection.carimbos !== undefined && selection.carimbos.length === 1) {
    const carimbo = carimboPorId(map.carimbos, selection.carimbos[0])
    if (carimbo !== undefined) bounds.push(caixaDoCarimbo(carimbo))
  } else if (selection.carimbos !== undefined && selection.carimbos.length > 0) {
    const ids = new Set(selection.carimbos)
    for (const carimbo of map.carimbos ?? []) if (ids.has(carimbo.id)) bounds.push(caixaDoCarimbo(carimbo))
  }
  // FASE 4: o mesmo passo único pela lista de cada tipo novo.
  if (selection.pins !== undefined && selection.pins.length > 0) {
    const ids = new Set(selection.pins)
    for (const pin of map.pins) if (ids.has(pin.id)) bounds.push({ minX: pin.x, maxX: pin.x, minY: pin.y, maxY: pin.y })
  }
  if (selection.zonas !== undefined && selection.zonas.length > 0) {
    const ids = new Set(selection.zonas)
    for (const zona of map.concealZones) {
      const caixa = ids.has(zona.id) ? caixaDosPontos(zona.points) : null
      if (caixa !== null) bounds.push(caixa)
    }
  }
  if (selection.aguas !== undefined && selection.aguas.length > 0) {
    const ids = new Set(selection.aguas)
    for (const agua of map.aguas ?? []) if (ids.has(agua.id) && agua.pontos.length > 0) bounds.push(caixaDaAguaNaSelecao(agua, map.grid))
  }
  if (selection.riscosDoBarranco !== undefined && selection.riscosDoBarranco.length > 0) {
    const ids = new Set(selection.riscosDoBarranco)
    for (const risco of map.barranco?.riscos ?? []) {
      const caixa = ids.has(risco.id) ? caixaDosPontos(risco.pontos) : null
      if (caixa !== null) bounds.push(caixa)
    }
  }
  if (selection.abismos !== undefined && selection.abismos.length > 0) {
    const ids = new Set(selection.abismos)
    for (const abismo of map.abismos ?? []) {
      const caixa = ids.has(abismo.id) ? caixaDoAbismo(abismo) : null
      if (caixa !== null) bounds.push(caixa)
    }
  }
  bounds.push(...caixasDosTrilhos(map, selection.trilhos), ...caixasNoChao(map, selection))
  // PEÇA DE CHÃO: a caixa da forma (`pieceBounds`), a mesma do arrasto da peça sozinha.
  if (selection.pecasDeChao !== undefined && selection.pecasDeChao.length > 0) {
    const ids = new Set(selection.pecasDeChao)
    for (const peca of map.floor) if (ids.has(peca.id)) bounds.push(pieceBounds(peca))
  }

  if (bounds.length === 0) return null

  return {
    minX: Math.min(...bounds.map((b) => b.minX)),
    maxX: Math.max(...bounds.map((b) => b.maxX)),
    minY: Math.min(...bounds.map((b) => b.minY)),
    maxY: Math.max(...bounds.map((b) => b.maxY)),
  }
}

// ─────────────────────────────────────────────────────────────
// API pública — 2. mover o conjunto selecionado
// ─────────────────────────────────────────────────────────────

/**
 * Move UM Drawing por delta — cobre os 8 kinds do schema (types/map.ts).
 * DIFERENTE de propósito de `moveDrawing` (`lib/mapFactory.ts:589-612`): essa
 * função só translada freehand/curve/line/circle/text — os 3 kinds mais
 * novos do schema (rect, ellipse, polygon, da Fase 1) caem no
 * `default: return d` de lá, um no-op documentado como "rede de segurança".
 * Como a seleção por área é a PRIMEIRA forma de selecionar esses 3 kinds
 * (o clique direto ainda não tem hit-test pra eles — `selectionHitTest.ts:128`,
 * comentário do próprio time confirma que é proposital/pendente), reusar
 * `moveDrawing` faria o usuário arrastar um retângulo/elipse/polígono
 * selecionado por área e nada se mover, silenciosamente — pior que um erro,
 * porque não avisa. Por isso esta função própria e completa, em vez de
 * importar a de `mapFactory.ts`. Não é um `any`/`as`/`!`/`@ts-ignore` — é
 * só a decisão de não depender de uma função com um caso conhecido faltando.
 */
function moveDrawingItem(drawing: Drawing, dx: number, dy: number): Drawing {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
      return { ...drawing, points: drawing.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
    case 'line':
      return { ...drawing, x1: drawing.x1 + dx, y1: drawing.y1 + dy, x2: drawing.x2 + dx, y2: drawing.y2 + dy }
    case 'circle':
      return { ...drawing, cx: drawing.cx + dx, cy: drawing.cy + dy }
    case 'text':
      return { ...drawing, x: drawing.x + dx, y: drawing.y + dy }
    case 'rect':
      return { ...drawing, x: drawing.x + dx, y: drawing.y + dy }
    case 'ellipse':
      return { ...drawing, cx: drawing.cx + dx, cy: drawing.cy + dy }
    case 'polygon':
    case 'path':
      return { ...drawing, points: drawing.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
  }
}

/**
 * Move todas as entidades de `selection` por (dx, dy) — a função central do
 * pedido N3. Mesmo estilo imutável de `lib/mapFactory.ts`: devolve um
 * `MapData` novo, nunca muta `map`; `dx === 0 && dy === 0` devolve `map` pela
 * mesma referência (mesma convenção defensiva de `moveWall`/`moveRegion`
 * quando o id não existe).
 *
 * ORDEM IMPORTA pra Região/Parede: `moveRegion` (`lib/mapFactory.ts`) já
 * translada toda parede vinculada a ela (`wall.regionId`, via
 * `translateLinkedWalls`, `lib/roomLink.ts`). Se a região E uma de suas
 * paredes estiverem as duas em `selection` (comum — selecionar uma Sala por
 * área pega o preenchimento E as 4 paredes da borda), mover a região
 * primeiro e DEPOIS pular essa parede evita somar o delta duas vezes.
 * `movedRegionIds` registra toda região já deslocada, seja porque estava em
 * `selection.regions`, seja por delegação de uma parede irmã já processada
 * (2+ paredes de uma Sala selecionadas SEM a região em si: a primeira aciona
 * `moveWall` → `moveRegion` da região inteira, a segunda tem que ser pulada
 * pelo mesmo motivo — `moveWall` delega pra `moveRegion` sempre que
 * `wall.regionId !== undefined`, mesmo se a região não estiver na seleção).
 *
 * Segunda camada de defesa: mesmo com `selectEntitiesInArea` já filtrando
 * item travado, este laço confere `canInteract` de novo em cima do estado
 * ATUAL do mapa (`next`, não do `map` original) — cobre o caso de a seleção
 * ter sido calculada antes de alguém travar o item no meio do arrasto.
 */
export function moveAreaSelection(map: MapData, selection: AreaSelection, dx: number, dy: number): MapData {
  if (dx === 0 && dy === 0) return map

  let next = map
  const movedRegionIds = new Set<string>()
  // A casa leva as paredes e os móveis da planta dela (`pecasDaPlantaDaCasa`): os que ela já levou não andam de novo. Os
  // da Sala com o cadeado nem começam: `moveWall` levaria a sala inteira pela parede dela.
  const presas = presasNaSalaTravada(map, (sala) => selection.regions.includes(sala.id))
  const paredesLevadas = new Set(presas.paredes)
  const moveisLevados = new Set(presas.moveis)
  const levarAPlanta = (regionId: string): void => {
    const pecas = pecasDaPlantaDaCasa(next, regionId)
    for (const id of pecas.paredes) paredesLevadas.add(id)
    for (const id of pecas.moveis) moveisLevados.add(id)
  }

  for (const regionId of selection.regions) {
    const region = next.regions.find((r) => r.id === regionId)
    if (!region || !canInteract(region) || movedRegionIds.has(regionId)) continue
    // Sub-sala cuja sala de fora também está na seleção já anda com ela.
    if (ancestorsDoPiso(next.regions, regionId).some((a) => selection.regions.includes(a.id) && canInteract(a))) continue
    levarAPlanta(regionId)
    next = moveRegion(next, regionId, dx, dy)
    // moveRegion leva a subárvore: paredes das sub-salas não podem andar de novo.
    for (const id of subtreeDoPiso(next.regions, regionId)) movedRegionIds.add(id)
  }

  for (const wallId of selection.walls) {
    if (paredesLevadas.has(wallId)) continue
    const wall = next.walls.find((w) => w.id === wallId)
    if (!wall || !canInteract(wall)) continue
    if (wall.regionId !== undefined) {
      if (movedRegionIds.has(wall.regionId)) continue
      movedRegionIds.add(wall.regionId)
      // `moveWall` delega para `moveRegion`, que leva a planta da sala dona da parede.
      levarAPlanta(wall.regionId)
    }
    // A curva leva a porta dela, que não anda de novo.
    if (wall.curva !== undefined) for (const { id } of pedacosDaParede(next.walls, wallId)) paredesLevadas.add(id)
    next = moveWall(next, wallId, dx, dy)
  }

  for (const stairId of selection.stairs) {
    const stair = next.stairs.find((s) => s.id === stairId)
    if (!stair || !canInteract(stair)) continue
    next = moveStair(next, stairId, dx, dy)
  }

  // Nada andou (tudo travado) → o MESMO `map` volta: a seta e o arrasto em
  // item travado não gastam passo no Ctrl+Z (`moveSelectionBy` compara a
  // referência). Por isso cada tipo abaixo só recria a lista se algo dele anda.
  const lightIds = new Set(selection.lights)
  if (next.lights.some((l) => lightIds.has(l.id) && canInteract(l))) {
    next = {
      ...next,
      lights: next.lights.map((l) => (lightIds.has(l.id) && canInteract(l) ? { ...l, x: l.x + dx, y: l.y + dy } : l)),
    }
  }

  const tokenIds = new Set(selection.tokens)
  const movedTokenIds = next.tokens.filter((t) => tokenIds.has(t.id) && canInteract(t)).map((t) => t.id)
  // Um veículo com corpo sozinho (as setas) vira para onde anda; em grupo, ele vai como está e o arranjo não se desfaz.
  const sozinho = Object.values(selection).flat().length === 1 ? next.tokens.find((t) => t.id === movedTokenIds[0] && t.corpo !== undefined) : undefined
  if (sozinho !== undefined) return setTokenPosition(next, sozinho.id, sozinho.x + dx, sozinho.y + dy)
  if (movedTokenIds.length > 0) {
    // VEÍCULO: o veículo da seleção leva quem está a bordo, esteja ou não na
    // seleção — cada um anda UMA vez, o passo inteiro (vai dentro do veículo).
    // Quem só vai a bordo tem o trajeto checado nas paredes de ANTES (`map`),
    // como a ficha levada: barrado, fica e desce do veículo.
    const movedIds = withRiders(map, new Set(movedTokenIds), dx, dy)
    // Tocha presa na ficha vai junto; a luz que também estava na seleção já andou acima.
    const movedLightIds = new Set(next.lights.filter((l) => selection.lights.includes(l.id) && canInteract(l)).map((l) => l.id))
    // LEVAR FICHA JUNTO: a ficha levada que NÃO está na seleção acompanha quem
    // a leva, com o trajeto dela checado nas paredes de ANTES (`map`) — a seta
    // e o arrasto da seleção não passam por `setTokenPosition`. PISOS: só a
    // planta do piso da levada barra (`mapaDoPiso`).
    const follows = (t: Token): boolean => {
      const carrierId = carrierIdOf(t)
      return carrierId !== null && movedIds.has(carrierId) && !movedIds.has(t.id)
    }
    const tokensBefore = next.tokens
    const followerIds = new Set(tokensBefore.filter(follows).map((t) => t.id))
    next = {
      ...next,
      tokens: tokensBefore.map((t) => (movedIds.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : follows(t) ? followStep(mapaDoPiso(map, pisoDe(t)), t, dx, dy) : t)),
      lights: carryAttachedLights(next.lights, movedIds, dx, dy, movedLightIds),
    }
    // Pino PRESO a uma ficha que andou anda junto. O pino não entra na seleção
    // em área, então não há risco de somar o delta duas vezes. A ficha levada
    // não está em `movedIds` (`follows` a exclui), então o pino dela anda uma
    // vez só, pelo passo real dela.
    for (const tokenId of movedIds) next = carryAttachedPins(next, tokenId, dx, dy)
    next = carryPinsByTokenSteps(next, tokensBefore, followerIds)
    // O passageiro que andou sem o seu veículo desce dele.
    if (dx !== 0 || dy !== 0) next = leaveVehiclesLeftBehind({ ...next, tokens: tokensBefore }, next, movedIds)
  }

  const propIds = new Set(selection.props.filter((id) => !moveisLevados.has(id)))
  if (next.props.some((p) => propIds.has(p.id) && canInteract(p))) {
    next = {
      ...next,
      props: next.props.map((p) => (propIds.has(p.id) && canInteract(p) ? { ...p, x: p.x + dx, y: p.y + dy } : p)),
    }
  }

  const drawingIds = new Set(selection.drawings)
  if (next.drawings.some((d) => drawingIds.has(d.id) && canInteract(d))) {
    next = {
      ...next,
      drawings: next.drawings.map((d) => (drawingIds.has(d.id) && canInteract(d) ? moveDrawingItem(d, dx, dy) : d)),
    }
  }

  // CARIMBOS: o travado fica (`moverCarimbos`); nada andou, a mesma lista e o mesmo mapa.
  if (selection.carimbos !== undefined && selection.carimbos.length > 0 && next.carimbos !== undefined) {
    const carimbos = moverCarimbos(next.carimbos, new Set(selection.carimbos), dx, dy)
    if (carimbos !== next.carimbos) next = { ...next, carimbos }
  }

  // FASE 4 — PINOS: o pino preso a uma ficha que andou já andou com ela
  // (`carryAttachedPins`, acima); o objeto dele mudou, e ele não anda de novo.
  if (selection.pins !== undefined && selection.pins.length > 0) {
    const ids = new Set(selection.pins)
    const antes = new Map(map.pins.map((pin) => [pin.id, pin]))
    const jaAndaram = new Set(next.pins.filter((pin) => ids.has(pin.id) && antes.get(pin.id) !== pin).map((pin) => pin.id))
    const pins = moverPinos(next.pins, ids, dx, dy, jaAndaram)
    if (pins !== next.pins) next = { ...next, pins }
  }
  if (selection.zonas !== undefined && selection.zonas.length > 0) {
    const concealZones = moverZonas(next.concealZones, new Set(selection.zonas), dx, dy)
    if (concealZones !== next.concealZones) next = { ...next, concealZones }
  }
  if (selection.aguas !== undefined && selection.aguas.length > 0 && next.aguas !== undefined) {
    const aguas = moverAguas(next.aguas, new Set(selection.aguas.filter((id) => !aguaPresaNoLugar(map, id))), dx, dy)
    if (aguas !== next.aguas) next = { ...next, aguas }
  }
  if (selection.riscosDoBarranco !== undefined && selection.riscosDoBarranco.length > 0 && next.barranco !== undefined) {
    const barranco = moverRiscos(next.barranco, next.grid, new Set(selection.riscosDoBarranco), dx, dy)
    if (barranco !== next.barranco) next = { ...next, barranco }
  }
  // ABISMO: a camada Terreno travada segura o abismo no lugar, como o risco.
  if (selection.abismos !== undefined && selection.abismos.length > 0 && next.abismos !== undefined && camadaMexivel(next, CAMADA_DO_ABISMO)) {
    const abismos = moverAbismos(next.abismos, new Set(selection.abismos), dx, dy)
    if (abismos !== next.abismos) next = { ...next, abismos }
  }
  if (camadaMexivel(next, CAMADA_DOS_TRILHOS)) next = comTrilhosMovidos(next, selection.trilhos, dx, dy)
  next = comNoChaoMovido(next, selection, dx, dy)
  // PEÇA DE CHÃO: a travada fica, e a de blocos anda em célula inteira
  // (`moveFloorPiece`); nada andou, o mesmo mapa.
  for (const pecaId of selection.pecasDeChao ?? []) next = moveFloorPiece(next, pecaId, dx, dy)

  return next
}

// ─────────────────────────────────────────────────────────────
// API pública — 3. leitura do GESTO de marquee
//
// A partir de 17/09/2026 o arrasto em área vazia com a ferramenta Selecionar
// É o marquee (antes ele panava a câmera e ainda limpava a seleção; o Shift
// que ligava o retângulo era invisível e ninguém o descobria — jornada
// `e2e/task-jornada-selecao-arrasto.spec.ts`). Com isso, o MESMO gesto
// precisa significar três coisas diferentes conforme o que a pessoa fez, e
// essa decisão é pura o bastante pra viver aqui, longe do PixiJS:
//
//   - quase parado         → clique no vazio (larga a seleção, como sempre);
//   - arrasto sem Shift    → a área SUBSTITUI a seleção (convenção de todo
//                            editor 2D: Figma, Inkscape, Dungeon Scrawl);
//   - arrasto com Shift    → a área SOMA à seleção já existente (era o único
//                            comportamento antes desta mudança).
//
// Mover a vista não morreu: continua no botão do meio e em Espaço+arrastar,
// os dois caminhos que `PixiCanvas.tsx` já tinha ANTES de qualquer if de
// ferramenta (e que `e2e/task-middle-button-pan.spec.ts` cobre).
// ─────────────────────────────────────────────────────────────

/** Abaixo disto, em px de TELA, o gesto foi um clique, não um arrasto. O
 *  limiar é de tela (e não de mundo como `AREA_SELECTION_MIN_DRAG`) porque o
 *  tremor de mão de quem clica tem tamanho fixo no dedo, não no mapa: com
 *  zoom em 25% um tremor de 3 px de tela viraria 12 px de mundo e o clique de
 *  "largar a seleção" viraria um marquee minúsculo. */
export const MARQUEE_DRAG_THRESHOLD_SCREEN_PX = 4

export type MarqueeGesture = 'click' | 'replace' | 'add'

/** `cameraScale` inválido (0, negativo, NaN) vira 1 em vez de propagar — o
 *  mesmo tratamento defensivo que `screenLabelSizing` (pixi/screenLabel.ts)
 *  dá a esse parâmetro, pra um zoom corrompido não travar o gesto. */
function safeScale(cameraScale: number): number {
  return Number.isFinite(cameraScale) && cameraScale > 0 ? cameraScale : 1
}

export function classifyMarqueeGesture(rect: AreaRect, cameraScale: number, shiftKey: boolean): MarqueeGesture {
  const travelledOnScreen = Math.hypot(rect.x2 - rect.x1, rect.y2 - rect.y1) * safeScale(cameraScale)
  if (travelledOnScreen < MARQUEE_DRAG_THRESHOLD_SCREEN_PX) return 'click'
  return shiftKey ? 'add' : 'replace'
}

/**
 * Ctrl (Cmd no Mac) no aperto do botão esquerdo abre o laço de seleção mesmo
 * em cima de sala, caminho ou qualquer peça: num mapa cheio quase não sobra
 * vazio para começar o retângulo. Exceção: em cima do que JÁ está selecionado
 * o gesto continua sendo mover (livre das guias, `isFreeMoveModifier` em
 * `alignmentGuides.ts`), para "selecionar e arrastar com Ctrl" seguir valendo.
 */
export function ctrlStartsMarquee(
  event: { ctrlKey: boolean; metaKey: boolean; button: number },
  pressedOnSelected: boolean,
): boolean {
  if (event.button !== 0) return false
  if (!event.ctrlKey && !event.metaKey) return false
  return !pressedOnSelected
}

/**
 * Ctrl no aperto em cima de uma FICHA que ainda não está selecionada (o laço
 * de `ctrlStartsMarquee` já abriu): o gesto é da ficha? Pedido do mestre de
 * 10/11/2026 — segurar Ctrl, pegar a ficha e arrastar passa por parede
 * (`moveTokenLive` com `atravessar`). Quem decide é a FOLGA de arrasto: o
 * clique parado segue sendo do laço (seleciona a ficha, como sempre), e só
 * passada `MARQUEE_DRAG_THRESHOLD_SCREEN_PX` o canvas troca o laço pelo
 * arrasto dela. Não pega: com Shift (Shift+Ctrl+arrastar segue somando área à
 * seleção) nem ficha travada (`movable`), que não anda por gesto nenhum.
 */
export function ctrlPressPicksToken(event: { shiftKey: boolean }, movable: boolean): boolean {
  return movable && !event.shiftKey
}

/** Onde cabe a dica "Espaço ou botão do meio move a vista" DENTRO do
 *  retângulo em curso, em coordenadas de MUNDO (é lá que o marquee é
 *  desenhado). `visible: false` quando o retângulo é pequeno demais pra
 *  comportar o texto com folga — dica que vaza pra fora da própria caixa é
 *  pior que dica nenhuma. */
export interface MarqueeHintPlacement {
  visible: boolean
  x: number
  y: number
}

/** Folga entre o texto e a borda do retângulo, em px de tela. */
const MARQUEE_HINT_PADDING_SCREEN_PX = 10

/**
 * `labelScreenSize` é o tamanho do texto em px de TELA (medido pelo próprio
 * PixiJS com escala 1, ver `createMarqueeHintRenderer`) — este módulo não
 * mede fonte, não conhece PixiJS e continua testável sem canvas.
 *
 * A dica fica encostada no canto ONDE O GESTO COMEÇOU, nunca no canto que o
 * cursor está arrastando: ali ela ficaria debaixo do ponteiro, tremendo junto
 * com ele.
 */
export function marqueeHintPlacement(
  rect: AreaRect,
  cameraScale: number,
  labelScreenSize: { width: number; height: number },
): MarqueeHintPlacement {
  const scale = safeScale(cameraScale)
  const padding = MARQUEE_HINT_PADDING_SCREEN_PX / scale
  const labelWidth = labelScreenSize.width / scale
  const labelHeight = labelScreenSize.height / scale
  const bounds = normalizeRect(rect)

  const fits =
    bounds.maxX - bounds.minX >= labelWidth + padding * 2 && bounds.maxY - bounds.minY >= labelHeight + padding * 2
  if (!fits) return { visible: false, x: bounds.minX, y: bounds.minY }

  return {
    visible: true,
    x: rect.x2 >= rect.x1 ? bounds.minX + padding : bounds.maxX - padding - labelWidth,
    y: rect.y2 >= rect.y1 ? bounds.minY + padding : bounds.maxY - padding - labelHeight,
  }
}
