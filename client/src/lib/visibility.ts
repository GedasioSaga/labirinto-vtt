import type { FloorPiece, MapData, RegionPoint, Wall } from '../types/map'
import { isDoorPassable } from './collision'
import { buildFloorOutline } from './floorContour'
import { mesmaGeometriaDoChao } from './floorGeometry'
import { chaoQueLimita } from './offFloor'
import { construcoesQueTapam } from './obstaculosDeObjeto'
import { trechosDosCarimbosQueTapam } from './carimbosQueBarram'
import { trechosDaRocha } from '../regras/caverna/paredes'
import { trechosDoRelevo } from '../regras/relevo/dePe'
import { trechosDasCasas } from '../regras/cidade/paredes'
import { simplifyRing } from './refineFloor'
import { distanciaAoTrecho, MIN_HIT_DISTANCE, PARALLEL_EPSILON, trechoSegura, type Olho, type QuemAtravessa, type Segment } from './linhaDeVisao'

// A parte pura (o tipo do trecho e a linha de visão) mora em `linhaDeVisao.ts`, que o Worker alcança;
// os importadores antigos seguem lendo daqui.
export { hasLineOfSight, type Segment } from './linhaDeVisao'

/**
 * Polígono de visão (modo jogador): varredura angular clássica. Um raio é
 * lançado para cada extremidade de segmento no alcance e ligeiramente antes/depois dela
 * (para "escorregar" pela quina e achar o que está atrás), mais raios
 * uniformes que desenham o círculo de alcance. Cada raio para no segmento
 * mais próximo ou no raio de visão, o que vier antes.
 */

/** Desvio angular dos raios auxiliares em volta de cada extremidade, em radianos. */
const ENDPOINT_ANGLE_OFFSET = 1e-4
/** Raios uniformes que aproximam o arco do círculo de alcance. */
const CIRCLE_RAYS = 64
/** Desvio máximo da simplificação do contorno do chão, em px de mundo. */
const FLOOR_SIMPLIFY_TOLERANCE = 1.0


const TWO_PI = Math.PI * 2
/**
 * Folga do arco angular de cada segmento. Só amplia o conjunto de raios
 * testados (nunca muda o resultado); cobre o erro de ponto flutuante do
 * atan2 e do teste u ∈ [0, 1] na quina, que fica ordens abaixo disto
 * enquanto a distância origem-segmento passar de NEAR_ORIGIN_DISTANCE.
 */
const SPAN_MARGIN = 1e-6
/** O raio que vai bem na ponta acerta o segmento, mesmo com o erro do último dígito: sem isto ele escapava pela quina fechada. */
const FOLGA_DA_QUINA = 1e-9
/** Segmento colado na origem subtende arco mal-condicionado: testa contra todos os raios. */
const NEAR_ORIGIN_DISTANCE = 1e-3
/** Arco acima disto (quase π) tem sinal instável: também testa contra todos os raios. */
const MAX_TRUSTED_SPAN = 3

/** Primeiro índice de `sorted` com valor >= `value`. */
function lowerBound(sorted: Float64Array, length: number, value: number): number {
  let lo = 0
  let hi = length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sorted[mid] < value) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * Invariante de performance: em vez de lançar cada raio contra todos os
 * segmentos (O(raios × segmentos)), cada segmento é testado só contra os raios
 * dentro do arco angular que ele cobre visto da origem. Um raio que acerta o
 * segmento com t > 0 necessariamente aponta para dentro desse arco, então a
 * poda é conservadora. A conta de intersecção é a mesma da varredura ingênua
 * e o mínimo não depende da ordem dos testes: o polígono sai idêntico.
 * `quem`: quem é luz passa 'luz' (a janela por distância só segura o olho).
 */
