/**
 * A FORMA QUE SÓ ENTRA NA ZONA OCULTA, cortada na borda dela (0.6.39, portado da branch de 27/09/2026): o corredor, o
 * nicho ou a ponta do círculo que termina lá dentro desenharia para o jogador onde o segredo está. A forma que CONTÉM a
 * zona, ou que só continua reta por ela, sai inteira. Quem chama é o pré-corte (`zonaComoChao.ts`).
 */
import type { Drawing, FloorPiece, MapData, RegionPoint } from '../../types/map'
import { type Box, boxOf } from './caixas'
import { activeConcealRings } from './salaSecreta'
import { extractFloorRings, marchingSquares, pointInRing, sampleFloorGrid, signedArea } from '../floorContour'
import { compileFloor, pieceBounds } from '../floorSdf'
import { simplifyRing } from '../refineFloor'
import { pointOnPolygonBorder } from '../roomNesting'
import { idOpaco } from './idOpaco'

/**
 * Folga, em px de mundo, da borda da zona oculta. Ponto a menos disto da borda
 * não conta como DENTRO: a Sala desenhada encostada na zona (a zona no canto
 * do quarto, com a parede em comum) a CONTÉM, não entra nela.
 */
const ZONE_BORDER_SLACK = 2
/** Lados do polígono que aproxima círculo e elipse: a flecha fica abaixo de `ZONE_BORDER_SLACK` até raio ~400. */
const ELLIPSE_SIDES = 32
/**
 * Desvio mínimo, em px de mundo, que o trecho do contorno dentro da zona pode
 * ter da CONTINUAÇÃO do contorno de fora (reta ou canto). Abaixo disso o
 * trecho de dentro não mostra nada que a parte de fora já não mostre.
 */
const ZONE_CONTINUATION_TOLERANCE = 4
/**
 * O mesmo desvio, em fração da corda entrada→saída: o arco de uma sala redonda
 * larga passa (a flecha de um arco é corda²/8R), a ponta do círculo que entra
 * na zona não.
 */
const ZONE_CONTINUATION_CHORD_FRACTION = 0.1
/**
 * Ângulo mínimo do canto que conta como continuação: canto de sala (90°, ou
 * 60° do triângulo equilátero) passa; espinho estreito que fura a zona, não —
 * ele é uma passagem desenhada com duas arestas.
 */
const ZONE_MIN_CORNER_ANGLE = Math.PI / 4
/** Seno abaixo do qual as arestas de entrada e de saída são paralelas: não há canto, só reta. */
const PARALLEL_SINE = 0.05
/** Quanto vira, de uma aresta para a seguinte, o contorno redondo feito de arestas curtas: ele não aponta para canto nenhum. */
const VIRADA_DO_ARCO = { min: Math.PI / 60, max: (Math.PI * 7) / 36 }
/** Aresta mínima, em px de mundo, para a borda com ruído do Chão apontar um canto: a do ruído é mais curta. */
const ARESTA_DO_CHAO = 48
/** Partes de px do canto deduzido: o do desenho, em número redondo, tem de sair o mesmo número. */
const PARTES_DO_CANTO = 1e6
/** Passo mínimo, em px de mundo, da grade do chão amostrada em volta da zona. */
const ZONE_FLOOR_STEP = 2
/** Teto de colunas (e de linhas) dessa grade: zona enorme ganha passo maior, não amostra sem fim. */
const ZONE_FLOOR_MAX_CELLS = 160
/** Margem da grade em volta da zona, em passos: a moldura artificial do contorno fica fora da zona. */
const ZONE_FLOOR_MARGIN_STEPS = 4
/** Desvio da simplificação do contorno do chão (mesmo valor de `lib/visibility.ts`). */
const ZONE_FLOOR_SIMPLIFY = 1

/** Zona oculta ativa com a caixa EXATA. */
export interface ZoneProbe extends Box {
  ring: RegionPoint[]
}

