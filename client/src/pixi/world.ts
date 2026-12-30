import { caixaDoCavado } from '../regras/caverna/noMapa'
import { caixaDasAlturas } from '../regras/relevo/dePe'
import { cantosDaCasa, cantosDoLugar, lugarDaPeca } from '../regras/cidade/modelos'
import type { MapData, Drawing } from '../types/map'
import { pieceBounds } from '../lib/floorSdf'
import { caixaDoCarimbo } from '../lib/carimbos'
import { caixaDosAneis } from '../lib/agua/aneis'
import { aguaDoFundo } from '../lib/agua/areiaDoFundo'
import { caixaDaAgua } from '../lib/agua/forma'
import { caixaDoAbismo } from '../lib/abismo'
import { caixaDoTrilho } from '../lib/trilhosNaSelecao'

export interface Camera {
  x: number
  y: number
  scale: number
}

/** A vista anda de lado, em px de tela. `suave` = deslizando; `false` = de uma vez (ação de teclado). */
export interface PassoDaCamera {
  x: number
  suave: boolean
}

export interface Point {
  x: number
  y: number
}

export const MIN_SCALE = 0.1
export const MAX_SCALE = 4

/** Até onde o zoom do mestre desce, por maior que seja o mapa. */
const MENOR_ESCALA = 0.02
/** A tela do mestre, já sem os painéis, em que o mapa grande tem de caber inteiro. */
const TELA_DO_MESTRE: Viewport = { width: 1280, height: 640 }

export function clampScale(scale: number, menor = MIN_SCALE): number {
  return Math.min(MAX_SCALE, Math.max(menor, scale))
}

/** O zoom mínimo no editor: os 10% de sempre, ou menos no mapa que não cabe inteiro neles (a cidade de 3.000 casas). */
export function escalaMinimaDoMapa(mapa: Pick<MapData, 'width' | 'height' | 'grid'>): number {
  const [w, h] = [mapa.width * mapa.grid, mapa.height * mapa.grid]
  if (!(w > 0 && h > 0)) return MIN_SCALE
  return Math.min(MIN_SCALE, Math.max(MENOR_ESCALA, Math.min(TELA_DO_MESTRE.width / w, TELA_DO_MESTRE.height / h)))
}

export function zoomAt(camera: Camera, pointer: Point, wheelDeltaY: number, menor = MIN_SCALE): Camera {
  const zoomFactor = Math.exp(-wheelDeltaY * 0.001)
  const newScale = clampScale(camera.scale * zoomFactor, menor)

  const worldX = (pointer.x - camera.x) / camera.scale
  const worldY = (pointer.y - camera.y) / camera.scale

  return {
    scale: newScale,
    x: pointer.x - worldX * newScale,
    y: pointer.y - worldY * newScale,
  }
}

/** Ponto de mundo no centro de uma tela de `width` × `height` px com esta câmera. */
export function viewportCenterWorld(camera: Camera, width: number, height: number): Point {
  return {
    x: (width / 2 - camera.x) / camera.scale,
    y: (height / 2 - camera.y) / camera.scale,
  }
}

export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x + dx, y: camera.y + dy }
}

/**
 * Câmera com a escala `scale` (dentro dos limites) que mantém parado na tela o
 * ponto do mundo que está sob `pointer`. É o `zoomAt` com alvo em escala, não
 * em passo de roda: os botões + e − do jogador sabem a escala que querem.
 */
export function zoomToScale(camera: Camera, pointer: Point, scale: number): Camera {
  const next = clampScale(scale)
  const worldX = (pointer.x - camera.x) / camera.scale
  const worldY = (pointer.y - camera.y) / camera.scale
  return { scale: next, x: pointer.x - worldX * next, y: pointer.y - worldY * next }
}

/**
 * Começo de uma pinça de dois dedos: o ponto do MUNDO sob o meio dos dedos, a
 * escala e a distância entre eles naquele instante. Tudo o que a pinça faz
 * depois é relativo a isto, e não ao quadro anterior — não acumula erro.
 */
export interface PinchStart {
  anchor: Point
  scale: number
  distance: number
}

/**
 * Distância mínima entre os dedos, em px de tela. Dois dedos que encostam no
 * mesmo pixel dariam distância 0 e uma divisão por zero (zoom infinito).
 */
const MIN_PINCH_DISTANCE = 1

