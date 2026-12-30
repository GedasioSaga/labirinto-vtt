/**
 * AMOSTRAS: os pontos que o recorte testa em cada coisa do mapa (parede, porta, desenho, objeto, escada, chão, borda da ficha) para decidir se ela está na visão.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { Drawing, FloorPiece, MapData, RegionPoint, Token, Wall } from '../../types/map'
import { tokenRadiusOf } from '../doorReach'
import { porReferencia } from '../cacheDoRecorte'
import { pointInRing } from '../floorContour'
import { stairCenterlineSamples } from '../stairCurve'
import { rotatePointAround, rotationTrig } from '../roomRotation'
import { amostrasDaCercaCurva } from '../cercaCurva'
import { pieceBounds, pieceDistance, shapeCenter } from '../floorSdf'
import { espessuraDoMaterial, paredeComMaterial } from '../faixasDaParede'
import { amostrasDoCorpo, temCorpo } from '../../regras/veiculo/corpo'

export function wallMidpoint(wall: Wall): RegionPoint {
  return { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 }
}

/** Pontos da borda da ficha testados contra a visão (um a cada 45°). */
const TOKEN_RIM_SAMPLES = 8
/**
 * Fração do raio onde ficam os pontos da borda: um pouco para dentro do disco,
 * para um fio de pixel encostado na quina não bastar para a ficha aparecer.
 */
const TOKEN_RIM_FRACTION = 0.9

/** FICHA VISTA PELA BORDA: os pontos da borda do disco da ficha (mesmo raio de `tokenRadiusOf`); no veículo com corpo, a do retângulo. */
export function tokenRimSamples(token: Pick<Token, 'x' | 'y' | 'size' | 'rotation' | 'corpo'>, grid: number): RegionPoint[] {
  if (temCorpo(token)) return amostrasDoCorpo(token, grid)
  const reach = tokenRadiusOf(token, grid) * TOKEN_RIM_FRACTION
  return Array.from({ length: TOKEN_RIM_SAMPLES }, (_, i) => {
    const angle = (i * 2 * Math.PI) / TOKEN_RIM_SAMPLES
    return { x: token.x + reach * Math.cos(angle), y: token.y + reach * Math.sin(angle) }
  })
}

/** Fração da distância vértice-centróide que a amostra de área anda para dentro. */
const INTERIOR_PULL = 0.15
/** Piso do recuo, em px de mundo: vértice sobre a parede sai do traço dela. */
const INTERIOR_PULL_MIN = 4
/** Distância, em px de mundo, das amostras de visão da porta para cada lado da parede (a porta fica na borda do anel). */
export const DOOR_VISION_PROBE = 2
/** Distância, em px de mundo, em que um vértice do anel de quem espia conta como raio parado NA parede. */
export const PEEK_WALL_HIT = 1
/**
 * Distância das amostras de explorado da porta, em células: maior que a
 * diagonal da célula (√2), para cair numa célula que não cruza a parede da
 * porta (célula que cruza a parede nunca é marcada).
 */
export const DOOR_EXPLORED_PROBE_CELLS = 1.5

/**
 * Amostras INTERNAS de uma forma com área: o centróide dos vértices e cada
 * vértice puxado em direção a ele. Vértice cru sobre uma parede fica na borda
 * da visão de quem está do outro lado e cai, pelo arredondamento, na célula
 * vizinha: a sala do lado vazaria. Com `ring`, descarta amostra fora do
 * polígono (centróide de polígono côncavo); se nenhuma sobra, usa todas.
 */
export function interiorSamples(points: readonly RegionPoint[], ring?: RegionPoint[]): RegionPoint[] {
  // Com a sala aberta o recorte sai a cada passo de ficha, e as amostras de
  // cada sala e desenho eram refeitas todas as vezes. Guardadas por referência
  // da lista de pontos (o mapa é imutável); quem usa só lê.
  if (ring === undefined) return porReferencia(interiorByPoints, points, () => computeInteriorSamples(points))
  if (ring === points) return porReferencia(interiorByRing, points, () => computeInteriorSamples(points, ring))
  return computeInteriorSamples(points, ring)
}
const interiorByPoints = new WeakMap<readonly RegionPoint[], RegionPoint[]>()
const interiorByRing = new WeakMap<readonly RegionPoint[], RegionPoint[]>()