function strictlyInZone(point: RegionPoint, ring: RegionPoint[]): boolean {
  return pointInRing(point, ring) && !pointOnPolygonBorder(point, ring, ZONE_BORDER_SLACK)
}

export function zoneProbes(rings: readonly RegionPoint[][]): ZoneProbe[] {
  return rings.flatMap((ring) => {
    const box = ring.length >= 3 ? boxOf(ring) : null
    return box === null ? [] : [{ ring, ...box }]
  })
}

function boxesOverlap(a: Box, b: ZoneProbe): boolean {
  return a.maxX >= b.minX && a.minX <= b.maxX && a.maxY >= b.minY && a.minY <= b.maxY
}

/** Pedaço de uma aresta do contorno entre dois cortes com a borda da zona: todo dentro ou todo fora. */
interface OutlinePiece {
  from: RegionPoint
  to: RegionPoint
  inside: boolean
  edge: number
}

/**
 * Trecho do contorno que corre ESTRITAMENTE dentro da zona: de `points[0]`
 * (onde entra) até o último ponto (onde sai), com os vértices de dentro no
 * meio. `deFora` é o caminho que o lado de fora diz entre os dois: o canto
 * onde as duas paredes de fora se encontram ou, sem canto, a corda.
 */
interface ZoneRun {
  points: RegionPoint[]
  deFora: RegionPoint[]
}

/**
 * Corta cada aresta onde ela cruza a borda da zona: cada pedaço entre dois
 * cortes está todo dentro ou todo fora, então o meio dele responde pelo pedaço
 * inteiro. Trecho que corre em cima da borda (parede em comum) conta como fora.
 */
function splitOutlineAtZone(outline: readonly RegionPoint[], ring: RegionPoint[]): OutlinePiece[] {
  const pieces: OutlinePiece[] = []
  outline.forEach((a, edge) => {
    const b = outline[(edge + 1) % outline.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const cuts = [0, 1]
    for (let i = 0; i < ring.length; i += 1) {
      const c = ring[i]
      const d = ring[(i + 1) % ring.length]
      const ex = d.x - c.x
      const ey = d.y - c.y
      const den = dx * ey - dy * ex
      if (den === 0) continue // paralelo: o corte, se houver, vem das arestas vizinhas
      const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / den
      const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / den
      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t)
    }
    cuts.sort((p, q) => p - q)
    const at = (t: number): RegionPoint => ({ x: a.x + dx * t, y: a.y + dy * t })
    for (let i = 0; i + 1 < cuts.length; i += 1) {
      if (cuts[i + 1] <= cuts[i]) continue
      pieces.push({ from: at(cuts[i]), to: at(cuts[i + 1]), inside: strictlyInZone(at((cuts[i] + cuts[i + 1]) / 2), ring), edge })
    }
  })
  return pieces
}

/** Trechos do contorno dentro da zona; `null` quando o contorno inteiro está lá dentro. */
function zoneRuns(outline: readonly RegionPoint[], ring: RegionPoint[]): ZoneRun[] | null {
  const pieces = splitOutlineAtZone(outline, ring)
  const firstOutside = pieces.findIndex((p) => !p.inside)
  if (firstOutside < 0) return pieces.length > 0 ? null : []
  const runs: ZoneRun[] = []
  let antes = pieces[firstOutside]
  let current: OutlinePiece[] = []
  // Começa logo depois de um pedaço de fora e termina nele: todo trecho de dentro fecha no laço.
  for (let k = 1; k <= pieces.length; k += 1) {
    const piece = pieces[(firstOutside + k) % pieces.length]
    if (piece.inside) {
      current.push(piece)
      continue
    }
    if (current.length > 0) runs.push(runBetween(outline, ring, antes, current, piece))
    antes = piece
    current = []
  }
  return runs
}

