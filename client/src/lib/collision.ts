import type { DoorState, Wall } from '../types/map'
import type { Point } from '../pixi/world'
import { distanciaDoTrecho, emendaDaPonta, folgaDaFresta, type Emenda, type FolgaDaFresta } from '../regras/fresta'

function orientation(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

function onSegment(a: Point, b: Point, p: Point): boolean {
  return (
    Math.min(a.x, b.x) <= p.x &&
    p.x <= Math.max(a.x, b.x) &&
    Math.min(a.y, b.y) <= p.y &&
    p.y <= Math.max(a.y, b.y)
  )
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orientation(a, b, c)
  const o2 = orientation(a, b, d)
  const o3 = orientation(c, d, a)
  const o4 = orientation(c, d, b)

  if (o1 === 0 && onSegment(a, b, c)) return true
  if (o2 === 0 && onSegment(a, b, d)) return true
  if (o3 === 0 && onSegment(c, d, a)) return true
  if (o4 === 0 && onSegment(c, d, b)) return true

  return o1 * o2 < 0 && o3 * o4 < 0
}

/**
 * Porta deixa passar token e visão só aberta E destrancada. Trancada sempre
 * barra, mesmo com `open: true` (mapa salvo antes da regra "aberta+trancada
 * não existe", ver `mapFactory.setWallDoor`/`setDoorLocked`).
 */
export function isDoorPassable(door: DoorState | null): boolean {
  // Porta secreta é parede até o mestre revelar: nem aberta ela deixa passar
  // (senão a ficha do jogador atravessaria uma "parede" que ele nem sabe que é porta).
  return door !== null && door.open && !door.locked && door.secret !== true
}

function blocksPassage(wall: Wall): boolean {
  return wall.blocksMove && !isDoorPassable(wall.door)
}

/**
 * Toque do traço em UMA parede, sem olhar as vizinhas: raspar a ponta conta
 * aqui como cruzar. Quem decide se a ficha passa é `findTokenPath`, que olha
 * as paredes emendadas na ponta raspada.
 */
export function moveCrossesWall(from: Point, to: Point, wall: Wall): boolean {
  if (!blocksPassage(wall)) return false
  return segmentsIntersect(from, to, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 })
}

/**
 * Folga do raspão, em fração da célula: o traço que corta a parede a até 1/4
 * de casa da ponta ainda conta como raspar a ponta. A ficha do jogador cai onde
 * o dedo soltou (sem encaixe no centro da casa), então exigir o pixel exato da
 * diagonal recusava quase todo gesto real.
 */
const GRAZE_CELL_FRACTION = 1 / 4
/** Nunca mais que 1/4 do comprimento da parede: o meio de um toco curto continua barrando. */
const GRAZE_WALL_FRACTION = 1 / 4

/**
 * Como o traço toca a parede: `null` não toca; `'crosses'` cruza ou encosta
 * de verdade; um Ponto = só raspa a PONTA da parede (corta a parede a até
 * `graze` px da ponta). Terminar o passo em cima da parede ou andar ao longo
 * dela continua sendo `'crosses'`.
 */
function wallContact(from: Point, to: Point, wall: Wall, graze: number): Point | 'crosses' | null {
  const a = { x: wall.x1, y: wall.y1 }
  const b = { x: wall.x2, y: wall.y2 }
  if (!segmentsIntersect(from, to, a, b)) return null
  const sideA = orientation(from, to, a)
  const sideB = orientation(from, to, b)
  // Ao longo da parede (colinear) ou começando/terminando em cima dela.
  if (sideA === sideB) return 'crosses'
  if (orientation(a, b, from) === 0 || orientation(a, b, to) === 0) return 'crosses'
  // Onde o traço corta a parede, medido a partir de `a` ao longo dela.
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const fromA = (sideA / (sideA - sideB)) * length
  const tolerance = Math.min(graze, length * GRAZE_WALL_FRACTION)
  if (fromA <= tolerance) return a
  if (length - fromA <= tolerance) return b
  return 'crosses'
}

interface Sides {
  left: boolean
  right: boolean
}

/** Marca o lado do traço onde está cada ponta de um pedaço reto de parede (em cima da linha não conta). */
function markSides(from: Point, to: Point, p: Point, q: Point, sides: Sides): void {
  for (const point of [p, q]) {
    const side = orientation(from, to, point)
    if (side > 0) sides.left = true
    else if (side < 0) sides.right = true
  }
}

/**
 * Lados do traço ocupados pelo que a parede tem FORA do círculo de raio
 * `radius` em volta de `center`. Um pedaço reto só troca de lado cruzando a
 * linha, então as pontas de cada pedaço bastam.
 */