function computeInteriorSamples(points: readonly RegionPoint[], ring?: RegionPoint[]): RegionPoint[] {
  if (points.length === 0) return []
  let sx = 0
  let sy = 0
  for (const p of points) {
    sx += p.x
    sy += p.y
  }
  const c = { x: sx / points.length, y: sy / points.length }
  const samples = [c]
  for (const p of points) {
    const dx = c.x - p.x
    const dy = c.y - p.y
    const d = Math.hypot(dx, dy)
    if (d === 0) continue
    const step = Math.min(d, Math.max(d * INTERIOR_PULL, INTERIOR_PULL_MIN))
    samples.push({ x: p.x + (dx * step) / d, y: p.y + (dy * step) / d })
  }
  if (ring === undefined || ring.length < 3) return samples
  const inside = samples.filter((p) => pointInRing(p, ring))
  return inside.length > 0 ? inside : samples
}

/**
 * Quanto a amostra do CONTORNO anda para FORA do polígono, em px de mundo.
 * Maior que `NESTING_TOLERANCE` (0,5, `lib/roomNesting.ts`), senão a amostra
 * continuaria contando como DENTRO da área bloqueada e nunca viraria explorada.
 */
const CONTOUR_PUSH = 4

/**
 * Amostras do CONTORNO de uma sala — vértices e meio de cada aresta, afastados
 * do centróide por `CONTOUR_PUSH`.
 *
 * POR QUE existir, em vez de reusar `interiorSamples`. Sala comum entra no
 * recorte quando o INTERIOR dela é conhecido. Sala de teto FECHADO nunca tem
 * interior conhecido — o teto é exatamente o que impede isso —, então medir por
 * dentro apagaria o prédio da tela do jogador, que é o contrário do que o teto
 * promete. Por fora o critério é o certo: o jogador vê a construção quando
 * enxerga a construção. A folga também tira a amostra de cima da parede, onde
 * ela cairia na borda da visão de quem está do lado de fora.
 */
export function contourSamples(points: readonly RegionPoint[]): RegionPoint[] {
  return porReferencia(contourByPoints, points, () => computeContourSamples(points))
}
const contourByPoints = new WeakMap<readonly RegionPoint[], RegionPoint[]>()