function pinchGeometry(a: Point, b: Point): { middle: Point; distance: number } {
  return {
    middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.max(Math.hypot(b.x - a.x, b.y - a.y), MIN_PINCH_DISTANCE),
  }
}

export function pinchStart(camera: Camera, a: Point, b: Point): PinchStart {
  const { middle, distance } = pinchGeometry(a, b)
  return {
    anchor: { x: (middle.x - camera.x) / camera.scale, y: (middle.y - camera.y) / camera.scale },
    scale: camera.scale,
    distance,
  }
}

/**
 * Câmera da pinça com os dedos em `a` e `b`: a escala segue a razão entre a
 * distância dos dedos agora e no começo, e o ponto do mundo que estava sob o
 * meio deles continua sob o meio — que pode ter andado, então os dois dedos
 * juntos também arrastam o mapa, como em qualquer mapa de celular.
 */
export function pinchCamera(start: PinchStart, a: Point, b: Point): Camera {
  const { middle, distance } = pinchGeometry(a, b)
  const scale = clampScale(start.scale * (distance / start.distance))
  return { scale, x: middle.x - start.anchor.x * scale, y: middle.y - start.anchor.y * scale }
}

// Trava o segmento start->end no múltiplo de `stepDegrees` mais próximo do
// ângulo livre atual (default 45: produz 0/45/90/135/180/225/270/315).
// Calcula o ângulo livre via atan2(dy,dx), arredonda pro múltiplo mais
// próximo de stepDegrees e recalcula o ponto final na MESMA distância de
// `start` — só a DIREÇÃO muda, o comprimento do arrasto é preservado.
//
// Generaliza a versão anterior (constrainToRightAngle, removida), que zerava
// o eixo não-dominante em vez de girar em torno de `start`: com stepDegrees=90
// os números batem só quando o ângulo livre já cai exatamente num eixo (dx=0
// ou dy=0) — fora disso o comprimento final passa a ser preservado (era
// truncado antes). stepDegrees=90 continua sendo um caso particular válido
// desta função (só 4 direções, sem 45/135/225/315).
export function constrainToAngleStep(start: Point, end: Point, stepDegrees = 45): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const distance = Math.hypot(dx, dy)
  const freeAngle = Math.atan2(dy, dx)
  const stepRadians = (stepDegrees * Math.PI) / 180
  const snappedAngle = Math.round(freeAngle / stepRadians) * stepRadians
  return {
    x: start.x + distance * Math.cos(snappedAngle),
    y: start.y + distance * Math.sin(snappedAngle),
  }
}

// Ângulo do segmento start->end em graus, normalizado pra [0, 360). Y cresce
// pra baixo no canvas (convenção Pixi), então isso já é o sentido horário na
// tela sem ajuste extra — usado pelo indicador visual de ângulo durante o
// arrasto de Parede/Linha (ver PixiCanvas.tsx).
export function angleDegrees(start: Point, end: Point): number {
  const rad = Math.atan2(end.y - start.y, end.x - start.x)
  const deg = (rad * 180) / Math.PI
  return deg < 0 ? deg + 360 : deg
}

// ─────────────────────────────────────────────────────────────
// ENQUADRAMENTO — item #9 do PLANO-REFINAMENTO.md. A câmera nasce sempre em
// {x:0, y:0, scale:1} (stores/mapStore.ts:446); estas duas funções puras dão
// ao integrador o que falta para enquadrar tudo (tecla F), resetar 100%
// (Ctrl+0) e fazer fit automático ao abrir um mapa salvo.
// ─────────────────────────────────────────────────────────────

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface Viewport {
  width: number
  height: number
}

function extend(bounds: Bounds | null, x: number, y: number): Bounds {
  if (bounds === null) return { minX: x, minY: y, maxX: x, maxY: y }
  return {
    minX: Math.min(bounds.minX, x),
    minY: Math.min(bounds.minY, y),
    maxX: Math.max(bounds.maxX, x),
    maxY: Math.max(bounds.maxY, y),
  }
}

