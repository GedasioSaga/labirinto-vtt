/**
 * CAIXAS DO RECORTE: a caixa envolvente de anel, sala e zona, e as perguntas rápidas que ela responde (dentro, encosta, alcança).
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { Region, RegionPoint } from '../../types/map'
import type { PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { NESTING_TOLERANCE } from '../roomNesting'
import { cacheDoRecorte, porReferencia } from '../cacheDoRecorte'
import { dentroDoAnel, dentroOuNaBorda, naBordaDoPoligono } from '../faixasDoPoligono'

/** Folga da caixa envolvente do anel de visão, em px de mundo; muito acima do erro de arredondamento. */
const BBOX_SLACK = 1e-3

/**
 * Quanto a amostra do anel de visão precisa estar DENTRO do cômodo, em px de
 * mundo, para contar como "olhou para dentro". O anel de quem está na sala ao
 * lado encosta na parede comum — em cima da borda do cômodo vizinho, com o
 * erro de arredondamento da intersecção —, e isso não é ver o vizinho.
 */
const SEEN_INSIDE_DEPTH = 2

/** Forma fechada com a caixa pronta: Sala, desenho com área, área de paredes. */
export interface BoxedShape extends Box {
  points: readonly RegionPoint[]
}

export interface BoxedRoom extends BoxedShape {
  id: string
  points: RegionPoint[]
}

export function boxRooms(regions: readonly Region[]): BoxedRoom[] {
  return regions.flatMap((r) => {
    const box = boxOf(r.points)
    return box === null ? [] : [{ id: r.id, points: r.points, ...box }]
  })
}

/** Ponto ESTRITAMENTE dentro do cômodo: em cima da parede (com `depth` de folga) ainda é fora. */
export function inRoomStrictly(room: BoxedShape, p: RegionPoint, depth: number = NESTING_TOLERANCE): boolean {
  return (
    p.x >= room.minX &&
    p.x <= room.maxX &&
    p.y >= room.minY &&
    p.y <= room.maxY &&
    dentroOuNaBorda(p, room.points) &&
    !naBordaDoPoligono(p, room.points, depth)
  )
}

/** Ponto dentro da Sala OU em cima da parede dela (a folga de `pointInPolygonInclusive`): na dúvida, é da Sala de dentro. */
export function inRoomInclusive(room: BoxedRoom, p: RegionPoint): boolean {
  return (
    p.x >= room.minX - NESTING_TOLERANCE &&
    p.x <= room.maxX + NESTING_TOLERANCE &&
    p.y >= room.minY - NESTING_TOLERANCE &&
    p.y <= room.maxY + NESTING_TOLERANCE &&
    dentroOuNaBorda(p, room.points)
  )
}

/**
 * Algum vértice do anel de visão, ou o meio de alguma aresta dele, cai DENTRO
 * do cômodo. O meio da aresta é o que pega a porta: o cone que entra pela
 * porta pode ter todos os vértices EM CIMA das paredes do corredor (batente e
 * parede do fundo), mas a aresta entre eles atravessa o corredor por dentro.
 */
export function ringReachesInto(ring: readonly RegionPoint[], room: BoxedShape, counts: (p: RegionPoint) => boolean): boolean {
  const n = ring.length
  for (let i = 0; i < n; i += 1) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    if (inRoomStrictly(room, a, SEEN_INSIDE_DEPTH) && counts(a)) return true
    if (inRoomStrictly(room, mid, SEEN_INSIDE_DEPTH) && counts(mid)) return true
  }
  return false
}

/**
 * Sala de teto FECHADO para este jogador, com a caixa envolvente pronta.
 *
 * A folga da caixa é `NESTING_TOLERANCE` (e não `BBOX_SLACK`) porque o teste de
 * dentro é `pointInPolygonInclusive`, que aceita ponto na borda com essa mesma
 * folga: caixa mais apertada que o predicado recusaria antes de perguntar.
 */
export interface ClosedRoof extends Box {
  id: string
  points: RegionPoint[]
  /** Geometria que não dá para julgar: bloqueia pela caixa e NUNCA abre. */
  broken: boolean
  /** É um corpo deste prédio de monumento (P57), e não uma sala: abre quando ela está em qualquer corpo dele. */
  predio?: PredioDaObra
}

