/**
 * PAREDES DA PORTA SECRETA: a porta secreta sai como parede comum, emendada com as vizinhas, e a borda da sala secreta sai disfarçada.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { Region, RegionPoint, Wall } from '../../types/map'
import { NESTING_TOLERANCE, pointOnPolygonBorder } from '../roomNesting'
import { wallLineSamples } from './amostras'

/** Só a reta de uma parede: o que as contas de continuidade e cobertura olham. */
type WallLine = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** `other` continua `wall` na mesma reta: encosta numa ponta dela e as duas pontas dele estão na reta dela. */
function continuesInLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const ends = [
    { x: other.x1, y: other.y1 },
    { x: other.x2, y: other.y2 },
  ]
  const own = [
    { x: wall.x1, y: wall.y1 },
    { x: wall.x2, y: wall.y2 },
  ]
  const touches = ends.some((q) => own.some((p) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
  const offLine = (q: RegionPoint): number => Math.abs((wall.x2 - wall.x1) * (q.y - wall.y1) - (wall.y2 - wall.y1) * (q.x - wall.x1)) / len
  return touches && ends.every((q) => offLine(q) <= NESTING_TOLERANCE)
}

/**
 * A parede que o jogador recebe no lugar de um trecho de parede (ou porta) de
 * sala secreta: LISTA DO QUE VAI, montada aqui. Sem porta e com a CARA e o
 * VÍNCULO da parede vizinha na mesma reta — nunca os da parede secreta, cuja
 * espessura ou `regionId` já seriam a pista. O vínculo só vem de parede de
 * sala do jogador (`playerRegionIds`): é a Biblioteca, que ele já recebe, e
 * sem ele o trecho sairia como um pedaço sem sala, do tamanho da porta, no
 * meio da borda dela. Sem vizinha, a aparência padrão e sem vínculo.
 */
function plainWallFor(id: string, from: RegionPoint, to: RegionPoint, look: Wall | undefined, playerRegionIds: ReadonlySet<string>): Wall {
  const plain: Wall = { id, x1: from.x, y1: from.y, x2: to.x, y2: to.y, blocksLight: true, blocksMove: true, door: null }
  if (look?.wallKind !== undefined) plain.wallKind = look.wallKind
  if (look?.thickness !== undefined) plain.thickness = look.thickness
  if (look?.lineStyle !== undefined) plain.lineStyle = look.lineStyle
  if (look?.color !== undefined) plain.color = look.color
  // CAMADA da vizinha também: a tela do jogador divide as paredes por nó, e o
  // trecho noutra camada (outra opacidade, outra altura) denunciaria a sala.
  if (look?.camada !== undefined) plain.camada = look.camada
  // ALTURA DA SOMBRA idem (22/12/2026): sem ela, a sombra mudaria de tamanho bem no trecho secreto.
  if (look?.alturaDaSombra !== undefined) plain.alturaDaSombra = look.alturaDaSombra
  // MAPA PRONTO idem (item 27): a página não pinta a vizinha que a imagem desenha, e o trecho pintado sozinho seria a pista.
  if (look?.naImagem !== undefined) plain.naImagem = look.naImagem
  if (look?.regionId !== undefined && playerRegionIds.has(look.regionId)) {
    plain.regionId = look.regionId
    if (look.regionEdgeIndex !== undefined) plain.regionEdgeIndex = look.regionEdgeIndex
  }
  return plain
}

/**
 * Porta secreta (`DoorState.secret`) como o jogador a conhece: parede comum
 * que bloqueia luz e passo, sem porta — então sem estado, sem o campo e sem
 * halo nem toque na tela dele. A cara e o vínculo são os do próprio pedaço,
 * que `addDoorOnWall` copiou da parede de onde a porta foi cortada. Outra
 * parede passa pela mesma referência.
 */
export function secretDoorAsWall(wall: Wall): Wall {
  if (wall.door?.secret !== true) return wall
  // `janela` fora: pedaço de porta cortado de uma janela herdou o campo, e
  // parede sem porta com `janela` deixaria a visão atravessar a porta secreta.
  // A distância dela (`janelaDePerto`) sai junto: parede lisa não a tem.
  const { janela: _janela, janelaDePerto: _perto, ...plain } = wall
  return { ...plain, blocksLight: true, blocksMove: true, door: null }
}

/** Campos de posição e nome da parede; o resto é a cara e o vínculo dela. */
const WALL_GEOMETRY_KEYS: ReadonlySet<string> = new Set(['id', 'x1', 'y1', 'x2', 'y2'])

/** Mesma cara e mesmo vínculo: todo campo fora de id e pontas é igual (inclusive ausente dos dois lados). */
function sameWallLook(a: Wall, b: Wall): boolean {
  const lookA = new Map<string, unknown>(Object.entries(a))
  const lookB = new Map<string, unknown>(Object.entries(b))
  for (const key of new Set([...lookA.keys(), ...lookB.keys()])) {
    if (!WALL_GEOMETRY_KEYS.has(key) && !Object.is(lookA.get(key), lookB.get(key))) return false
  }
  return true
}

/** Alguma ponta de `a` é ponta de `b` (tolerância `NESTING_TOLERANCE`). */
function sharesEnd(a: WallLine, b: WallLine): boolean {
  const aEnds = [
    { x: a.x1, y: a.y1 },
    { x: a.x2, y: a.y2 },
  ]
  const bEnds = [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y2 },
  ]
  return aEnds.some((p) => bEnds.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= NESTING_TOLERANCE))
}