/** O trecho de dentro entre dois pedaços de fora. */
function runBetween(outline: readonly RegionPoint[], ring: RegionPoint[], antes: OutlinePiece, inside: readonly OutlinePiece[], depois: OutlinePiece, arestaMinima = 0): ZoneRun {
  const points = [inside[0].from, ...inside.map((p) => p.to)]
  const [entra, sai] = [points[0], points[points.length - 1]]
  const canto = cantoDeFora(outline, ring, antes.edge, depois.edge, entra, sai, arestaMinima)
  return { points, deFora: canto === null ? [entra, sai] : [entra, canto, sai] }
}

/** O contorno e a zona: não entra nela, entra e sai, ou está inteiro lá dentro. Aqui o trecho que só continua reto também conta. */
export function contornoNaZona(outline: readonly RegionPoint[], ring: RegionPoint[]): 'fora' | 'cruza' | 'dentro' {
  const runs = zoneRuns(outline, ring)
  if (runs === null) return 'dentro'
  return runs.length === 0 ? 'fora' : 'cruza'
}

/** O contorno passa por dentro da zona, a mais de `folga` da beira dela: não é a forma que só encosta. */
export function passaPorDentro(outline: readonly RegionPoint[], zones: readonly ZoneProbe[], folga: number): boolean {
  const box = zones.length === 0 ? null : boxOf(outline)
  if (box === null) return false
  return zones.some((zone) => {
    if (!boxesOverlap(box, zone)) return false
    const noFundo = (p: RegionPoint): boolean => zone.ring.every((a, i) => distanceToSegment(p, a, zone.ring[(i + 1) % zone.ring.length]) > folga)
    return (zoneRuns(outline, zone.ring) ?? []).some(({ points }) => points.some((p, i) => noFundo(p) || (i > 0 && noFundo({ x: (p.x + points[i - 1].x) / 2, y: (p.y + points[i - 1].y) / 2 }))))
  })
}

