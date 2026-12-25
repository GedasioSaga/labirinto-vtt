import type { Region, RegionPoint, RoomMeta } from '../types/map'
import type { Point } from '../pixi/world'
import { rotatePointAround, type RotationTrig } from './roomRotation'

/**
 * TETO DE CONSTRUÇÃO ligado (`RoomMeta.roof`), lido em UM lugar só.
 *
 * `=== true` era estrito demais: arquivo de mapa editado à mão com
 * `"roof": 1` ou `"roof": "sim"` virava "sem teto" e o app entregava o
 * interior do prédio em silêncio. A regra deste recurso inteiro é a mesma —
 * na dúvida, FECHE —, então qualquer valor verdadeiro conta como teto.
 */
export function roomHasRoof(room: RoomMeta | undefined): boolean {
  return room !== undefined && !!room.roof
}

/**
 * CÔMODO LEMBRADO ligado (`RoomMeta.comodo`), lido em UM lugar só.
 *
 * Ao contrário do teto, só `true` liga: o modo também REVELA — o cômodo visto
 * chega inteiro, inclusive o canto que a linha de visão não alcançou —, então
 * valor estranho de arquivo editado à mão fica no comportamento de hoje. E o
 * teto vence: Sala de teto é prédio, e o prédio já tem regra própria.
 */
export function roomIsComodo(room: RoomMeta | undefined): boolean {
  return room !== undefined && room.comodo === true && !roomHasRoof(room)
}

/**
 * A região é revelada INTEIRA a quem a vê: a chave de cômodo ligada e a casa não dividida. A casa com planta é uma Sala só
 * com os quartos dentro, e ver a entrada entregava as paredes do quarto trancado (24/12/2026): com a chave ligada ou não,
 * ela segue a regra da Sala comum.
 */
export function regiaoSaiInteira(region: Pick<Region, 'room' | 'planta'>): boolean {
  return region.planta === undefined && roomIsComodo(region.room)
}

/**
 * Índice de canto num polígono de Sala retangular (4 vértices, mesma ordem
 * de `buildRoomFromDraft`, `lib/drawingFactory.ts`): 0 topo-esquerda,
 * 1 topo-direita, 2 baixo-direita, 3 baixo-esquerda — sentido horário em
 * coordenada de tela (y cresce pra baixo). Resize por canto e por
 * largura/altura numérica (`resizeRoomDimensions` abaixo) preservam essa
 * convenção: `points[0]` fica sempre no canto de menor x/menor y.
 */
export type RoomCorner = 0 | 1 | 2 | 3

/**
 * Menor largura/altura aceita ao redimensionar uma Sala retangular, em px de
 * mundo — evita retângulo degenerado (largura ou altura zero/negativa) tanto
 * no arrasto de canto quanto no campo numérico. Mesma ordem de grandeza de
 * `MIN_POLYGON_RADIUS` (`lib/drawingFactory.ts:102`).
 */
export const MIN_ROOM_DIMENSION = 1

/**
 * Tolerância de clique/arrasto sobre a alça de canto de Sala, em px de mundo.
 *
 * Era 10 px. O passeio cego de 16/09/2026 mediu o custo disso: errar a alça
 * por 14 px na diagonal (≈20 px de distância — um tremor de mão normal sobre
 * um quadradinho de 7 px de lado, `HANDLE_VISUAL_RADIUS = 3.5` em
 * `pixi/drawRoomHandles.ts`) não fazia "nada": DESSELECIONAVA a sala e
 * arrastava a vista inteira, sem aviso nenhum. Errar por pouco é o caso
 * normal, e o castigo era perder o trabalho de vista.
 *
 * 24 px cobre esse erro com folga e continua muito menor que meia sala. O
 * limite de ambiguidade não é este número e sim `cornerHitTolerance` abaixo:
 * em sala pequena a tolerância encolhe sozinha, para dois cantos vizinhos
 * nunca disputarem o mesmo ponto.
 */
export const ROOM_CORNER_HIT_TOLERANCE = 24

/**
 * Fração do MENOR lado da sala que uma alça de canto pode alcançar. Com 1/3,
 * as duas alças de um mesmo lado nunca se sobrepõem (1/3 + 1/3 < 1) — numa
 * sala de 30 px de lado a alça vale 10 px, não 24.
 */
const CORNER_TOLERANCE_MAX_SIDE_RATIO = 1 / 3