/**
 * A porta secreta e as paredes encostadas nela, na mesma reta e com a mesma
 * cara, de ponta em ponta — outra porta secreta no caminho entra junto e a
 * corrente segue por ela.
 */
function seamChain(seam: Wall, walls: readonly Wall[]): Wall[] {
  const chain = [seam]
  // O for...of do Array enxerga o que é empurrado durante a volta: é a busca em largura.
  for (const current of chain) {
    for (const other of walls) {
      if (other.door !== null || chain.includes(other)) continue
      if (sharesEnd(current, other) && onSameLine(seam, other) && sameWallLook(seam, other)) chain.push(other)
    }
  }
  return chain
}

/**
 * Uma parede só no lugar da corrente, no sentido da porta (que é o da parede de
 * onde `addDoorOnWall` a cortou: a junção devolve a parede original). O id é o
 * da parede comum de onde a reta começa; só porta secreta na corrente, o da
 * primeira.
 */
function joinChain(seam: Wall, chain: readonly Wall[], seamIds: ReadonlySet<string>): Wall {
  const dx = seam.x2 - seam.x1
  const dy = seam.y2 - seam.y1
  const along = (p: RegionPoint): number => (p.x - seam.x1) * dx + (p.y - seam.y1) * dy
  const ends = chain.flatMap((w) => [
    { p: { x: w.x1, y: w.y1 }, w },
    { p: { x: w.x2, y: w.y2 }, w },
  ])
  let start = ends[0] ?? { p: { x: seam.x1, y: seam.y1 }, w: seam }
  let end = start
  for (const e of ends) {
    if (along(e.p) < along(start.p)) start = e
    if (along(e.p) > along(end.p)) end = e
  }
  const plain = ends.filter((e) => !seamIds.has(e.w.id)).sort((a, b) => along(a.p) - along(b.p))
  const owner = plain[0]?.w ?? seam
  return { ...owner, x1: start.p.x, y1: start.p.y, x2: end.p.x, y2: end.p.y }
}

/**
 * PORTA SECRETA SEM COSTURA NA REDE. `addDoorOnWall` parte a parede em
 * antes/porta/depois; com a porta virada parede (`secretDoorAsWall`) o jogador
 * receberia 3 pedaços na mesma reta, o do meio com o id da porta e o
 * comprimento exato de uma porta — a mesma pista que
 * `disguisedSecretBorderWalls` evita na sala secreta ("as quebras na rede
 * marcam as pontas da porta"). Na tela não aparece (`drawWalls` encadeia os
 * pedaços), mas quem inspeciona o WebSocket acharia a passagem.
 *
 * Roda em `knownWalls`, ANTES de qualquer recorte e antes das duas visões:
 * daí para baixo a parede emendada é tratada exatamente como a parede lisa
 * seria. Rodando só no pacote final (como antes), sobravam três pistas:
 * - a visão (`vision`, que também vai pela rede) era calculada com os três
 *   pedaços, e o polígono ganhava vértices nas pontas exatas da porta;
 * - o pincel (`wallRunsWhere`) amostra cada parede a partir da ponta dela, e
 *   a borda do trecho pintado caía em posições medidas a partir da porta;
 * - pintado só sobre a porta, o pedaço dela saía sozinho, com o id dela.
 * Vizinha de outra cara (espessura, tipo, sala) não entra: a quebra ali já
 * existia no mapa do mestre antes de qualquer porta.
 */