function distanceToSegment(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

/** O vetor da aresta `edge` do contorno; o número dá a volta no anel. */
function arestaDe(outline: readonly RegionPoint[], edge: number): RegionPoint {
  const n = outline.length
  const a = outline[((edge % n) + n) % n]
  const b = outline[(((edge + 1) % n) + n) % n]
  return { x: b.x - a.x, y: b.y - a.y }
}

/** A aresta de fora é parte de uma borda redonda: as duas seguintes, para longe da zona (`passo`), viram um pouco e para o mesmo lado. */
function naBordaRedonda(outline: readonly RegionPoint[], edge: number, passo: 1 | -1): boolean {
  const [a, b, c] = [0, 1, 2].map((k) => arestaDe(outline, edge + k * passo))
  const vira = (p: RegionPoint, q: RegionPoint): number => Math.atan2(p.x * q.y - p.y * q.x, p.x * q.x + p.y * q.y)
  const [primeira, segunda] = [vira(a, b), vira(b, c)]
  const pouco = (v: number): boolean => Math.abs(v) >= VIRADA_DO_ARCO.min && Math.abs(v) <= VIRADA_DO_ARCO.max
  return pouco(primeira) && pouco(segunda) && primeira > 0 === segunda > 0
}

/**
 * Canto onde as duas arestas de FORA, a de antes da entrada e a de depois da
 * saída, se encontram dentro da zona — o que o jogador deduz vendo as duas
 * paredes. `null` quando não há canto a deduzir: são paralelas, o ângulo é de
 * espinho, a borda é redonda, ou elas se encontram fora da zona. Só o lado de
 * fora decide: o contorno que tem o canto e o que muda lá dentro saem iguais.
 */
function cantoDeFora(outline: readonly RegionPoint[], ring: RegionPoint[], antes: number, depois: number, entra: RegionPoint, sai: RegionPoint, arestaMinima: number): RegionPoint | null {
  const [d1, d2] = [arestaDe(outline, antes), arestaDe(outline, depois)]
  const [l1, l2] = [Math.hypot(d1.x, d1.y), Math.hypot(d2.x, d2.y)]
  if (l1 * l2 === 0 || Math.min(l1, l2) < arestaMinima) return null
  const cross = d1.x * d2.y - d1.y * d2.x
  if (Math.abs(cross) / (l1 * l2) < PARALLEL_SINE) return null
  // Ângulo no canto entre "volta pela entrada" (-d1) e "segue pela saída" (d2).
  const angle = Math.acos(Math.max(-1, Math.min(1, -(d1.x * d2.x + d1.y * d2.y) / (l1 * l2))))
  if (angle < ZONE_MIN_CORNER_ANGLE) return null
  const [dx, dy] = [sai.x - entra.x, sai.y - entra.y]
  const daEntrada = (dx * d2.y - dy * d2.x) / cross
  const daSaida = (dx * d1.y - dy * d1.x) / cross
  // O encontro fica adiante da entrada e antes da saída.
  if (daEntrada <= 0 || daSaida >= 0) return null
  if (naBordaRedonda(outline, antes, -1) || naBordaRedonda(outline, depois, 1)) return null
  const redondo = (v: number): number => Math.round(v * PARTES_DO_CANTO) / PARTES_DO_CANTO
  const canto = { x: redondo(entra.x + d1.x * daEntrada), y: redondo(entra.y + d1.y * daEntrada) }
  return pointInRing(canto, ring) || pointOnPolygonBorder(canto, ring, ZONE_BORDER_SLACK) ? canto : null
}

/**
 * O trecho de dentro da zona é só a continuação do contorno de fora: a parede
 * que segue reta (ou quase: arco largo, borda com ruído) de um lado da zona ao
 * outro, ou o canto do quarto onde as duas paredes de fora se encontram. Não
 * mostra nada que o jogador já não veja. `slack` soma a imprecisão de quem
 * gerou o contorno (a grade do chão); `ruidosa`, a borda do Chão, que pode
 * seguir reto mesmo com o ruído de fora apontando um canto.
 */
function runContinuesOutline({ points, deFora }: ZoneRun, slack: number, ruidosa = false): boolean {
  const [entry, exit] = [points[0], points[points.length - 1]]
  const chord = Math.hypot(exit.x - entry.x, exit.y - entry.y)
  const tolerance = Math.max(ZONE_CONTINUATION_TOLERANCE, ZONE_CONTINUATION_CHORD_FRACTION * chord) + slack
  const follows = (path: readonly RegionPoint[]): boolean =>
    points.every((p) => path.some((a, i) => i + 1 < path.length && distanceToSegment(p, a, path[i + 1]) <= tolerance))
  return follows(deFora) || (ruidosa && follows([entry, exit]))
}

/**
 * O contorno mostra, dentro da zona, algo que não é a continuação do que fica
 * fora dela: a passagem ou o nicho que termina lá dentro, a ponta do círculo
 * que entra, o contorno inteiro lá dentro.
 */
function outlineRevealsZone(outline: readonly RegionPoint[], zone: ZoneProbe, slack: number, ruidosa = false): boolean {
  const runs = zoneRuns(outline, zone.ring)
  return runs === null || runs.some((run) => !runContinuesOutline(run, slack, ruidosa))
}

/**
 * As zonas em que a PEÇA DE CHÃO entra escondendo algo. Ela não tem contorno em polígono (borda com ruído, corredor,
 * blocos): o contorno sai de marching squares em volta da zona, com a imprecisão da grade somada à tolerância.
 * `folga`, aqui e nas duas funções de baixo: até quantos px depois do corte a peça só encosta, e vai como é.
 */
export function zonesRevealedByFloor(piece: FloorPiece, probes: readonly ZoneProbe[], folga = 0): ZoneProbe[] {
  if (probes.length === 0) return []
  const box = pieceBounds(piece)
  return probes.filter((z) => {
    if (!boxesOverlap(box, z)) return false
    const { rings, step } = floorOutlinesAroundZone(piece, z)
    return rings.some((ring) => outlineRevealsZone(ring, z, step + folga, true))
  })
}

/** As zonas em que o contorno ENTRA escondendo algo (`outlineRevealsZone`); a caixa descarta antes a que ele nem alcança. */
export function zonesRevealedByOutline(outline: readonly RegionPoint[], probes: readonly ZoneProbe[], folga = 0): ZoneProbe[] {
  const box = probes.length === 0 ? null : boxOf(outline)
  if (box === null) return []
  return probes.filter((z) => boxesOverlap(box, z) && outlineRevealsZone(outline, z, folga))
}

/**
 * Contorno da peça de chão SÓ em volta da zona: marching squares numa janela
 * da caixa da zona com margem, sozinha e como 'add' (o buraco de uma
 * 'subtract' tem a forma dela). A moldura da janela vira aresta artificial,
 * mas fica na margem, fora da zona, e nunca entra na conta.
 */
export function floorOutlinesAroundZone(piece: FloorPiece, zone: ZoneProbe): { rings: RegionPoint[][]; step: number } {
  const step = Math.max(ZONE_FLOOR_STEP, (zone.maxX - zone.minX) / ZONE_FLOOR_MAX_CELLS, (zone.maxY - zone.minY) / ZONE_FLOOR_MAX_CELLS)
  const margin = step * ZONE_FLOOR_MARGIN_STEPS
  const originX = zone.minX - margin
  const originY = zone.minY - margin
  const cols = Math.ceil((zone.maxX - zone.minX + 2 * margin) / step) + 1
  const rows = Math.ceil((zone.maxY - zone.minY + 2 * margin) / step) + 1
  const values = sampleFloorGrid(compileFloor([{ ...piece, op: 'add' }]), originX, originY, cols, rows, step)
  for (let i = 0; i < cols; i += 1) {
    values[i] = 1
    values[(rows - 1) * cols + i] = 1
  }
  for (let j = 0; j < rows; j += 1) {
    values[j * cols] = 1
    values[j * cols + cols - 1] = 1
  }
  const rings = marchingSquares(values, cols, rows, originX, originY, step).map((r) => simplifyRing(r, ZONE_FLOOR_SIMPLIFY))
  return { rings, step }
}

/** Polígono com buracos, como `buildFloorOutline` agrupa. */
interface ClippedPolygon {
  outer: RegionPoint[]
  holes: RegionPoint[][]
}

/**
 * O contorno RECORTADO na borda da zona: cada trecho de dentro que mostra o
 * que a zona esconde (`runContinuesOutline` falso — a passagem, o nicho, a
 * ponta) vira o caminho que o lado de fora diz (`deFora`): o canto das duas
 * paredes de fora ou a CORDA entre o ponto onde o contorno entra na zona e o
 * ponto onde sai. O trecho que é só a parede continuando fica como está.
 *
 * Corda, e não a borda da zona: no corredor que entra pela borda reta os dois
 * são o mesmo corte; no quarto com um nicho dentro da zona, a borda abriria um
 * entalhe na parede exatamente onde está o segredo, e a corda devolve a
 * parede reta. Da forma de dentro não sai nada: nem vértice, nem medida.
 * `null` quando o contorno inteiro está dentro da zona.
 */
function outlineWithoutZoneRuns(outline: readonly RegionPoint[], zone: ZoneProbe, slack: number, cortes: RegionPoint[][], ruidosa: boolean): RegionPoint[] | null {
  const pieces = splitOutlineAtZone(outline, zone.ring)
  const firstOutside = pieces.findIndex((p) => !p.inside)
  if (firstOutside < 0) return pieces.length > 0 ? null : [...outline]
  const out: RegionPoint[] = []
  let antes = pieces[firstOutside]
  let run: OutlinePiece[] = []
  const closeRun = (depois: OutlinePiece): void => {
    if (run.length > 0) {
      const zoneRun = runBetween(outline, zone.ring, antes, run, depois, ruidosa ? ARESTA_DO_CHAO : 0)
      const segue = runContinuesOutline(zoneRun, slack, ruidosa)
      if (!segue) cortes.push(zoneRun.deFora)
      // O último ponto do trecho é o `from` do pedaço de fora seguinte: entra depois.
      out.push(...(segue ? zoneRun.points : zoneRun.deFora).slice(0, -1))
    }
    antes = depois
    run = []
  }
  for (let k = 1; k <= pieces.length; k += 1) {
    const piece = pieces[(firstOutside + k) % pieces.length]
    if (piece.inside) {
      run.push(piece)
      continue
    }
    closeRun(piece)
    out.push(piece.from)
  }
  const distinct = out.filter((p, i) => {
    const prev = out[(i + out.length - 1) % out.length]
    return out.length === 1 || p.x !== prev.x || p.y !== prev.y
  })
  return fromFirstVertex(withoutStraightCuts(distinct, outline), outline)
}

/** O anel começa no mesmo vértice do contorno original: a ordem dos pontos não conta que houve corte. */
function fromFirstVertex(ring: RegionPoint[], outline: readonly RegionPoint[]): RegionPoint[] {
  const lugar = new Map(ring.map((p, i) => [`${p.x},${p.y}`, i]))
  const primeiro = outline.map((p) => lugar.get(`${p.x},${p.y}`)).find((i) => i !== undefined) ?? 0
  return primeiro === 0 ? ring : [...ring.slice(primeiro), ...ring.slice(0, primeiro)]
}

/** Folga (px de mundo) para o ponto de corte contar como em cima da reta entre os vizinhos. */
const CUT_COLLINEAR_EPS = 1e-6

/**
 * Tira do contorno recortado o PONTO DE CORTE (onde ele cruza a borda da
 * zona; não é vértice do contorno original) que fica no meio de uma reta. A
 * corda do nicho e a parede que segue reta pela zona deixavam dois vértices a
 * mais na parede lisa, bem na altura da borda da zona: no pacote, eles diziam
 * onde a zona começa e termina. Vértice do contorno original fica sempre.
 */
function withoutStraightCuts(ring: readonly RegionPoint[], outline: readonly RegionPoint[]): RegionPoint[] {
  const original = new Set(outline.map((p) => `${p.x},${p.y}`))
  const kept = [...ring]
  // Tirar um ponto muda a reta dos vizinhos (inclusive na volta do anel): repete até parar.
  let changed = true
  while (changed && kept.length > 3) {
    changed = false
    for (let i = 0; i < kept.length && kept.length > 3; i += 1) {
      const p = kept[i]
      if (original.has(`${p.x},${p.y}`)) continue
      const prev = kept[(i + kept.length - 1) % kept.length]
      const next = kept[(i + 1) % kept.length]
      if (distanceToSegment(p, prev, next) > CUT_COLLINEAR_EPS) continue
      kept.splice(i, 1)
      i -= 1
      changed = true
    }
  }
  return kept
}

const cortesFeitos = new WeakMap<readonly RegionPoint[], readonly RegionPoint[][]>()

/** Por onde o contorno cortado (`regionOutsideZones`) fecha na zona: de onde entra a onde sai, com o canto no meio quando há um. */
export function cortesDoContorno(points: readonly RegionPoint[]): readonly RegionPoint[][] {
  return cortesFeitos.get(points) ?? []
}

/** O contorno recortado em todas as zonas em que ele entra; `null` se some em alguma. */
function outlineWithoutZones(outline: readonly RegionPoint[], zones: readonly ZoneProbe[], slack: number, ruidosa = false): RegionPoint[] | null {
  let ring: RegionPoint[] | null = [...outline]
  const cortes: RegionPoint[][] = []
  for (const zone of zones) {
    if (ring === null) return null
    ring = outlineWithoutZoneRuns(ring, zone, slack, cortes, ruidosa)
  }
  if (ring === null || ring.length < 3) return null
  cortesFeitos.set(ring, cortes)
  return ring
}

/** Agrupa anéis de marching squares em polígonos com buracos, maior primeiro (a regra de `buildFloorOutline`). */
export function polygonsOfRings(rings: RegionPoint[][]): ClippedPolygon[] {
  if (rings.length === 0) return []
  const withArea = rings.map((ring) => ({ ring, area: signedArea(ring) }))
  const outerSign = Math.sign(withArea.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a)).area)
  const outers = withArea.filter((r) => Math.sign(r.area) === outerSign).sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  const polygons: ClippedPolygon[] = outers.map((o) => ({ outer: o.ring, holes: [] }))
  for (const hole of withArea.filter((r) => Math.sign(r.area) !== outerSign)) {
    let owner = -1
    for (let k = 0; k < outers.length; k += 1) if (pointInRing(hole.ring[0], outers[k].ring)) owner = k
    if (owner >= 0) polygons[owner].holes.push(hole.ring)
  }
  return polygons
}