export function computeContourSamples(points: readonly RegionPoint[]): RegionPoint[] {
  const n = points.length
  if (n === 0) return []
  let sx = 0
  let sy = 0
  for (const p of points) {
    sx += p.x
    sy += p.y
  }
  const c = { x: sx / n, y: sy / n }
  const out: RegionPoint[] = []
  const pushOut = (p: RegionPoint): void => {
    const dx = p.x - c.x
    const dy = p.y - c.y
    const d = Math.hypot(dx, dy)
    // Vértice em cima do centróide (polígono degenerado) não tem direção "para fora".
    out.push(d === 0 ? p : { x: p.x + (dx * CONTOUR_PUSH) / d, y: p.y + (dy * CONTOUR_PUSH) / d })
  }
  for (let i = 0; i < n; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % n]
    pushOut(a)
    pushOut({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
  return out
}

/**
 * Pontos que representam o desenho. Com área (polígono, retângulo, círculo,
 * elipse): amostras internas. Traço (linha, mão livre, curva) e texto: pontos
 * crus. Traço sem pontos devolve lista vazia e nunca é enviado.
 */
export function drawingSamplePoints(drawing: Drawing): RegionPoint[] {
  return porReferencia(samplesByDrawing, drawing, () => computeDrawingSamplePoints(drawing))
}
/** Por referência do desenho: desenho editado é objeto novo e recalcula. */
const samplesByDrawing = new WeakMap<Drawing, RegionPoint[]>()

function computeDrawingSamplePoints(drawing: Drawing): RegionPoint[] {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'path':
      return drawing.points
    case 'polygon':
      return interiorSamples(drawing.points, drawing.points)
    case 'line':
      return [
        { x: drawing.x1, y: drawing.y1 },
        { x: (drawing.x1 + drawing.x2) / 2, y: (drawing.y1 + drawing.y2) / 2 },
        { x: drawing.x2, y: drawing.y2 },
      ]
    case 'circle':
      return interiorSamples(ellipseExtremes(drawing.cx, drawing.cy, drawing.radius, drawing.radius))
    case 'ellipse':
      return interiorSamples(ellipseExtremes(drawing.cx, drawing.cy, drawing.rx, drawing.ry))
    case 'text':
      return [{ x: drawing.x, y: drawing.y }]
    case 'rect':
      return interiorSamples([
        { x: drawing.x, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
        { x: drawing.x, y: drawing.y + drawing.h },
      ])
  }
}

function ellipseExtremes(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  return [
    { x: cx - rx, y: cy },
    { x: cx + rx, y: cy },
    { x: cx, y: cy - ry },
    { x: cx, y: cy + ry },
  ]
}

/** Meio da porta e dois pontos a `distance` px dele, um de cada lado da parede. */
export function doorSamples(wall: Wall, distance: number): RegionPoint[] {
  const mx = (wall.x1 + wall.x2) / 2
  const my = (wall.y1 + wall.y2) / 2
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return [{ x: mx, y: my }]
  const nx = (-(wall.y2 - wall.y1) / len) * distance
  const ny = ((wall.x2 - wall.x1) / len) * distance
  return [
    { x: mx, y: my },
    { x: mx + nx, y: my + ny },
    { x: mx - nx, y: my - ny },
  ]
}

/** Pontas e meio da parede. */
export function wallSamples(wall: Wall): RegionPoint[] {
  return [{ x: wall.x1, y: wall.y1 }, wallMidpoint(wall), { x: wall.x2, y: wall.y2 }]
}

/** Frações do comprimento amostradas por `wallLineSamples`. */
const WALL_LINE_FRACTIONS = [0, 0.25, 0.5, 0.75, 1]

/**
 * Pontas, quartos e meio da parede: bastam para dizer que ela corre SOBRE um contorno, e não só o cruza.
 *
 * EXPORTADO para a PORTA POR CIMA DO TELHADO (`lib/telhado/portasDeFora.ts`):
 * "a porta está na borda do prédio" é a mesma pergunta do vão aqui.
 */
export function wallLineSamples(wall: Wall): RegionPoint[] {
  return WALL_LINE_FRACTIONS.map((t) => ({ x: wall.x1 + (wall.x2 - wall.x1) * t, y: wall.y1 + (wall.y2 - wall.y1) * t }))
}

/** Pontas e meio de cada lance da escada; na escada curva, pontos sobre o arco desenhado (`lib/stairCurve.ts`). */
export function stairSamples(stair: MapData['stairs'][number]): RegionPoint[] {
  return stairCenterlineSamples(stair)
}

/**
 * Amostras da SILHUETA do objeto, o retângulo que a tela do jogador pinta
 * (`pixi/drawPropSilhouettes.ts`): o centro e os quatro cantos girados em
 * volta dele, puxados para dentro como os de um desenho retângulo
 * (`interiorSamples`).
 *
 * Desde que o jogador vê a silhueta, o objeto deixou de ser um ponto: o
 * armário com o centro no corredor e a ponta dentro da sala secreta pintava a
 * ponta no vazio onde a sala não existe para ele. O recuo dos cantos é o que
 * deixa a estante ENCOSTADA por fora na parede dessa sala (a que esconde a
 * passagem) continuar na tela de quem está no cômodo dela: sem ele, o canto em
 * cima da parede oeste cairia DENTRO pelo `pointInRing`.
 *
 * O centro exato entra além do centróide dos cantos: com largura não-finita
 * (arquivo estragado) os cantos viram NaN, e é ele que sobra para decidir.
 *
 * A CERCA CURVA sai da caixa reta: o arco entra também (pontas, quartos e meio,
 * `amostrasDaCercaCurva`), para a barriga dela dentro da sala secreta levar a
 * cerca junto. Na reta, nada muda.
 */
export function propSamplePoints(prop: MapData['props'][number]): RegionPoint[] {
  const center = { x: prop.x, y: prop.y }
  const trig = rotationTrig(prop.rotation ?? 0)
  const hw = prop.width / 2
  const hh = prop.height / 2
  const corners = [
    { x: prop.x - hw, y: prop.y - hh },
    { x: prop.x + hw, y: prop.y - hh },
    { x: prop.x + hw, y: prop.y + hh },
    { x: prop.x - hw, y: prop.y + hh },
  ].map((corner) => rotatePointAround(corner, center, trig))
  return [center, ...interiorSamples(corners), ...amostrasDaCercaCurva(prop)]
}

/** Desenho de traço (sem área): basta uma ponta escondida para não sair. */
export function isStrokeDrawing(drawing: Drawing): boolean {
  return drawing.kind === 'line' || drawing.kind === 'freehand' || drawing.kind === 'curve'
}

/** Fração do caminho centro→borda da caixa onde ficam as amostras da peça de chão. */
const FLOOR_SAMPLE_PULL = 0.5

const amostrasDoChao = new WeakMap<FloorPiece, RegionPoint[]>()

/**
 * Amostras internas da peça de chão: o centro e 8 pontos a meio caminho da
 * borda da caixa envolvente, só os que caem dentro da própria peça (distância
 * assinada ≤ 0). Sem nenhum, só o centro.
 */
export const floorPieceSamples = (piece: FloorPiece): RegionPoint[] => porReferencia(amostrasDoChao, piece, () => amostrasDaForma(piece))

function amostrasDaForma(piece: FloorPiece): RegionPoint[] {
  const c = shapeCenter(piece.shape)
  const b = pieceBounds(piece)
  const candidates: RegionPoint[] = [c]
  for (const x of [b.minX, c.x, b.maxX]) {
    for (const y of [b.minY, c.y, b.maxY]) {
      if (x === c.x && y === c.y) continue
      candidates.push({ x: c.x + (x - c.x) * FLOOR_SAMPLE_PULL, y: c.y + (y - c.y) * FLOOR_SAMPLE_PULL })
    }
  }
  const inside = candidates.filter((p) => pieceDistance(piece, p.x, p.y) <= 0)
  return inside.length > 0 ? inside : [c]
}

/** Mais da metade das amostras satisfaz `test`. */
export function mostly(samples: readonly RegionPoint[], test: (p: RegionPoint) => boolean): boolean {
  return samples.length > 0 && samples.filter(test).length * 2 > samples.length
}

/** Passo das amostras de visão ao longo de uma parede, em células da grade. */
const WALL_SAMPLE_STEP_CELLS = 1

/**
 * Amostras dos DOIS lados de uma parede, ao longo dela, a `distance` px do
 * traço. A visão para NA parede, então amostra em cima do traço cai na borda
 * do anel; uma por célula da grade (mais as pontas) acha trecho visto de
 * parede comprida que as 3 amostras de `wallSamples` perderiam.
 */
export function wallSideSamples(wall: Wall, grid: number, distance: number): RegionPoint[] {
  const dx = wall.x2 - wall.x1
  const dy = wall.y2 - wall.y1
  const len = Math.hypot(dx, dy)
  if (len === 0 || !Number.isFinite(len)) return [wallMidpoint(wall)]
  const steps = Math.max(1, Math.ceil(len / Math.max(1, grid * WALL_SAMPLE_STEP_CELLS)))
  const nx = (-dy / len) * distance
  const ny = (dx / len) * distance
  const out: RegionPoint[] = []
  // Meio de cada trecho, não as pontas: a ponta é o canto, que a parede vizinha já mostra.
  for (let i = 0; i < steps; i += 1) {
    const x = wall.x1 + (dx * (i + 0.5)) / steps
    const y = wall.y1 + (dy * (i + 0.5)) / steps
    out.push({ x: x + nx, y: y + ny }, { x: x - nx, y: y - ny })
  }
  return out
}

/** Folga além da meia espessura onde a sonda da parede com textura olha (px do mundo). */
const SONDA_ALEM_DO_CORPO_PX = 1

/**
 * As amostras que dizem se a parede está À VISTA: as dos dois lados a
 * `DOOR_VISION_PROBE` px e, na parede com textura, também as de meia espessura
 * + 1 px (caça de 12/11/2026, N1 passo 3). A parede com textura colada atrás de
 * uma lisa (o cais do Reino de Goa: 2,47 px) tem as amostras de 2 px além da
 * lisa, fora da visão, e não saía no pacote, embora o corpo dela estivesse na
 * borda do que ele vê. A amostra mais longe só alcança o corpo da própria
 * parede: conta como vista a parede cujo desenho já está na borda da visão.
 */
export function wallSeenSamples(wall: Wall, grid: number): RegionPoint[] {
  const perto = wallSideSamples(wall, grid, DOOR_VISION_PROBE)
  if (!paredeComMaterial(wall)) return perto
  const corpo = espessuraDoMaterial(wall, grid) / 2 + SONDA_ALEM_DO_CORPO_PX
  return corpo > DOOR_VISION_PROBE ? [...perto, ...wallSideSamples(wall, grid, corpo)] : perto
}

/** Profundidade mínima, em px de mundo, para um vértice da visão contar como DENTRO de uma peça de chão. */
export const FLOOR_SEEN_DEPTH = 1