export function mergeSecretDoorSeams(walls: Wall[], seamIds: ReadonlySet<string>): Wall[] {
  if (seamIds.size === 0 || !walls.some((w) => seamIds.has(w.id))) return walls
  // Parede da corrente → a junção (na posição da primeira da lista) ou `null` (absorvida).
  const replaced = new Map<Wall, Wall | null>()
  for (const seam of walls) {
    if (!seamIds.has(seam.id) || replaced.has(seam)) continue
    const chain = seamChain(seam, walls)
    if (chain.length < 2) continue
    const joined = joinChain(seam, chain, seamIds)
    const first = walls.find((w) => chain.includes(w)) ?? seam
    for (const w of chain) replaced.set(w, w === first ? joined : null)
  }
  if (replaced.size === 0) return walls
  return walls.flatMap((w) => {
    const r = replaced.get(w)
    if (r === undefined) return [w]
    return r === null ? [] : [r]
  })
}

/** As duas pontas de `other` estão na reta de `wall` (tolerância `NESTING_TOLERANCE`). */
function onSameLine(wall: WallLine, other: WallLine): boolean {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return false
  const offLine = (x: number, y: number): number => Math.abs((wall.x2 - wall.x1) * (y - wall.y1) - (wall.y2 - wall.y1) * (x - wall.x1)) / len
  return offLine(other.x1, other.y1) <= NESTING_TOLERANCE && offLine(other.x2, other.y2) <= NESTING_TOLERANCE
}

/** Ponta de um trecho: posição ao longo de `wall` (0 = início, 1 = fim) e o ponto exato. */
interface SpanEnd {
  t: number
  p: RegionPoint
}

/**
 * Trechos de `wall` que nenhuma parede de `covers` na mesma reta percorre. As
 * pontas de cada trecho são as pontas EXATAS de `wall` ou das paredes que a
 * cobrem — nada de ponto interpolado, que deixaria um fio de vão por
 * arredondamento.
 */
function uncoveredSpans(wall: Wall, covers: readonly Wall[]): [SpanEnd, SpanEnd][] {
  const len = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  if (len === 0) return []
  const tol = NESTING_TOLERANCE / len
  const along = (p: RegionPoint): SpanEnd => ({ t: ((p.x - wall.x1) * (wall.x2 - wall.x1) + (p.y - wall.y1) * (wall.y2 - wall.y1)) / (len * len), p })
  const intervals = covers
    .filter((o) => onSameLine(wall, o))
    .map((o) => {
      const a = along({ x: o.x1, y: o.y1 })
      const b = along({ x: o.x2, y: o.y2 })
      return a.t <= b.t ? [a, b] : [b, a]
    })
    .sort((i, j) => i[0].t - j[0].t)
  const spans: [SpanEnd, SpanEnd][] = []
  let cursor: SpanEnd = { t: 0, p: { x: wall.x1, y: wall.y1 } }
  for (const [start, end] of intervals) {
    if (cursor.t >= 1 - tol) break
    if (start.t > cursor.t + tol) spans.push([cursor, start.t < 1 ? start : { t: 1, p: { x: wall.x2, y: wall.y2 } }])
    if (end.t > cursor.t) cursor = end
  }
  if (cursor.t < 1 - tol) spans.push([cursor, { t: 1, p: { x: wall.x2, y: wall.y2 } }])
  return spans
}