/**
 * Um anel só para o polígono com buracos: cada buraco entra pela ponte de
 * largura zero entre o par de vértices mais próximo. A peça 'poly' e a Sala
 * têm um anel só, e a regra par-ímpar de `polygonSdf`/`pointInRing` mantém o
 * buraco fora.
 */
export function ringWithHoles(polygon: ClippedPolygon): RegionPoint[] {
  let ring = polygon.outer
  for (const hole of polygon.holes) {
    let best = { i: 0, j: 0, d: Infinity }
    ring.forEach((a, i) =>
      hole.forEach((b, j) => {
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (d < best.d) best = { i, j, d }
      }),
    )
    const around = [...hole.slice(best.j), ...hole.slice(0, best.j), hole[best.j]]
    ring = [...ring.slice(0, best.i + 1), ...around, ring[best.i], ...ring.slice(best.i + 1)]
  }
  return ring
}

/** Chave das zonas de um recorte: o cache só vale para as mesmas zonas, no mesmo lugar. */
function zonesKey(zones: readonly ZoneProbe[]): string {
  return zones.map((z) => z.ring.map((p) => `${p.x},${p.y}`).join(';')).join('|')
}

/** Passo, em px de mundo, do contorno da peça de chão recortada (o padrão de `extractFloorRings`). */
const FLOOR_CLIP_STEP = 2