/**
 * Afasta `value` de `anchor` por pelo menos `min`, preservando de que lado de
 * `anchor` ele já estava (ou caindo pro lado positivo se `value === anchor`).
 * Usada por `resizeRoomCorner` pra impedir retângulo degenerado sem inverter
 * o lado do arrasto de propósito — o retângulo só "vira" se o usuário
 * arrastar de fato pro outro lado da âncora, nunca por causa do clamp.
 */
function clampAwayFrom(anchor: number, value: number, min: number): number {
  if (value >= anchor) return Math.max(value, anchor + min)
  return Math.min(value, anchor - min)
}

/**
 * Recalcula os 4 vértices de uma Sala retangular a partir do canto OPOSTO ao
 * arrastado (âncora, que fica fixo) e do canto arrastado, agora em `(x, y)`.
 * Reconstrói o retângulo inteiro em vez de só mover `points[corner]` — o
 * resultado nunca fica torto mesmo se o arrasto cruzar a âncora (o retângulo
 * espelha, mesmo comportamento de alça de resize de qualquer editor).
 *
 * MESMA função de geometria usada por `resizeRoomDimensions` por baixo — as
 * duas convergem pra "reconstruir os 4 cantos a partir de 2 pontos opostos",
 * só a origem do segundo ponto muda (canto arrastado vs. largura/altura
 * somadas à âncora).
 *
 * `points` precisa ter exatamente 4 vértices (contrato de
 * `RoomMeta.shape === 'rect'`); chamado com outro tamanho devolve `points`
 * sem mudança — mesma convenção defensiva de `syncWallsToRegionPoint`
 * (`lib/roomLink.ts`), que também assume o formato e não lança.
 */
export function resizeRoomCorner(points: RegionPoint[], corner: RoomCorner, x: number, y: number): RegionPoint[] {
  if (points.length !== 4) return points

  const anchor = points[(corner + 2) % 4]
  const clampedX = clampAwayFrom(anchor.x, x, MIN_ROOM_DIMENSION)
  const clampedY = clampAwayFrom(anchor.y, y, MIN_ROOM_DIMENSION)

  return rectFromCorners(anchor, { x: clampedX, y: clampedY })
}

/** O eixo de uma Sala retangular: o giro que deita a aresta 0 e o que a devolve, em volta do vértice 0. */
interface EixoDaSala {
  origem: RegionPoint
  paraASala: RotationTrig
  paraOMapa: RotationTrig
}

/**
 * O eixo DA sala, lido dos pontos (não de `RoomMeta.rotation`, que é só a
 * leitura e não conta a troca de ordem de `normalizeRectRoomOrder`): a aresta 0,
 * do vértice 0 ao 1, é o "deitado" dela. `null` quando, deitada assim, ela não
 * é um retângulo em volta horária com o vértice 0 em cima à esquerda (arquivo
 * feito à mão, quadrilátero torto): aí não há eixo em que a conta valha.
 */
function eixoDaSala(points: readonly RegionPoint[]): EixoDaSala | null {
  if (points.length !== 4) return null
  const origem = points[0]
  const dx = points[1].x - origem.x
  const dy = points[1].y - origem.y
  const lado = Math.hypot(dx, dy)
  if (!(lado > 0)) return null
  const paraOMapa = { sin: dy / lado, cos: dx / lado }
  const paraASala = { sin: -paraOMapa.sin, cos: paraOMapa.cos }
  const deitada = points.map((p) => rotatePointAround(p, origem, paraASala))
  return rectCornerShift(deitada) === 0 ? { origem, paraASala, paraOMapa } : null
}

/**
 * Arrasto de canto de Sala retangular em qualquer giro (pedido de 11/11/2026:
 * "não consigo redimencionar o tamanho da casa quando ela ta em um grau
 * diferente"). Reta: exatamente `resizeRoomCorner`. Girada: a MESMA conta, no
 * eixo dela — sala e ponteiro deitados em volta do vértice 0, o canto puxado,
 * e tudo devolvido ao giro de antes. O canto oposto fica parado no mapa, a
 * ordem dos vértices não muda (as paredes vinculadas seguem pelo índice) e a
 * sala continua no mesmo ângulo. Sem eixo (`eixoDaSala`): `points` sem mudança.
 *
 * `passo` (o encaixe na grade, prova de 11/11/2026: a sala a 37° foi de 6 x 4
 * para 6,83 x 4,55 casas): na girada, largura e altura andam em múltiplos
 * dele, medidos no eixo dela a partir do canto oposto — o que a sala reta faz
 * com o canto na linha da grade. A reta ignora o `passo`: quem chama já pôs o
 * canto na grade do mapa. Ausente (encaixe desligado): livre.
 */