function sidesOutside(from: Point, to: Point, center: Point, radius: number, wall: Wall, sides: Sides): void {
  const a = { x: wall.x1, y: wall.y1 }
  const dx = wall.x2 - a.x
  const dy = wall.y2 - a.y
  const at = (t: number): Point => ({ x: a.x + dx * t, y: a.y + dy * t })
  // |a + t·d − center|² = radius² → q2·t² + 2·q1·t + q0 = 0
  const q2 = dx * dx + dy * dy
  const q1 = (a.x - center.x) * dx + (a.y - center.y) * dy
  const q0 = (a.x - center.x) ** 2 + (a.y - center.y) ** 2 - radius * radius
  const discriminant = q1 * q1 - q2 * q0
  if (q2 === 0) {
    // Parede de comprimento zero: um ponto, que conta só se estiver fora do círculo.
    if (q0 > 0) markSides(from, to, a, a, sides)
    return
  }
  if (discriminant <= 0) {
    // A reta no máximo tangencia o círculo: a parede inteira está fora.
    markSides(from, to, a, at(1), sides)
    return
  }
  const root = Math.sqrt(discriminant)
  const enter = (-q1 - root) / q2
  const leave = (-q1 + root) / q2
  if (enter > 0) markSides(from, to, a, at(Math.min(enter, 1)), sides)
  if (leave < 1) markSides(from, to, at(Math.max(leave, 0)), at(1), sides)
}

/**
 * Raspar a quina `tip` fecha a passagem quando as paredes em volta dela
 * seguem dos DOIS lados do traço (parede que continua, canto de sala, T).
 * Todas de um lado só = ponta solta: a ficha passa.
 *
 * Emenda desenhada à mão quase nunca é exata (o ímã do editor gruda ponta em
 * ponta, não ponta no corpo de outra parede): a parede que passa uns px da
 * outra, ou que para a 2 px dela, continua fechando a sala. Por isso conta
 * como parte da quina toda parede a até `graze` px dela, e só o que cada uma
 * tem além desse raio decide o lado — a mesma folga que o raspão dá ao traço.
 */
function tipClosesPassage(from: Point, to: Point, tip: Point, blockers: readonly Wall[], graze: number): boolean {
  const sides: Sides = { left: false, right: false }
  for (const wall of blockers) {
    if (distanciaDoTrecho(tip, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) > graze) continue
    sidesOutside(from, to, tip, graze, wall, sides)
    if (sides.left && sides.right) return true
  }
  return false
}

/** Quanto o contorno passa além da ponta da parede: o bastante para não encostar nela. */
const ALEM_DA_PONTA_PX = 1
/** `from` a menos disto da emenda está em cima dela: sobra de arredondamento, não um lado. */
const EM_CIMA_DA_FRESTA_PX = 1e-6
/** A fresta que fecha com `'abertas'`: só a sobra do desenho (a sala girada ou emendada à mão deixa centésimos). */
const FRESTA_DO_DESENHO_PX = 1

/**
 * A fresta estreita entre duas paredes segura o passo? `'fechadas'` é a regra (`regras/fresta.ts`). `'abertas'` só para
 * quem já está num cômodo sem porta (`regras/movimento/saidaDoComodo.ts`): a fresta é a única saída dele.
 */
export type FrestasDoPasso = 'fechadas' | 'abertas'

/** O que a conta da fresta usa das paredes: as que barram e, para não fechar a porta estreita, as que deixam passar. */
interface ParedesDoTraco {
  barram: readonly Wall[]
  aberturas: readonly Wall[]
}

/** As emendas nas pontas a até `alcance` px do traço. A emenda em que `from` está em cima não segura: senão a ficha nunca sairia dali. */
function emendasPerto(from: Point, to: Point, { barram, aberturas }: ParedesDoTraco, casa: number, folga: FolgaDaFresta, alcance: number): Emenda<Wall>[] {
  const emendas: Emenda<Wall>[] = []
  // A caixa do traço descarta quase toda ponta sem raiz quadrada: a conta roda em cada passo de cada ficha.
  const esquerda = Math.min(from.x, to.x) - alcance
  const direita = Math.max(from.x, to.x) + alcance
  const topo = Math.min(from.y, to.y) - alcance
  const base = Math.max(from.y, to.y) + alcance
  const longe = (x: number, y: number): boolean => x < esquerda || x > direita || y < topo || y > base || distanciaDoTrecho({ x, y }, from, to) > alcance
  const juntar = (dona: Wall, x: number, y: number): void => {
    if (longe(x, y)) return
    for (const outra of barram) {
      const emenda = outra === dona ? null : emendaDaPonta({ x, y }, dona, outra, casa, aberturas, folga)
      if (emenda === null) continue
      if (distanciaDoTrecho(from, { x: emenda.x1, y: emenda.y1 }, { x: emenda.x2, y: emenda.y2 }) > EM_CIMA_DA_FRESTA_PX) emendas.push(emenda)
    }
  }
  for (const parede of barram) {
    juntar(parede, parede.x1, parede.y1)
    juntar(parede, parede.x2, parede.y2)
  }
  return emendas
}