const floorClipCache = new WeakMap<FloorPiece, { key: string; pieces: FloorPiece[] }>()

/** Sementes das 4 palavras de 32 bits do id da ilha (base FNV, razão áurea, constantes do murmur3). */
/**
 * Id da ilha `island` (> 0) da peça recortada: no formato do
 * `crypto.randomUUID` dos ids do mestre, estável entre transmissões e sem
 * nada que diga "zona" nem aponte para a peça de origem. Um sufixo como
 * `~zona1` contava a quem abrisse o DevTools que o mestre escondeu algo ali —
 * até na ilha longe da zona.
 */
export function clippedIslandId(pieceId: string, island: number): string {
  return idOpaco(`${pieceId}|${island}`)
}

/**
 * A peça de chão que ENTRA na zona, recortada na borda dela
 * (`outlineWithoutZones` sobre o contorno da peça): o trecho de fora — o
 * corredor por onde o jogador anda — sai como peça 'poly', uma por pedaço, a
 * maior com o id original e as outras com id opaco (`clippedIslandId`), com a
 * cor, o material e a operação da peça; o de dentro não
 * sai. Ruído, giro e arredondamento já estão no contorno. Buraco da peça que
 * fica inteiro dentro da zona some (vira chão contínuo). Cacheada pela peça
 * (imutável) e pelas zonas: o recorte roda uma vez, não a cada visão.
 */