export function computeVisibility(origin: Olho, segments: Segment[], radius: number, quem: QuemAtravessa = 'olho'): RegionPoint[] {
  if (radius <= 0) return []
  const ox = origin.x
  const oy = origin.y

  // Segmentos próximos empacotados em arrays tipados: x1, y1, ex, ey.
  const segData = new Float64Array(segments.length * 4)
  const spanLo = new Float64Array(segments.length)
  const spanHi = new Float64Array(segments.length)
  const angles = new Float64Array(CIRCLE_RAYS + segments.length * 6)
  let rayCount = 0
  for (let i = 0; i < CIRCLE_RAYS; i += 1) angles[rayCount++] = (i / CIRCLE_RAYS) * Math.PI * 2 - Math.PI

  let nearCount = 0
  for (const s of segments) {
    // Segmento inteiro fora do alcance nunca corta um raio antes de `radius`.
    const distance = distanciaAoTrecho(ox, oy, s)
    if (!(distance <= radius)) continue
    if (!trechoSegura(s, distance, quem, origin)) continue
    const a1 = Math.atan2(s.y1 - oy, s.x1 - ox)
    const a2 = Math.atan2(s.y2 - oy, s.x2 - ox)
    // A ponta além do alcance não faz quina no que se vê: o anel só acompanha o que está dentro dele.
    if (Math.hypot(s.x1 - ox, s.y1 - oy) <= radius) {
      angles[rayCount++] = a1 - ENDPOINT_ANGLE_OFFSET
      angles[rayCount++] = a1
      angles[rayCount++] = a1 + ENDPOINT_ANGLE_OFFSET
    }
    if (Math.hypot(s.x2 - ox, s.y2 - oy) <= radius) {
      angles[rayCount++] = a2 - ENDPOINT_ANGLE_OFFSET
      angles[rayCount++] = a2
      angles[rayCount++] = a2 + ENDPOINT_ANGLE_OFFSET
    }

    const base = nearCount * 4
    segData[base] = s.x1
    segData[base + 1] = s.y1
    segData[base + 2] = s.x2 - s.x1
    segData[base + 3] = s.y2 - s.y1

    let delta = a2 - a1
    if (delta > Math.PI) delta -= TWO_PI
    else if (delta < -Math.PI) delta += TWO_PI
    if (distance < NEAR_ORIGIN_DISTANCE || Math.abs(delta) > MAX_TRUSTED_SPAN) {
      spanLo[nearCount] = Number.NEGATIVE_INFINITY
      spanHi[nearCount] = Number.POSITIVE_INFINITY
    } else {
      const lo = delta >= 0 ? a1 : a1 + delta
      spanLo[nearCount] = lo - SPAN_MARGIN
      spanHi[nearCount] = lo + Math.abs(delta) + SPAN_MARGIN
    }
    nearCount += 1
  }

  const sorted = angles.subarray(0, rayCount).sort()
  const dirX = new Float64Array(rayCount)
  const dirY = new Float64Array(rayCount)
  const nearest = new Float64Array(rayCount).fill(radius)
  for (let r = 0; r < rayCount; r += 1) {
    dirX[r] = Math.cos(sorted[r])
    dirY[r] = Math.sin(sorted[r])
  }
  const minAngle = sorted[0]
  const maxAngle = sorted[rayCount - 1]

  for (let j = 0; j < nearCount; j += 1) {
    const base = j * 4
    const sx = segData[base]
    const sy = segData[base + 1]
    const ex = segData[base + 2]
    const ey = segData[base + 3]
    const wx = sx - ox
    const wy = sy - oy
    const tNumerator = wx * ey - wy * ex
    const lo = spanLo[j]
    const hi = spanHi[j]
    // Ângulos vão de -π-offset a π+offset: o arco é procurado também deslocado de ±2π.
    for (let shift = -TWO_PI; shift <= TWO_PI; shift += TWO_PI) {
      const from = lo + shift
      const to = hi + shift
      if (to < minAngle || from > maxAngle) continue
      for (let r = from === Number.NEGATIVE_INFINITY ? 0 : lowerBound(sorted, rayCount, from); r < rayCount && sorted[r] <= to; r += 1) {
        const dx = dirX[r]
        const dy = dirY[r]
        const denom = dx * ey - dy * ex
        if (Math.abs(denom) < PARALLEL_EPSILON) continue
        const t = tNumerator / denom
        if (t < MIN_HIT_DISTANCE || t >= nearest[r]) continue
        const u = (wx * dy - wy * dx) / denom
        if (u >= -FOLGA_DA_QUINA && u <= 1 + FOLGA_DA_QUINA) nearest[r] = t
      }
      if (from === Number.NEGATIVE_INFINITY) break // arco total: já cobriu todos os raios
    }
  }

  const polygon: RegionPoint[] = new Array(rayCount)
  for (let r = 0; r < rayCount; r += 1) {
    polygon[r] = { x: ox + dirX[r] * nearest[r], y: oy + dirY[r] * nearest[r] }
  }
  return comRocha.has(segments) ? soAsQuinas(polygon, origin, radius) : polygon
}

/** As listas de obstáculos com beira de caverna: a rocha tem centenas de trechos, e o anel sai só com as quinas do que se vê. */
const comRocha = new WeakSet<readonly Segment[]>()