// Envelope de um Drawing por `kind` — mesma ideia de `lib/objectTransform.ts`
// (`drawingBoundingBox`), mas cobrindo os 8 kinds (aqui é só leitura pra
// enquadrar câmera, não redimensionar por alça, então não há razão pra
// devolver `null` em nenhum kind). Não importa de `objectTransform.ts` de
// propósito: mantém `world.ts` sem depender de outro arquivo em progresso
// nesta onda, e a lista de `kind` é pequena o bastante pra duplicar sem risco.
function extendDrawing(bounds: Bounds | null, drawing: Drawing): Bounds | null {
  switch (drawing.kind) {
    case 'freehand':
    case 'curve':
    case 'polygon':
    case 'path': {
      // Lista de pontos vazia (drawing degenerado) devolve `bounds` intacto,
      // `null` incluso — nunca fabrica um ponto (0,0) que não existe no mapa.
      let next = bounds
      for (const p of drawing.points) next = extend(next, p.x, p.y)
      return next
    }
    case 'line': {
      const withStart = extend(bounds, drawing.x1, drawing.y1)
      return extend(withStart, drawing.x2, drawing.y2)
    }
    case 'circle': {
      const withMin = extend(bounds, drawing.cx - drawing.radius, drawing.cy - drawing.radius)
      return extend(withMin, drawing.cx + drawing.radius, drawing.cy + drawing.radius)
    }
    case 'rect': {
      const withOrigin = extend(bounds, drawing.x, drawing.y)
      return extend(withOrigin, drawing.x + drawing.w, drawing.y + drawing.h)
    }
    case 'ellipse': {
      const withMin = extend(bounds, drawing.cx - drawing.rx, drawing.cy - drawing.ry)
      return extend(withMin, drawing.cx + drawing.rx, drawing.cy + drawing.ry)
    }
    case 'text':
      return extend(bounds, drawing.x, drawing.y)
  }
}

/**
 * Caixa que contém TODO o conteúdo do mapa (paredes, regiões, tokens, peças,
 * escadas, luzes, desenhos) em coordenadas de mundo. `null` para mapa vazio —
 * não existe caixa de conteúdo nenhum, e forçar um valor (ex.: {0,0,0,0})
 * esconderia o caso "nada pra enquadrar" de quem chama.
 *
 * Ignora `locked`/`hidden`: "enquadrar tudo" é enquadrar tudo, incluindo o
 * que está oculto no editor — mesmo raciocínio de `hidden` em Wall/Light/
 * Region/Token/Prop/Stair (ver types/map.ts): oculto é organização de cena
 * pro mestre, não uma segunda visibilidade real.
 *
 * Token/Prop reusam a MESMA conta de meio-lado que
 * `lib/objectTransform.ts` (`tokenBoundingBox`/`propBoundingBox`) usa pro
 * resize, sem importar de lá (mesmo motivo de `extendDrawing`, acima).
 */