/**
 * Dá para CONTORNAR de verdade as pontas raspadas? Procura um caminho de
 * `from` a `to` que passe logo além das pontas perto do traço (a até `graze` px
 * dele) sem cortar parede nem emenda. Sem isso, cortar uma parede perto do canto
 * e parar antes da outra contava como raspão, e a ficha entrava na sala fechada.
 *
 * Aqui a beira de peça fecha com a folga do raspão, nos dois casos: quem já
 * cortou um pedaço dela não está passando por uma fresta.
 */
function contornaAsPontas(from: Point, to: Point, { barram, aberturas }: ParedesDoTraco, casa: number, graze: number, frestas: FrestasDoPasso): boolean {
  const folga: FolgaDaFresta = { parede: frestas === 'fechadas' ? folgaDaFresta(casa).parede : graze, peca: graze }
  const alcance = graze + folga.parede + ALEM_DA_PONTA_PX
  const perto = barram.filter((w) => {
    const a = { x: w.x1, y: w.y1 }
    const b = { x: w.x2, y: w.y2 }
    if (segmentsIntersect(from, to, a, b)) return true
    const distancias = [distanciaDoTrecho(a, from, to), distanciaDoTrecho(b, from, to), distanciaDoTrecho(from, a, b), distanciaDoTrecho(to, a, b)]
    return Math.min(...distancias) <= alcance
  })
  const barreiras = [...perto, ...emendasPerto(from, to, { barram: perto, aberturas }, casa, folga, alcance)]
  const livre = (p: Point, q: Point): boolean => !barreiras.some((t) => segmentsIntersect(p, q, { x: t.x1, y: t.y1 }, { x: t.x2, y: t.y2 }))
  let porVisitar: Point[] = []
  for (const w of perto) {
    const a = { x: w.x1, y: w.y1 }
    const b = { x: w.x2, y: w.y2 }
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length === 0) continue
    const ux = ((b.x - a.x) / length) * ALEM_DA_PONTA_PX
    const uy = ((b.y - a.y) / length) * ALEM_DA_PONTA_PX
    if (distanciaDoTrecho(a, from, to) <= graze) porVisitar.push({ x: a.x - ux, y: a.y - uy })
    if (distanciaDoTrecho(b, from, to) <= graze) porVisitar.push({ x: b.x + ux, y: b.y + uy })
  }
  const fila: Point[] = [from]
  for (let aqui = fila.pop(); aqui !== undefined; aqui = fila.pop()) {
    if (livre(aqui, to)) return true
    const daqui = aqui
    const vistos = porVisitar.filter((p) => livre(daqui, p))
    porVisitar = porVisitar.filter((p) => !vistos.includes(p))
    fila.push(...vistos)
  }
  return false
}

/** A fresta fechada que o traço corta sem encostar em parede nenhuma; `undefined` = nenhuma. */
function frestaNoTraco(from: Point, to: Point, paredes: ParedesDoTraco, casa: number, frestas: FrestasDoPasso): Emenda<Wall> | undefined {
  const folga = frestas === 'fechadas' ? folgaDaFresta(casa) : { parede: FRESTA_DO_DESENHO_PX, peca: FRESTA_DO_DESENHO_PX }
  return emendasPerto(from, to, paredes, casa, folga, folga.parede).find((e) => segmentsIntersect(from, to, { x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }))
}

/** Com `'abertas'`, nenhuma abertura entra na conta: a fresta de 1 px nunca chega ao meio de uma porta. */
function paredesDoTraco(walls: readonly Wall[], frestas: FrestasDoPasso): ParedesDoTraco {
  return { barram: walls.filter(blocksPassage), aberturas: frestas === 'fechadas' ? walls.filter((w) => !blocksPassage(w)) : [] }
}

/** Folga padrão (px de mundo) quando o chamador não informa a célula: 1 célula do mapa novo (64 px). */
export const DEFAULT_DOOR_SLACK = 64
/** Distância das pontas do vão até o ponto de passagem: longe da junta com o pedaço de parede vizinho. */
const DOOR_EDGE_INSET = 2

/**
 * O traço reto passa sem cruzar parede que barra. Raspar a ponta de uma
 * parede passa (a diagonal entre células vizinhas cai EXATAMENTE na quina da
 * grade, onde as paredes terminam), a menos que outra parede emendada naquela
 * quina feche o outro lado ou que não haja como contornar a ponta. O vão mais
 * estreito que a ficha entre duas paredes (`regras/fresta.ts`) não é passagem.
 */