export function resizeRoomCornerInOwnAxis(points: RegionPoint[], corner: RoomCorner, x: number, y: number, passo?: number): RegionPoint[] {
  if (isAxisAlignedRect(points)) return resizeRoomCorner(points, corner, x, y)
  const eixo = eixoDaSala(points)
  if (eixo === null) return points
  const { origem, paraASala, paraOMapa } = eixo
  const deitada = points.map((p) => rotatePointAround(p, origem, paraASala))
  const ponteiro = rotatePointAround({ x, y }, origem, paraASala)
  const alvo = passo !== undefined && Number.isFinite(passo) && passo > 0 ? emCasasInteiras(ponteiro, deitada[(corner + 2) % 4], passo) : ponteiro
  return resizeRoomCorner(deitada, corner, alvo.x, alvo.y).map((p) => rotatePointAround(p, origem, paraOMapa))
}

/** O ponto a um número inteiro de `passo` da `ancora` em cada eixo (o mais perto de `ponto`). */
function emCasasInteiras(ponto: RegionPoint, ancora: RegionPoint, passo: number): RegionPoint {
  return {
    x: ancora.x + Math.round((ponto.x - ancora.x) / passo) * passo,
    y: ancora.y + Math.round((ponto.y - ancora.y) / passo) * passo,
  }
}

/** A Sala retangular tem alça de canto: reta, ou girada com eixo (`resizeRoomCornerInOwnAxis`). */
export function hasRoomCornerHandles(points: readonly RegionPoint[]): boolean {
  return isAxisAlignedRect(points) || eixoDaSala(points) !== null
}

/**
 * Recalcula os 4 vértices de uma Sala retangular a partir de largura/altura
 * numéricas — âncora sempre em `points[0]` (canto de menor x/menor y, ver
 * `RoomCorner` acima), que fica fixo; a sala cresce pra baixo e pra direita.
 * `width`/`height` são clampados em `MIN_ROOM_DIMENSION`, mesma trava de
 * `resizeRoomCorner` — um campo zerado ou negativo não produz sala inválida.
 *
 * `points` fora do formato de 4 vértices devolve sem mudança, mesma
 * convenção de `resizeRoomCorner`.
 */
export function resizeRoomDimensions(points: RegionPoint[], width: number, height: number): RegionPoint[] {
  if (points.length !== 4) return points

  const anchor = points[0]
  const w = Math.max(width, MIN_ROOM_DIMENSION)
  const h = Math.max(height, MIN_ROOM_DIMENSION)

  return rectFromCorners(anchor, { x: anchor.x + w, y: anchor.y + h })
}

/** Reconstrói os 4 vértices (topo-esq, topo-dir, baixo-dir, baixo-esq) a
 *  partir de dois cantos quaisquer da diagonal — mesma convenção de
 *  `buildRoomFromDraft` (`lib/drawingFactory.ts`). Exportada porque o arrasto
 *  de criação da Região retangular (`pixi/PixiCanvas.tsx`) precisa da MESMA
 *  ordem de vértices que a Sala usa, e reescrever a ordem lá seria a segunda
 *  fonte da verdade sobre "qual canto é o `points[0]`". */
export function rectFromCorners(a: RegionPoint, b: RegionPoint): RegionPoint[] {
  const minX = Math.min(a.x, b.x)
  const maxX = Math.max(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxY = Math.max(a.y, b.y)

  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ]
}

/**
 * Folga, em px de mundo, para "este lado está na horizontal (ou na vertical)".
 * Um milésimo de px: invisível, e largo o bastante para o ruído de conta que
 * um giro de ida e volta deixa (`lib/roomRotation.ts`).
 */
const FOLGA_DE_ALINHAMENTO = 1e-3

/**
 * Sala retangular RETA: lados na horizontal e na vertical — em pé ou deitada
 * (0°, 90°, 180°, −90°). Só ela tem largura/altura, porque a conta reconstrói
 * o retângulo a partir de dois cantos opostos alinhados à tela
 * (`rectFromCorners`): numa sala torta isso a DESMONTARIA, trocando-a por
 * outro retângulo, reto, no lugar dela. Torta, os campos somem
 * (`components/RoomControls.tsx`) e voltam quando ela é girada de novo a um
 * múltiplo de 90°. A alça de canto vale nas duas desde 11/11/2026: na torta, a
 * mesma conta roda no eixo dela (`resizeRoomCornerInOwnAxis`).
 */