/** `novos` nasceu de `obstaculos` com mais trechos: vale para ele o mesmo anel de quinas. */
export function comoOsObstaculos(obstaculos: readonly Segment[], novos: Segment[]): Segment[] {
  if (comRocha.has(obstaculos)) comRocha.add(novos)
  return novos
}

/** Dois pontos mais perto que isto, em px de mundo, são o mesmo. */
const MESMO_PONTO = 1e-6
/** Quanto a volta tem de virar, em radianos, para o ponto ser quina. */
const VIRA = 1e-6
/** Folga para dizer que o ponto está no arco do alcance, e num dos raios que o desenham. */
const NO_ARCO = 1e-7

/** O mesmo anel, sem os pontos do meio de cada reta e sem os que o arco não precisa: menos vértice para tudo o que o lê. */
function soAsQuinas(anel: readonly RegionPoint[], { x: ox, y: oy }: RegionPoint, radius: number): RegionPoint[] {
  const noArco = anel.map((p) => Math.abs(Math.hypot(p.x - ox, p.y - oy) - radius) < NO_ARCO)
  const desenhaOArco = (p: RegionPoint): boolean => {
    const raio = ((Math.atan2(p.y - oy, p.x - ox) + Math.PI) / TWO_PI) * CIRCLE_RAYS
    return Math.abs(raio - Math.round(raio)) < NO_ARCO
  }
  const noMeio = (a: RegionPoint, p: RegionPoint, b: RegionPoint): boolean => {
    const [ux, uy, vx, vy] = [p.x - a.x, p.y - a.y, b.x - p.x, b.y - p.y]
    return ux * vx + uy * vy > 0 && Math.abs(ux * vy - uy * vx) <= VIRA * Math.hypot(ux, uy) * Math.hypot(vx, vy)
  }
  const igual = (a: RegionPoint, b: RegionPoint): boolean => Math.abs(a.x - b.x) < MESMO_PONTO && Math.abs(a.y - b.y) < MESMO_PONTO
  const n = anel.length
  const fica: RegionPoint[] = []
  anel.forEach((p, k) => {
    if (noArco[k] && noArco[(k + n - 1) % n] && noArco[(k + 1) % n] && !desenhaOArco(p)) return
    if (fica.length > 0 && igual(fica[fica.length - 1], p)) return
    while (fica.length > 1 && noMeio(fica[fica.length - 2], fica[fica.length - 1], p)) fica.pop()
    fica.push(p)
  })
  // A volta é fechada: o fim e o começo também são vizinhos.
  while (fica.length > 3 && (igual(fica[fica.length - 1], fica[0]) || noMeio(fica[fica.length - 2], fica[fica.length - 1], fica[0]))) fica.pop()
  while (fica.length > 3 && noMeio(fica[fica.length - 1], fica[0], fica[1])) fica.shift()
  return fica
}

/** Arestas de um anel fechado (o último vértice liga ao primeiro). */
export function ringToSegments(ring: readonly RegionPoint[]): Segment[] {
  const out: Segment[] = []
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    out.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })
  }
  return out
}

/** Contorno do chão é caro (marching squares): cacheado pela referência do array imutável `map.floor`. */
const floorSegmentsCache = new WeakMap<FloorPiece[], Segment[]>()

/** O último chão contornado: trocar só a cor de uma peça cria lista nova com o mesmo desenho. */
let ultimoChao: { floor: FloorPiece[]; segments: Segment[] } | null = null

function floorSegments(floor: FloorPiece[]): Segment[] {
  const cached = floorSegmentsCache.get(floor)
  if (cached) return cached
  if (ultimoChao !== null && mesmaGeometriaDoChao(floor, ultimoChao.floor)) {
    floorSegmentsCache.set(floor, ultimoChao.segments)
    return ultimoChao.segments
  }
  const segments = contornarChaoParaVisao(floor)
  floorSegmentsCache.set(floor, segments)
  ultimoChao = { floor, segments }
  return segments
}

function contornarChaoParaVisao(floor: FloorPiece[]): Segment[] {
  const segments: Segment[] = []
  for (const polygon of buildFloorOutline(floor)) {
    for (const ring of [polygon.outer, ...polygon.holes]) {
      segments.push(...ringToSegments(simplifyRing(ring, FLOOR_SIMPLIFY_TOLERANCE)))
    }
  }
  return segments
}