function isPathClear(from: Point, to: Point, walls: readonly Wall[], casa: number, frestas: FrestasDoPasso): boolean {
  const graze = casa * GRAZE_CELL_FRACTION
  const paredes = paredesDoTraco(walls, frestas)
  const tips: Point[] = []
  for (const wall of paredes.barram) {
    const contact = wallContact(from, to, wall, graze)
    if (contact === 'crosses') return false
    if (contact !== null) tips.push(contact)
  }
  if (tips.length === 0) return frestaNoTraco(from, to, paredes, casa, frestas) === undefined
  return !tips.some((tip) => tipClosesPassage(from, to, tip, paredes.barram, graze)) && contornaAsPontas(from, to, paredes, casa, graze, frestas)
}

/**
 * Ponto de passagem pelo vão de uma porta aberta, ou `null` se o traço não
 * atravessa a linha da porta perto do vão. O traço reto do centro do token
 * que cruza a linha da parede até `slack` px além da ponta do vão (entrada em
 * diagonal, ou exatamente na junta com a parede vizinha) passa a ir até o vão
 * e de lá ao destino.
 */
function doorWaypoint(from: Point, to: Point, door: Wall, slack: number): Point | null {
  const a = { x: door.x1, y: door.y1 }
  const b = { x: door.x2, y: door.y2 }
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (length === 0) return null
  const sideFrom = orientation(a, b, from)
  const sideTo = orientation(a, b, to)
  // Origem e destino precisam ficar em lados opostos da linha da porta.
  if (!(sideFrom * sideTo < 0)) return null
  // Onde o traço cruza a linha da porta, medido ao longo da porta a partir de `a`.
  const t = sideFrom / (sideFrom - sideTo)
  const cross = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  const ux = (b.x - a.x) / length
  const uy = (b.y - a.y) / length
  const along = (cross.x - a.x) * ux + (cross.y - a.y) * uy
  if (along < -slack || along > length + slack) return null
  const inset = Math.min(length / 2, DOOR_EDGE_INSET)
  const clamped = Math.max(inset, Math.min(length - inset, along))
  return { x: a.x + ux * clamped, y: a.y + uy * clamped }
}

/**
 * Trajeto do token: `[from, to]` se o traço reto está livre; `[from, vão, to]`
 * se passa pelo vão de uma porta aberta sem cruzar parede nos dois trechos;
 * `null` se bloqueado. `doorSlack` é a folga além da ponta do vão (use a
 * célula do mapa); a folga do raspão na ponta da parede e o tamanho da fresta
 * que não deixa passar (`frestas`) saem dela também.
 */
export function findTokenPath(
  from: Point,
  to: Point,
  walls: readonly Wall[],
  doorSlack: number = DEFAULT_DOOR_SLACK,
  frestas: FrestasDoPasso = 'fechadas',
): Point[] | null {
  if (isPathClear(from, to, walls, doorSlack, frestas)) return [from, to]
  for (const wall of walls) {
    if (!isDoorPassable(wall.door)) continue
    const via = doorWaypoint(from, to, wall, doorSlack)
    if (via !== null && isPathClear(from, via, walls, doorSlack, frestas) && isPathClear(via, to, walls, doorSlack, frestas)) return [from, via, to]
  }
  return null
}

/**
 * O traço reto do token passa? A mesma regra do primeiro teste de
 * `findTokenPath` (porta aberta e destrancada passa; fechada, trancada ou
 * secreta barra), com a folga do raspão tirada da célula `doorSlack`. É a
 * perna do motor de caminhamento (`caminhamento/busca.ts`, `passaPeloArrasto`).
 */
export function isTokenPathClear(from: Point, to: Point, walls: readonly Wall[], doorSlack: number = DEFAULT_DOOR_SLACK): boolean {
  return isPathClear(from, to, walls, doorSlack, 'fechadas')
}

/**
 * Quem segurou o traço que não encosta em parede nenhuma: a parede em cuja ponta
 * está a fresta que ele corta. `null` = nenhuma fresta no traço.
 */
export function paredeDaFresta(from: Point, to: Point, walls: readonly Wall[], doorSlack: number = DEFAULT_DOOR_SLACK): Wall | null {
  return frestaNoTraco(from, to, paredesDoTraco(walls, 'fechadas'), doorSlack, 'fechadas')?.dona ?? null
}

/** A parede barra a passagem do token agora: parede de movimento que não é porta passável. */
export function wallBlocksToken(wall: Wall): boolean {
  return blocksPassage(wall)
}

export function resolveTokenMove(from: Point, to: Point, walls: Wall[], doorSlack: number = DEFAULT_DOOR_SLACK): Point {
  return findTokenPath(from, to, walls, doorSlack) === null ? from : to
}