export function floorOutsideZones(piece: FloorPiece, zones: readonly ZoneProbe[]): FloorPiece[] {
  const key = zonesKey(zones)
  const cached = floorClipCache.get(piece)
  if (cached !== undefined && cached.key === key) return cached.pieces
  const rings = extractFloorRings([{ ...piece, op: 'add' }], { step: FLOOR_CLIP_STEP })
  const polygons = polygonsOfRings(rings).flatMap((polygon): ClippedPolygon[] => {
    const outer = outlineWithoutZones(polygon.outer, zones, FLOOR_CLIP_STEP, true)
    if (outer === null) return []
    return [{ outer, holes: polygon.holes.map((hole) => outlineWithoutZones(hole, zones, FLOOR_CLIP_STEP, true)).filter(isRing) }]
  })
  const pieces = polygons.map((polygon, k): FloorPiece => {
    // O giro também já está no contorno: com ele na peça, ela giraria duas vezes.
    const { rotation: _giro, ...resto } = piece
    return { ...resto, id: k === 0 ? piece.id : clippedIslandId(piece.id, k), shape: { kind: 'poly', points: ringWithHoles(polygon) }, modifiers: {} }
  })
  floorClipCache.set(piece, { key, pieces })
  return pieces
}

function isRing(ring: RegionPoint[] | null): ring is RegionPoint[] {
  return ring !== null
}