export function contentBounds(map: MapData): Bounds | null {
  let bounds: Bounds | null = null

  for (const wall of map.walls) {
    bounds = extend(bounds, wall.x1, wall.y1)
    bounds = extend(bounds, wall.x2, wall.y2)
  }
  for (const region of map.regions) {
    for (const p of region.points) bounds = extend(bounds, p.x, p.y)
  }
  for (const token of map.tokens) {
    const half = (map.grid / 2) * token.size
    bounds = extend(bounds, token.x - half, token.y - half)
    bounds = extend(bounds, token.x + half, token.y + half)
  }
  for (const prop of map.props) {
    bounds = extend(bounds, prop.x - prop.width / 2, prop.y - prop.height / 2)
    bounds = extend(bounds, prop.x + prop.width / 2, prop.y + prop.height / 2)
  }
  for (const stair of map.stairs) {
    for (const seg of stair.segments) {
      bounds = extend(bounds, seg.x1, seg.y1)
      bounds = extend(bounds, seg.x2, seg.y2)
    }
  }
  for (const light of map.lights) {
    bounds = extend(bounds, light.x - light.radius, light.y - light.radius)
    bounds = extend(bounds, light.x + light.radius, light.y + light.radius)
  }
  for (const drawing of map.drawings) {
    bounds = extendDrawing(bounds, drawing)
  }
  // CIDADE (P30): as casas leves não são sala nem parede da lista.
  if (map.cidade !== undefined) {
    const { grade, casas, muralhas = [] } = map.cidade
    const cantos = [...casas.map((casa) => cantosDaCasa(casa)), ...muralhas.flatMap((m) => m.pecas.map((p) => cantosDoLugar(lugarDaPeca(p))))]
    for (const [x, y] of cantos.flat()) bounds = extend(bounds, x * grade, y * grade)
  }
  // CAVERNA: só o que foi cavado; a rocha pode ir até a borda do mapa.
  const cavado = caixaDoCavado(map.cavernas)
  if (cavado !== null) bounds = extendBox(bounds, cavado)
  const comAltura = caixaDasAlturas(map)
  if (comAltura !== null) bounds = extendBox(bounds, comAltura)
  // O que o mestre pinta e marca no chão também é conteúdo: um mapa feito só
  // de Chão + 1 token enquadrava só o token (zoom a 163%, mapa cortado).
  for (const piece of map.floor) bounds = extendBox(bounds, pieceBounds(piece))
  for (const line of map.lines) {
    for (const p of line.points) bounds = extend(bounds, p.x, p.y)
  }
  for (const marker of map.markers) {
    // Caixa do marcador girado: a diagonal cobre qualquer giro.
    const half = Math.hypot(marker.w, marker.h) / 2
    bounds = extendBox(bounds, { minX: marker.cx - half, minY: marker.cy - half, maxX: marker.cx + half, maxY: marker.cy + half })
  }
  for (const pin of map.pins) {
    const half = map.grid / 2
    bounds = extendBox(bounds, { minX: pin.x - half, minY: pin.y - half, maxX: pin.x + half, maxY: pin.y + half })
  }
  for (const carimbo of map.carimbos ?? []) bounds = extendBox(bounds, caixaDoCarimbo(carimbo))
  for (const agua of map.aguas ?? []) {
    const caixa = caixaDaAgua(agua, map.grid)
    // Água sem pontos devolve a caixa infinita invertida: não conta.
    if (Number.isFinite(caixa.x0) && Number.isFinite(caixa.x1)) bounds = extendBox(bounds, { minX: caixa.x0, minY: caixa.y0, maxX: caixa.x1, maxY: caixa.y1 })
  }
  const areiaDoFundo = caixaDosAneis(aguaDoFundo(map)?.bancos ?? [])
  if (areiaDoFundo !== null) bounds = extendBox(bounds, { minX: areiaDoFundo.x0, minY: areiaDoFundo.y0, maxX: areiaDoFundo.x1, maxY: areiaDoFundo.y1 })
  for (const abismo of map.abismos ?? []) {
    const caixa = caixaDoAbismo(abismo)
    if (caixa) bounds = extendBox(bounds, caixa)
  }
  for (const trilho of map.trilhos ?? []) if (trilho.pontos.length > 1) bounds = extendBox(bounds, caixaDoTrilho(trilho, map.grid))
  for (const traco of map.penhascos ?? []) {
    for (const p of traco.pontos) bounds = extendBox(bounds, { minX: p.x - traco.raio, minY: p.y - traco.raio, maxX: p.x + traco.raio, maxY: p.y + traco.raio })
  }
  for (const passo of map.texturas ?? []) {
    // Só o pincel tem traço próprio; balde e sala pintam formas que já contam acima.
    if (passo.tipo !== 'pincel') continue
    for (const p of passo.pontos) bounds = extendBox(bounds, { minX: p.x - passo.raio, minY: p.y - passo.raio, maxX: p.x + passo.raio, maxY: p.y + passo.raio })
  }

  return bounds
}

function extendBox(bounds: Bounds | null, box: Bounds): Bounds {
  const withMin = extend(bounds, box.minX, box.minY)
  return extend(withMin, box.maxX, box.maxY)
}

// Evita a divisão 0/0 (NaN) quando `bounds` é degenerado num eixo — parede
// perfeitamente horizontal tem altura 0, conteúdo de um único ponto (ou uma
// luz de raio 0) tem largura E altura 0. Não é preciso proteger contra
// viewport zero: X/0 é `Infinity` em JS, não `NaN`, e `clampScale` (chamada
// logo abaixo) já trava isso em MAX_SCALE — só o 0/0 literal produz NaN.
const MIN_CONTENT_DIMENSION = 1e-6

/**
 * Zoom e centro de câmera que enquadram `bounds` dentro de `viewport` (em px
 * de tela), com `margin` px de respiro de cada lado. Escala sempre passada
 * por `clampScale` — os mesmos MIN_SCALE/MAX_SCALE que `zoomAt` já respeita,
 * então esta função nunca devolve um zoom fora do que a roda do mouse também
 * conseguiria produzir.
 *
 * Não recebe `bounds: Bounds | null`: mapa vazio é decisão de quem chama
 * (ver `contentBounds`), não desta função — cair aqui com `bounds` sempre
 * definido mantém a assinatura de `viewport → câmera` sem um terceiro estado
 * ("null" = quê, câmera default? mantém a atual?) que não é geometria pura.
 */