/**
 * SALA SECRETA NA BORDA — parede ou porta de sala secreta que corre SOBRE o
 * contorno de uma sala que o jogador tem (a estante da Biblioteca, porta do
 * Quarto Secreto) é, para o jogador, a parede daquela sala. Tirá-la do recorte
 * (o que se fazia antes) deixava um VÃO: a visão atravessava e desenhava o
 * interior da sala secreta, e a parede chegava com um buraco — exatamente a
 * pista que o oculto promete não dar. Chave: a parede original; valor: as
 * paredes comuns que a substituem (`plainWallFor`) — lista vazia = some.
 *
 * Só sai o trecho que NENHUMA parede fixa não secreta já percorre. No caso
 * comum (cada Sala com a própria parede na aresta comum, `mapFactory`), a
 * Biblioteca já tem a parede leste inteira: a porta e os pedaços do Quarto
 * Secreto somem, porque mandá-los por cima dela seria a pista — o traço
 * sobreposto desenha mais claro (`drawWalls`) e as quebras na rede marcam as
 * pontas da porta. Um trecho descoberto herda a cara e o vínculo da parede que
 * o continua, para ninguém distinguir onde um termina e o outro começa.
 *
 * A borda não depende de Sala: corredor feito com a ferramenta de parede, sem
 * região, tem a mesma estante tapando o mesmo buraco. Fora do contorno de sala
 * do jogador, sai o trecho descoberto que TAPA UM BURACO numa parede reta que
 * o jogador recebe — as DUAS pontas continuam, na mesma reta, uma parede fixa
 * não secreta (`plugsGapInLine`).
 *
 * Trecho que continua a parede do jogador de um lado só (o norte do Quarto
 * Secreto seguindo o norte do corredor) não sai: seria um toco desenhando o
 * contorno da sala. Sala secreta solta no meio de um salão, sem encostar em
 * nada, continua sumindo inteira: não pode virar um bloco de paredes sem porta.
 */
export function disguisedSecretBorderWalls(walls: readonly Wall[], secretIds: ReadonlySet<string>, playerRegions: readonly Region[]): Map<Wall, Wall[]> {
  const out = new Map<Wall, Wall[]>()
  if (secretIds.size === 0) return out
  const isSecret = (w: Wall): boolean => w.regionId !== undefined && secretIds.has(w.regionId)
  const playerRegionIds = new Set(playerRegions.map((r) => r.id))
  // Parede que o jogador recebe e que segura a visão sempre: porta não conta
  // (aberta, deixaria a sala secreta à vista pelo vão).
  // Janela também não: a visão a atravessa, e a sala secreta apareceria por ela.
  const fixed = walls.filter((o) => !isSecret(o) && !o.hidden && o.door === null && o.blocksLight && o.janela !== true)
  // Vizinha da mesma sala do jogador primeiro: é a cara e o vínculo que o trecho tem de ter.
  const looksFirst = [...fixed.filter((o) => o.regionId !== undefined && playerRegionIds.has(o.regionId)), ...fixed.filter((o) => o.regionId === undefined || !playerRegionIds.has(o.regionId))]
  for (const w of walls) {
    if (!isSecret(w)) continue
    const samples = wallLineSamples(w)
    const onPlayerRoomBorder = playerRegions.some((r) => samples.every((p) => pointOnPolygonBorder(p, r.points)))
    const spans = uncoveredSpans(w, fixed).map(([from, to]): WallLine => ({ x1: from.p.x, y1: from.p.y, x2: to.p.x, y2: to.p.y }))
    const kept = onPlayerRoomBorder ? spans : spans.filter((line) => plugsGapInLine(line, fixed))
    if (!onPlayerRoomBorder && kept.length === 0) continue
    out.set(
      w,
      kept.map((line, i) => {
        const look = looksFirst.find((o) => continuesInLine(line, o))
        return plainWallFor(i === 0 ? w.id : `${w.id}-${i}`, { x: line.x1, y: line.y1 }, { x: line.x2, y: line.y2 }, look, playerRegionIds)
      }),
    )
  }
  return out
}

/** Cada uma das duas pontas de `line` é ponta de alguma parede de `fixed` na mesma reta: o trecho tapa um buraco nela. */
function plugsGapInLine(line: WallLine, fixed: readonly Wall[]): boolean {
  const inLine = fixed.filter((o) => onSameLine(line, o))
  const isEndOf = (p: RegionPoint, o: WallLine): boolean =>
    Math.hypot(o.x1 - p.x, o.y1 - p.y) <= NESTING_TOLERANCE || Math.hypot(o.x2 - p.x, o.y2 - p.y) <= NESTING_TOLERANCE
  const ends = [
    { x: line.x1, y: line.y1 },
    { x: line.x2, y: line.y2 },
  ]
  return ends.every((p) => inLine.some((o) => isEndOf(p, o)))
}