const outlineClipCache = new WeakMap<RegionPoint[], { key: string; outline: RegionPoint[] | null }>()

/** O contorno da Sala recortado na borda das zonas (`outlineWithoutZones`); `null` se sumir. Cacheado pelo array imutável de pontos. */
export function regionOutsideZones(points: RegionPoint[], zones: readonly ZoneProbe[], folga = 0): RegionPoint[] | null {
  const key = `${folga}|${zonesKey(zones)}`
  const cached = outlineClipCache.get(points)
  if (cached !== undefined && cached.key === key) return cached.outline
  const outline = outlineWithoutZones(points, zones, folga)
  outlineClipCache.set(points, { key, outline })
  return outline
}

/**
 * MAPA DE PAPEL — o contorno da Sala como ele pode virar memória: recortado na
 * borda de toda zona oculta ativa em que entra escondendo algo (o nicho, a
 * passagem que termina lá dentro), como a Sala sai no recorte. Sem zona no
 * caminho, o próprio `points`; `null` se a Sala some inteira debaixo da zona.
 *
 * A zona é chão para a memória (fora de `memoryVetoRings`): o veto do
 * `markRings` não a pega, e o contorno cru iria inteiro para `explored.rings`,
 * com o formato do que ela esconde. As zonas são as do mapa todo, sem o pincel
 * e sem o "Revelar para…" de cada jogador: a régua conservadora que o mapa de
 * papel já usa para decidir se a Sala conta.
 */
export function roomOutlineOutsideZones(map: MapData, points: RegionPoint[]): RegionPoint[] | null {
  const entered = zonesRevealedByOutline(points, zoneProbes(activeConcealRings(map)))
  return entered.length === 0 ? points : regionOutsideZones(points, entered)
}

/**
 * Contorno FECHADO de um desenho com área (polígono, retângulo, círculo,
 * elipse) para a pergunta "entra na zona?"; `null` para traço e texto. O
 * círculo aqui é INSCRITO (`ellipseRing`), não o circunscrito de
 * `drawingOutline`: a flecha dele fica abaixo de `ZONE_BORDER_SLACK`.
 */
export function drawingAreaRing(drawing: Drawing): RegionPoint[] | null {
  switch (drawing.kind) {
    case 'polygon':
      return drawing.points
    case 'rect':
      return [
        { x: drawing.x, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y },
        { x: drawing.x + drawing.w, y: drawing.y + drawing.h },
        { x: drawing.x, y: drawing.y + drawing.h },
      ]
    case 'circle':
      return ellipseRing(drawing.cx, drawing.cy, drawing.radius, drawing.radius)
    case 'ellipse':
      return ellipseRing(drawing.cx, drawing.cy, drawing.rx, drawing.ry)
    default:
      return null
  }
}

function ellipseRing(cx: number, cy: number, rx: number, ry: number): RegionPoint[] {
  const out: RegionPoint[] = []
  for (let i = 0; i < ELLIPSE_SIDES; i += 1) {
    const a = (i / ELLIPSE_SIDES) * Math.PI * 2
    out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) })
  }
  return out
}