export function fitCamera(bounds: Bounds, viewport: Viewport, margin: number, menor = MIN_SCALE): Camera {
  const contentWidth = Math.max(bounds.maxX - bounds.minX, MIN_CONTENT_DIMENSION)
  const contentHeight = Math.max(bounds.maxY - bounds.minY, MIN_CONTENT_DIMENSION)
  const availableWidth = Math.max(viewport.width - margin * 2, 0)
  const availableHeight = Math.max(viewport.height - margin * 2, 0)

  const scale = clampScale(Math.min(availableWidth / contentWidth, availableHeight / contentHeight), menor)

  const centerX = (bounds.minX + bounds.maxX) / 2
  const centerY = (bounds.minY + bounds.maxY) / 2

  return {
    scale,
    x: viewport.width / 2 - centerX * scale,
    y: viewport.height / 2 - centerY * scale,
  }
}

/**
 * Menor fração do canvas que a área livre pode ter, em cada eixo. Abaixo
 * disso (janela estreita, painel enorme) o "livre" é só uma fresta: centrar
 * ali seria pior que centrar no canvas inteiro.
 */
const MIN_FREE_FRACTION = 0.25

/**
 * A parte do canvas, em px de tela, que os painéis flutuantes não cobrem.
 * `obstacles` são os retângulos desses painéis, em px relativos ao canvas
 * (como `minX`..`maxY`). Painel mais alto que largo (o rail) come a faixa do
 * lado que ele encosta, esquerda ou direita; mais largo que alto (a barra de
 * ferramentas) come a faixa de cima ou de baixo. Quando o que sobra é só uma
 * fresta, devolve o canvas inteiro: centrar ou enquadrar ali seria pior.
 */
export function freeArea(viewport: Viewport, obstacles: Bounds[]): Bounds {
  let left = 0
  let top = 0
  let right = viewport.width
  let bottom = viewport.height
  for (const o of obstacles) {
    const width = o.maxX - o.minX
    const height = o.maxY - o.minY
    // Painel fora do canvas ou sem tamanho não cobre nada.
    if (width <= 0 || height <= 0 || o.maxX <= 0 || o.maxY <= 0 || o.minX >= viewport.width || o.minY >= viewport.height) continue
    if (height > width) {
      if (o.minX < viewport.width - o.maxX) left = Math.max(left, o.maxX)
      else right = Math.min(right, o.minX)
    } else if (o.minY < viewport.height - o.maxY) top = Math.max(top, o.maxY)
    else bottom = Math.min(bottom, o.minY)
  }
  if (right - left < viewport.width * MIN_FREE_FRACTION || bottom - top < viewport.height * MIN_FREE_FRACTION) {
    return { minX: 0, minY: 0, maxX: viewport.width, maxY: viewport.height }
  }
  return { minX: left, minY: top, maxX: right, maxY: bottom }
}

/**
 * Centro, em px de tela, da parte do canvas que os painéis flutuantes não
 * cobrem (`freeArea`). É o centro que o mestre enxerga: o ponto posto no meio
 * do canvas inteiro pode cair sob a barra, a 400% de zoom (medido em 22/09 no
 * "Ir lá" do chamado de fundo).
 */
export function freeAreaCenter(viewport: Viewport, obstacles: Bounds[]): Point {
  const area = freeArea(viewport, obstacles)
  return { x: (area.minX + area.maxX) / 2, y: (area.minY + area.maxY) / 2 }
}

/**
 * Zoom do "Ir até lá": o de agora quando `bounds` (px de mundo) já cabe
 * inteiro em `area` (px de tela) com `margin` de respiro de cada lado; menor,
 * só o bastante para caber, quando não cabe. Nunca APROXIMA — o mestre que
 * afastou para ver o mapa todo continua vendo o mapa todo, com o objeto no
 * meio — e nunca sai do intervalo que a roda do mouse alcança (`clampScale`).
 */
export function revealScale(current: number, bounds: Bounds, area: Viewport, margin: number): number {
  const contentWidth = Math.max(bounds.maxX - bounds.minX, MIN_CONTENT_DIMENSION)
  const contentHeight = Math.max(bounds.maxY - bounds.minY, MIN_CONTENT_DIMENSION)
  const availableWidth = Math.max(area.width - margin * 2, 1)
  const availableHeight = Math.max(area.height - margin * 2, 1)
  const fit = Math.min(availableWidth / contentWidth, availableHeight / contentHeight)
  return clampScale(Math.min(current, fit))
}