export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function boxOf(points: readonly RegionPoint[]): Box | null {
  if (points.length === 0) return null
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

/** Caixa de cada lista de pontos, por referência (a lista do mapa é imutável). Só leitura. */
const boxByPoints = new WeakMap<readonly RegionPoint[], Box | null>()
const keptBoxOf = (points: readonly RegionPoint[]): Box | null => porReferencia(boxByPoints, points, () => boxOf(points))

/** A caixa dos pontos encosta na caixa de alguma das `boxes`? Fora disso nenhum ponto está em nenhuma delas. */
export function boxTouchesAny(points: readonly RegionPoint[], boxes: readonly Box[]): boolean {
  if (boxes.length === 0) return false
  // Sem o cache (teste de igualdade), o caminho antigo: ponto a ponto.
  if (!cacheDoRecorte.ligado) return true
  const box = keptBoxOf(points)
  return box !== null && boxes.some((b) => box.maxX >= b.minX && box.minX <= b.maxX && box.maxY >= b.minY && box.minY <= b.maxY)
}

/** Lado do bloco do índice de zonas ocultas, em px de mundo (8 casas de 64). */
export const ZONE_BUCKET = 512
/** Chave numérica do bloco (bx, by), com folga para coordenada negativa. */
export const zoneBucketKey = (bx: number, by: number): number => (bx + 32768) * 65536 + (by + 32768)
/** Zona que cobre mais blocos que isto fica fora do índice (testada sempre). */
export const ZONE_BUCKET_MAX = 4096
/** Índice de bloco além disto, para qualquer lado, não cabe na chave (`zoneBucketKey`). */
const BLOCO_MAX = 30000
const SEM_ITENS: readonly never[] = []

/**
 * ÍNDICE POR BLOCO (0.6.39): os `itens` cuja caixa pode conter o ponto, na ordem original. O recorte pergunta o teto de
 * dezenas de milhares de pontos a cada passo da ficha, e quase todos estão longe de todo prédio. Quem chama ainda
 * confere cada um da lista (o bloco só descarta os de longe). Nasce e morre com o recorte: nada fica guardado.
 * Caixa que não cabe no índice (sem fim, longe ou grande demais): a lista inteira, sempre.
 */
export function porBloco<T extends Box>(itens: readonly T[]): (p: RegionPoint) => readonly T[] {
  // Sem o cache (teste de igualdade), o caminho antigo: item a item.
  if (itens.length <= 1 || !cacheDoRecorte.ligado) return () => itens
  const blocos = new Map<number, T[]>()
  for (const item of itens) {
    const bx0 = Math.floor(item.minX / ZONE_BUCKET)
    const bx1 = Math.floor(item.maxX / ZONE_BUCKET)
    const by0 = Math.floor(item.minY / ZONE_BUCKET)
    const by1 = Math.floor(item.maxY / ZONE_BUCKET)
    const cabe = [bx0, bx1, by0, by1].every((b) => Math.abs(b) <= BLOCO_MAX) && (bx1 - bx0 + 1) * (by1 - by0 + 1) <= ZONE_BUCKET_MAX
    if (!cabe) return () => itens
    for (let bx = bx0; bx <= bx1; bx += 1) {
      for (let by = by0; by <= by1; by += 1) {
        const chave = zoneBucketKey(bx, by)
        const bloco = blocos.get(chave)
        if (bloco === undefined) blocos.set(chave, [item])
        else bloco.push(item)
      }
    }
  }
  return (p) => blocos.get(zoneBucketKey(Math.floor(p.x / ZONE_BUCKET), Math.floor(p.y / ZONE_BUCKET))) ?? SEM_ITENS
}

export interface BoxedRing extends Box {
  ring: RegionPoint[]
}

/**
 * Invariante de performance: anel de visão tem ~mil vértices e é testado para
 * cada entidade. Ponto fora da caixa envolvente (com folga para o
 * arredondamento da intersecção do pointInRing) nunca está dentro do anel,
 * então a caixa descarta a maioria sem mudar o resultado. Quem passa por ela lê
 * só as arestas na altura dele (`lib/faixasDoPoligono.ts`).
 */
export function boxRings(rings: readonly RegionPoint[][]): BoxedRing[] {
  return rings.flatMap((ring) => {
    const box = ring.length >= 3 ? boxOf(ring) : null
    if (box === null) return []
    return [{ ring, minX: box.minX - BBOX_SLACK, minY: box.minY - BBOX_SLACK, maxX: box.maxX + BBOX_SLACK, maxY: box.maxY + BBOX_SLACK }]
  })
}

export function inAnyRing(boxed: readonly BoxedRing[], point: RegionPoint): boolean {
  return boxed.some((b) => point.x >= b.minX && point.x <= b.maxX && point.y >= b.minY && point.y <= b.maxY && dentroDoAnel(point, b.ring))
}

/**
 * As `amostras` dentro de algum anel, pela regra par-ímpar de `pointInRing` (a mesma conta, logo a mesma resposta),
 * numa passada só pelas arestas de cada anel para todas elas: a aresta inteira acima ou abaixo da faixa de altura das
 * amostras não cruza a linha de nenhuma e sai com duas comparações. Perguntar amostra a amostra relia o anel de visão
 * (milhares de vértices numa mata que tapa) nove vezes por carimbo: medido em 16/11/2026 com 2.000 árvores que tapam,
 * o recorte ia de ~5 ms (sem mandar nenhuma) a ~30 ms; em lote, ~10 a 15 ms (mandando as que ele vê).
 */
export function amostrasNosAneis(amostras: readonly RegionPoint[], aneis: readonly BoxedRing[]): RegionPoint[] {
  const caixa = boxOf(amostras)
  if (caixa === null) return []
  const dentro = amostras.map(() => false)
  const paridade = amostras.map(() => false)
  for (const b of aneis) {
    if (caixa.maxX < b.minX || caixa.minX > b.maxX || caixa.maxY < b.minY || caixa.minY > b.maxY) continue
    paridade.fill(false)
    const anel = b.ring
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
      const a = anel[j]
      const d = anel[i]
      if ((a.y > caixa.maxY && d.y > caixa.maxY) || (a.y < caixa.minY && d.y < caixa.minY)) continue
      for (let k = 0; k < amostras.length; k += 1) {
        const p = amostras[k]
        if (a.y > p.y !== d.y > p.y && p.x < ((d.x - a.x) * (p.y - a.y)) / (d.y - a.y) + a.x) paridade[k] = !paridade[k]
      }
    }
    paridade.forEach((dentroDeste, k) => {
      if (dentroDeste) dentro[k] = true
    })
  }
  return amostras.filter((_, k) => dentro[k])
}