/**
 * A visão atravessa esta parede? Não bloqueia luz; porta aberta e destrancada;
 * GRADE fechada ou trancada (barras, não tábuas); parede 'Janela' sem porta; ou
 * porta que ESTE jogador está espiando (`peekDoorIds`, só com porta de verdade).
 * Porta secreta nunca: ela é parede até o mestre revelar (`collision.ts`). O
 * passo é outra conta — janela e grade continuam barrando a ficha.
 */
export function wallLetsSightThrough(wall: Wall, peekDoorIds?: ReadonlySet<string>): boolean {
  if (!wall.blocksLight) return true
  const door = wall.door
  if (door === null) return wall.janela === true
  if (door.secret === true) return false
  return isDoorPassable(door) || door.kind === 'gate' || peekDoorIds?.has(wall.id) === true
}

/** Quanto cada pedaço da parede curva passa da ponta, em px: some na tela, e é bem mais que o erro do arredondamento. */
const PASSA_DA_PONTA = 1e-6

/**
 * O pedaço da parede curva um nada mais comprido dos dois lados. O raio que vai direto à emenda de dois pedaços caía, pelo arredondamento, fora
 * dos dois e seguia até a parede de trás; com dezenas de emendas na curva, isso acontecia em uma de cada quinze curvas.
 */
function comAsPontasPassando(w: Segment): Segment {
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) || 1
  const [dx, dy] = [((w.x2 - w.x1) / comprimento) * PASSA_DA_PONTA, ((w.y2 - w.y1) / comprimento) * PASSA_DA_PONTA]
  return { x1: w.x1 - dx, y1: w.y1 - dy, x2: w.x2 + dx, y2: w.y2 + dy }
}

/**
 * Obstáculos de visão: paredes que a visão não atravessa (`wallLetsSightThrough`)
 * + borda do chão. `peekDoorIds`: portas que o jogador desta conta está espiando.
 * A borda do chão só entra na cena de "Fora do Chão" bloqueado (`chaoQueLimita`):
 * na cena livre os obstáculos são os da mesma cena sem nenhuma peça de Chão.
 * `alcance`: até onde quem olha enxerga, só para as casas da cidade (`trechosDasCasas`).
 */
export function visionSegments(map: MapData, peekDoorIds?: ReadonlySet<string>, naoTapam?: ReadonlySet<string>, alcance?: Parameters<typeof trechosDasCasas>[2]): Segment[] {
  const walls = map.walls
    .filter((w) => !wallLetsSightThrough(w, peekDoorIds))
    .map((w) => (w.curva === undefined ? { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 } : comAsPontasPassando(w)))
  // CARIMBO com "Tapa a visão" (Fase 2): a pegada segura o olhar; sem nenhum, nada entra.
  // CASA LEVE do bairro (`regras/cidade/paredes.ts`): segura como parede; a que contém quem olha vem em `naoTapam`.
  // ROCHA da caverna (`regras/caverna/paredes.ts`): segura sempre, até de quem está dentro dela.
  // BEIRA DO RELEVO (`regras/relevo/dePe.ts`): segura só quem tem os olhos mais baixos que ela.
  const rocha = [...trechosDaRocha(map), ...trechosDoRelevo(map)]
  const todos = [...walls, ...floorSegments(chaoQueLimita(map)), ...segmentosDasConstrucoes(map, naoTapam), ...trechosDosCarimbosQueTapam(map.carimbos), ...trechosDasCasas(map, naoTapam, alcance), ...rocha]
  if (rocha.length > 0) comRocha.add(todos)
  return todos
}

/**
 * CONSTRUÇÃO QUE TAPA A VISÃO (12/11/2026, `lib/obstaculosDeObjeto.ts`): a PORTA ÚNICA por onde a chave "Tapa a
 * visão" entra no motor. Toda conta de olhar (a visão da autoridade e a enviada, a luz, o guarda NPC, a "Visão" da
 * batalha) passa por `visionSegments`, e as duas visões do recorte recebem a MESMA lista de objetos (o recorte tira
 * antes o que o jogador não recebe: camada, zona oculta, sala secreta). `naoTapam`: as que contêm quem olha.
 */
function segmentosDasConstrucoes(map: MapData, naoTapam: ReadonlySet<string> | undefined): Segment[] {
  const tapam = construcoesQueTapam(map.props, map.grid)
  if (tapam.length === 0) return []
  return tapam.flatMap((c) => (naoTapam?.has(c.prop.id) === true ? [] : c.trechos.map((t) => ({ x1: t.x1, y1: t.y1, x2: t.x2, y2: t.y2 }))))
}