export function isAxisAlignedRect(points: readonly RegionPoint[]): boolean {
  if (points.length !== 4) return false
  const horizontal: boolean[] = []
  for (let i = 0; i < 4; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % 4]
    const deitado = Math.abs(a.y - b.y) <= FOLGA_DE_ALINHAMENTO
    const emPe = Math.abs(a.x - b.x) <= FOLGA_DE_ALINHAMENTO
    // Os dois (lado de comprimento zero) ou nenhum (lado torto): não é retângulo reto.
    if (deitado === emPe) return false
    horizontal.push(deitado)
  }
  return horizontal[0] !== horizontal[1] && horizontal[0] === horizontal[2] && horizontal[1] === horizontal[3]
}

/**
 * Quantas casas a ordem dos vértices andou em relação à convenção de
 * `RoomCorner` (0 = canto de cima à esquerda, sentido horário). Girar 90° uma
 * sala em pé deixa o vértice 0 no lugar do canto de cima à DIREITA: a sala
 * continua reta, mas o arrasto de canto e a largura/altura (que contam com
 * `points[0]` em cima à esquerda) puxariam o canto errado — e, pior,
 * `rectFromCorners` devolve a ordem padrão, o que trocaria as paredes de lado.
 * `null` = não é retângulo reto, ou a volta é anti-horária (arquivo feito à
 * mão): não há o que acertar com uma rotação de índices.
 */
export function rectCornerShift(points: readonly RegionPoint[]): number | null {
  if (!isAxisAlignedRect(points)) return null
  let shift = 0
  for (let i = 1; i < 4; i += 1) {
    if (points[i].x + points[i].y < points[shift].x + points[shift].y) shift = i
  }
  const topLeft = points[shift]
  const next = points[(shift + 1) % 4]
  // Sentido horário na tela: do canto de cima à esquerda, o seguinte fica à DIREITA, na mesma altura.
  const clockwise = Math.abs(next.y - topLeft.y) <= FOLGA_DE_ALINHAMENTO && next.x > topLeft.x
  return clockwise ? shift : null
}

/** Largura/altura atuais de uma Sala retangular, derivadas dos 4 vértices —
 *  para exibir nos campos numéricos de `RoomControls`. `points` fora do
 *  formato de 4 vértices devolve `{ width: 0, height: 0 }`. */
export function roomDimensions(points: RegionPoint[]): { width: number; height: number } {
  if (points.length !== 4) return { width: 0, height: 0 }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
}

/**
 * Hit-test da alça de canto de Sala retangular — usado no pointerdown da
 * ferramenta Selecionar (com a Sala já selecionada) pra decidir se o clique
 * começou um arrasto de resize em vez de mover a seleção. Mesmo padrão de
 * `findLightRadiusHandleAt` (`pixi/drawEditHandles.ts`): função pura, sem
 * import de `pixi.js`, usada tanto pelo hit-test do PixiCanvas quanto (via
 * `drawRoomHandles`) pelo desenho.
 */
export function findRoomCornerAt(points: RegionPoint[], point: Point, tolerance = ROOM_CORNER_HIT_TOLERANCE): RoomCorner | null {
  if (points.length !== 4) return null

  const reach = cornerHitTolerance(points, tolerance)
  // O canto MAIS PRÓXIMO, não o primeiro dentro do raio: com tolerância
  // generosa dois cantos vizinhos podem cobrir o mesmo ponto, e "o primeiro
  // da lista" faria a sala esticar pelo lado oposto ao que a mão apontou.
  let best: RoomCorner | null = null
  let bestDistance = Infinity
  for (let i = 0; i < 4; i += 1) {
    const corner = points[i]
    const distance = Math.hypot(point.x - corner.x, point.y - corner.y)
    if (distance <= reach && distance < bestDistance) {
      bestDistance = distance
      // `i as RoomCorner`: o laço vai de 0 a 3 sobre um array de 4 vértices
      // (garantido pelo `points.length !== 4` acima) — a aritmética prova o
      // intervalo, o TS não infere literal de índice de `for`. Mesmo cast que
      // a versão anterior desta função já usava, pela mesma razão.
      best = i as RoomCorner
    }
  }
  return best
}

/** Tolerância efetiva: a pedida, encolhida em sala pequena para que duas alças
 *  do mesmo lado nunca se sobreponham (ver `CORNER_TOLERANCE_MAX_SIDE_RATIO`). */
function cornerHitTolerance(points: RegionPoint[], tolerance: number): number {
  const { width, height } = roomDimensions(points)
  const smallestSide = Math.min(width, height)
  if (smallestSide <= 0) return tolerance
  return Math.min(tolerance, smallestSide * CORNER_TOLERANCE_MAX_SIDE_RATIO)
}
