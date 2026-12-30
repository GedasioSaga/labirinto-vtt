import type { EntourageSeat, GatherArrival, HostScene, HostWorld } from '../net/hostSession'
import type { MapData, Token } from '../types/map'
import { snapPointForTarget } from '../pixi/tokenInteraction'
import { carrierIdOf } from './carry'
import type { ChaoDaChegada } from './nevoa/chegadaDela'
import { corpoLivreDeParede, distanceToSegment, ladoDeQuemSenta, passaDeUmaCasa, quemSenta, WALL_INSIDE_EPSILON, type QuemSenta } from '../regras/assentoDoCorpo'
import { casaCobreOPonto, comAsCasasDeParede } from '../regras/cidade/paredes'
import { paredesComVaoDasPortas } from '../regras/vaoDaPorta'
import { findTokenPath, wallBlocksToken } from './collision'
import { compileFloor } from './floorSdf'
import { chaoQueLimita } from './offFloor'
import type { PartyMember } from './party'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS } from './pins'
import { tamanhoAoEntrar } from './tamanhoAoEntrar'
import { seatTokenCenter, tokenSizeInSquares, type Point } from './tokenSize'
import { passengersOf, vehicleCarrying, withRiders } from './vehicle'
import { casasDoCasco } from './veiculo/casasDoCasco'
import { casasAteOCorpo, medidasDoCorpo, temCorpo, type FichaComCorpo } from '../regras/veiculo/corpo'
import { ondeDaPe, ondeETerra } from '../regras/veiculo/daPe'
import type { EscondidosDoVeiculo } from '../regras/veiculo/naAgua'
import { pisoDe, type LugarNoPiso } from './pisos'

/**
 * REUNIR O GRUPO AQUI (G5) — a parte pura: ONDE cada ficha assenta em volta
 * do pino e QUEM viaja. Sem store, sem rede, sem DOM: quem aplica é o App
 * (a travessia pelo mesmo caminho do "Mandar para…", o resto num passo só do
 * desfazer).
 */

/**
 * Até quantas casas do pino a procura vai. Três anéis dão 48 casas — sobra
 * para 7 jogadores mesmo com parede e ficha em volta; mais longe que isso já
 * não é "aqui", e quem não coube é avisado ao mestre.
 */
export const GATHER_MAX_RING = 3

/**
 * Duas fichas se sobrepõem quando os centros ficam mais perto que a soma dos
 * raios vezes isto. Menor que 1 para que casas VIZINHAS (centros a uma casa)
 * não contem como ocupadas; maior que 0,7 para que a mesma casa sempre conte.
 */
const OVERLAP_FACTOR = 0.9

/**
 * Deslocamentos (em casas) dos anéis em volta do pino, do mais perto ao mais
 * longe. A casa do próprio pino fica de fora: ficha em cima dele cobre a
 * cabeça, e o mestre perde o clique no pino onde acabou de reunir o grupo.
 * Empate de distância segue a ordem de leitura (linha, depois coluna): o
 * resultado é o mesmo em toda chamada.
 */
function ringOffsets(maxRing: number): Point[] {
  const offsets: Point[] = []
  for (let dy = -maxRing; dy <= maxRing; dy += 1) {
    for (let dx = -maxRing; dx <= maxRing; dx += 1) {
      if (dx !== 0 || dy !== 0) offsets.push({ x: dx, y: dy })
    }
  }
  return offsets.sort((a, b) => a.x * a.x + a.y * a.y - (b.x * b.x + b.y * b.y))
}

interface Seated {
  point: Point
  size: number
  /** V3 dos veículos: a ficha com corpo ocupa o retângulo dela, e quem desce fica encostado na lateral. */
  corpo?: FichaComCorpo
}

/** Um círculo que nenhuma ficha assentada pode cobrir (ex.: a cabeça do pino, para ele continuar tocável). */
export interface KeepClear {
  x: number
  y: number
  radius: number
}

/**
 * O que o séquito que chega por um pino não pode cobrir: a cabeça, para o pino
 * continuar tocável, e a ponta cravada (a casa do próprio pino). O séquito
 * senta em volta do DONO, e a casa do pino, colada à dele, entraria no anel.
 */
export function pinClearance(pin: Point): KeepClear[] {
  return [
    { x: pin.x, y: pin.y - PIN_HEAD_OFFSET, radius: PIN_HEAD_RADIUS },
    { x: pin.x, y: pin.y, radius: 0 },
  ]
}

/** As fichas do mapa que ocupam casa, menos as de `movingTokenIds` (vão sair do lugar). */
function seatedTokens(map: MapData, movingTokenIds: ReadonlySet<string>): Seated[] {
  return map.tokens.filter((t: Token) => !movingTokenIds.has(t.id)).map((t) => ({ point: { x: t.x, y: t.y }, size: tokenSizeInSquares(t), ...(temCorpo(t) ? { corpo: t } : {}) }))
}

function overlapsSeated(taken: readonly Seated[], p: Point, size: number, grid: number): boolean {
  return taken.some((other) => other.corpo !== undefined ? casasAteOCorpo(other.corpo, grid, p) < (size / 2) * OVERLAP_FACTOR : Math.hypot(other.point.x - p.x, other.point.y - p.y) < ((size + other.size) / 2) * grid * OVERLAP_FACTOR)
}

/** `true` = uma ficha de `size` casas em `p` encostaria numa ficha do mapa (fora as de `movingTokenIds`). */
export function seatIsTaken(map: MapData, p: Point, size: number, movingTokenIds: ReadonlySet<string> = new Set()): boolean {
  return overlapsSeated(seatedTokens(map, movingTokenIds), p, size, map.grid)
}

/**
 * A conferência de uma casa SEM ponto de partida (a chegada sem pino no meio
 * da cena): a ficha de `size` casas cabe em `p` quando ela fica dentro do
 * mundo, no chão, sem parede que barra movimento cortando a casa e sem ficha
 * em cima (fora as de `movingTokenIds`). As mesmas regras de `gatherSpots`,
 * menos o caminho até o pino — não há pino. O chão é compilado uma vez só.
 *
 * `regra`: a de mais de uma casa e o veículo só cabem com o corpo inteiro fora da parede; com 'meiaCasa', basta o meio dela, como na
 * de uma casa (para quem já procurou e não achou onde o corpo caiba). `piso`: o andar da casa.
 */
export function seatChecker(map: MapData, movingTokenIds: ReadonlySet<string> = new Set(), regra: 'corpo' | 'meiaCasa' = 'corpo', piso = 0): (p: Point, quem: QuemSenta) => boolean {
  const grid = map.grid
  const width = map.width * grid
  const height = map.height * grid
  const floor = compileFloor(chaoQueLimita(map))
  const blocking = comAsCasasDeParede(map.walls, map, piso, null).filter((wall) => wall.blocksMove)
  const queSeguram = blocking.filter(wallBlocksToken)
  const taken = seatedTokens(map, movingTokenIds)
  return (p, quem) => {
    if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) return false
    if (floor.bounds !== null && floor.sample(p.x, p.y) > 0) return false
    if (!blocking.every((wall) => distanceToSegment(p, wall) >= grid / 2 - WALL_INSIDE_EPSILON) || casaCobreOPonto(map, p, piso)) return false
    if (regra === 'corpo' && passaDeUmaCasa(quem) && !corpoLivreDeParede(quem, p, map, queSeguram)) return false
    return !overlapsSeated(taken, p, ladoDeQuemSenta(quem), grid)
  }
}

/** `true` = uma ficha de `size` casas em `p` cobriria algum círculo de `keepClear`. */
function coversKeepClear(keepClear: readonly KeepClear[], p: Point, size: number, grid: number): boolean {
  return keepClear.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < (size * grid) / 2 + c.radius)
}

/** Até quantas casas do pino a ficha grande procura: metade do corpo dela fica entre o centro e o pino. */
const aneisDaGrande = (lado: number): number => GATHER_MAX_RING + Math.ceil(lado / 2)

/** O corpo da ficha, com `lado` casas e o centro em `casa`, deixa livres a ponta e a cabeça do pino (28/12/2026)? */
function deixaOPinoLivre(token: Token, lado: number, casa: Point, pin: Point, grid: number): boolean {
  const livre = pinClearance(pin)
  if (!temCorpo(token)) return !coversKeepClear(livre, casa, lado, grid)
  const noLugar = { ...token, x: casa.x, y: casa.y, size: lado }
  return !livre.some((c) => casasAteOCorpo(noLugar, grid, c) * grid <= c.radius)
}

/**
 * As casas livres em volta de `pin`, no andar dele, uma para cada ficha de `quantos`
 * (na mesma ordem): o lado dela em casas, ou o próprio veículo (`QuemSenta`).
 * `null` = não coube até `GATHER_MAX_RING`.
 *
 * Uma casa serve quando:
 * - fica dentro do mundo;
 * - o centro está no chão (quando o mapa tem chão — sem peça de chão, tudo vale);
 * - nenhuma parede que barra movimento fica ENTRE ela e o pino: a ficha não
 *   aparece do outro lado de uma parede, no cômodo vizinho ou dentro de uma
 *   coluna. É a mesma regra de trajeto do movimento (`findTokenPath`): porta
 *   aberta deixa passar, fechada não;
 * - nenhuma parede corta a própria casa;
 * - nenhuma outra ficha a ocupa — nem as que já estão no mapa (menos as de
 *   `movingTokenIds`, que vão sair do lugar), nem as já assentadas nesta
 *   mesma reunião;
 * - a ficha não cobre nenhum círculo de `keepClear`;
 * - `serve`, de quem chama, a aceita (a saída do veículo recusa a água).
 *
 * A DE MAIS DE UMA CASA E O VEÍCULO (29/12/2026) sentam onde o corpo inteiro fica fora da parede, e para isso procuram um pouco mais
 * longe (`aneisDaGrande`). Sem lugar assim (o quarto pequeno), basta o meio dela fora da parede, como na de uma casa: ninguém fica de
 * fora por ser grande, e o mestre é avisado (`stores/avisoDoCorpoNaParede.ts`).
 *
 * `aneis`: até quantas casas procurar, para quem precisa ir mais longe que o de sempre (a criatura grande que sai do trilho).
 *
 * O centro segue o assentamento de ficha do editor (`snapPointForTarget` +
 * `seatTokenCenter`, o mesmo par de `arrivalSpot`): ficha de 2 casas senta na
 * linha da grade, de 1 e 3 no meio da casa.
 */
export function gatherSpots(
  map: MapData,
  pin: LugarNoPiso,
  quantos: readonly QuemSenta[],
  movingTokenIds: ReadonlySet<string> = new Set(),
  keepClear: readonly KeepClear[] = [],
  serve: (p: Point) => boolean = () => true,
  aneis = GATHER_MAX_RING,
): (Point | null)[] {
  const seats = seatFinder(map, pin, movingTokenIds, keepClear, serve, undefined, aneis)
  return quantos.map((quem) => seats.takeNearest(quem))
}

/** As casas em volta de um ponto, com a regra de `gatherSpots`, e o que já foi ocupado nesta rodada. */
interface SeatFinder {
  /** A casa `seat` serve para uma ficha de `size`: dentro do mundo, no chão, sem parede no caminho, sem ficha em cima e fora de `keepClear`. */
  fits(seat: Point, size: number): boolean
  /** Dá para ir em linha reta do ponto até `seat`: dentro do mundo, no chão e sem parede no meio. Não olha quem já está lá. */
  reaches(seat: Point): boolean
  /** Marca a casa como ocupada: a próxima ficha não cai em cima. */
  take(seat: Point, size: number): void
  /** A casa livre mais perto do ponto (já marcada como ocupada), com o corpo inteiro fora da parede quando há uma; `null` = não coube. */
  takeNearest(quem: QuemSenta): Point | null
  /**
   * `takeNearest` de quem leva outras fichas junto: a casa só serve se cada
   * uma de `companions(casa)` também cabe (`fits`; a que `stays` só precisa
   * não ter ficha em cima). A casa e as delas ficam ocupadas juntas; as delas
   * não são checadas umas contra as outras (andam em bloco, como estavam).
   * Devolve a casa e as das que vão junto; `null` = não coube até `GATHER_MAX_RING`.
   * `inteiro`: só a casa em que o corpo dela fica todo fora da parede (`corpoLivreDeParede`), procurada até `aneisDaGrande`.
   */
  takeNearestWith(quem: QuemSenta, companions: (seat: Point) => Companion[] | null, inteiro?: boolean): { seat: Point; along: Companion[] } | null
}

/** Uma ficha que vai junto com a que senta: onde ela fica e se só fica onde está. */
interface Companion extends Seated {
  /** `true` = não anda (a parede a barrou): vale onde está, sem checar o caminho até o pino. */
  stays: boolean
}

/** `taken`: as casas já ocupadas, quando várias procuras dividem a mesma lista (a reunião); ausente, as fichas de `map`. */
function seatFinder(
  map: MapData,
  pin: LugarNoPiso,
  movingTokenIds: ReadonlySet<string>,
  keepClear: readonly KeepClear[],
  serve: (p: Point) => boolean = () => true,
  taken: Seated[] = seatedTokens(map, movingTokenIds),
  aneis = GATHER_MAX_RING,
): SeatFinder {
  const grid = map.grid
  const width = map.width * grid
  const height = map.height * grid
  const floor = compileFloor(chaoQueLimita(map))
  const blocking = comAsCasasDeParede(paredesComVaoDasPortas(map.walls), map, pisoDe(pin), pin).filter((wall) => wall.blocksMove)
  const queSeguram = blocking.filter(wallBlocksToken)
  const origin = snapPointForTarget('token', map.gridShape, pin.x, pin.y, grid)
  const originKey = `${Math.round(origin.x)}|${Math.round(origin.y)}`

  const casasAte = (quantosAneis: number): Point[] => {
    const cells: Point[] = []
    const seen = new Set<string>([originKey])
    for (const offset of ringOffsets(quantosAneis)) {
      // Em grade hexagonal o deslocamento cai perto de um hexágono, e o snap
      // escolhe qual; dois deslocamentos no mesmo hexágono viram um candidato só.
      const cell = snapPointForTarget('token', map.gridShape, origin.x + offset.x * grid, origin.y + offset.y * grid, grid)
      const key = `${Math.round(cell.x)}|${Math.round(cell.y)}`
      if (seen.has(key)) continue
      seen.add(key)
      cells.push(cell)
    }
    return cells
  }
  const cells = casasAte(aneis)

  const reaches = (p: Point): boolean => {
    if (p.x < 0 || p.y < 0 || p.x > width || p.y > height) return false
    if (floor.bounds !== null && floor.sample(p.x, p.y) > 0) return false
    return findTokenPath(pin, p, blocking, grid) !== null
  }
  const reachable = (p: Point): boolean => reaches(p) && blocking.every((wall) => distanceToSegment(p, wall) >= grid / 2 - WALL_INSIDE_EPSILON)

  const fits = (seat: Point, size: number): boolean => serve(seat) && reachable(seat) && !overlapsSeated(taken, seat, size, grid) && !coversKeepClear(keepClear, seat, size, grid)
  const take = (seat: Point, size: number): void => {
    taken.push({ point: seat, size })
  }
  const companionFits = (c: Companion): boolean => (c.stays ? !overlapsSeated(taken, c.point, c.size, grid) : fits(c.point, c.size))
  const takeNearestWith = (quem: QuemSenta, companions: (seat: Point) => Companion[] | null, inteiro = false): { seat: Point; along: Companion[] } | null => {
    const size = ladoDeQuemSenta(quem)
    for (const cell of inteiro ? casasAte(Math.max(aneis, aneisDaGrande(size))) : cells) {
      const seat = map.gridShape === 'square' ? seatTokenCenter(cell, cell, grid, size) : cell
      // O corpo antes do resto: é a conta mais barata, e a que mais recusa casa.
      if (inteiro && !corpoLivreDeParede(quem, seat, map, queSeguram)) continue
      if (!fits(seat, size)) continue
      const along = companions(seat)
      if (along === null || !along.every(companionFits)) continue
      take(seat, size)
      for (const c of along) take(c.point, c.size)
      return { seat, along }
    }
    return null
  }
  return {
    fits,
    reaches,
    take,
    takeNearest: (quem) => ((passaDeUmaCasa(quem) ? takeNearestWith(quem, () => [], true) : null) ?? takeNearestWith(quem, () => []))?.seat ?? null,
    takeNearestWith,
  }
}

/** Uma casa já dada a uma ficha que ainda não chegou nela: ninguém mais senta ali. */
export interface HeldSeat {
  x: number
  y: number
  /** Tamanho da ficha, em casas. */
  size: number
}

/**
 * O que o "Reunir o grupo aqui" guarda para si enquanto as travessias
 * acontecem, uma por vez: as casas que o plano já deu (a todo o grupo,
 * séquito incluído) e o pino da reunião (`pinClearance`). Quem vem a bordo de
 * um veículo, e a travessia põe em volta dele, não senta em nenhuma: na hora,
 * ainda estão vazias as casas de quem chega depois do veículo e de quem já
 * está na cena e só assenta no fim.
 */
export interface SeatHold {
  seats: readonly HeldSeat[]
  keepClear: readonly KeepClear[]
  /**
   * A casa, já escolhida, de cada passageiro da ficha que atravessa: a travessia não a procura de novo. É um dado, e não a conta: a
   * Visão de jogador reaplica a travessia a cada leitura, e a casa não pode mudar entre uma e outra. Ausente = a travessia escolhe.
   */
  aBordo?: readonly EntourageSeat[]
}

/**
 * VEÍCULO QUE ATRAVESSA ACOMPANHADO: `hold` mais as casas que a travessia já
 * deu a quem vai junto com a ficha principal (ajudante emprestado, ficha
 * levada, montaria e familiar). Essas fichas chegam DEPOIS da principal, cada
 * uma na casa pré-calculada, sem checar de novo: quem vem a bordo não pode
 * sentar ali antes, senão as duas empilham e a de baixo some. A ficha vem
 * do mapa de partida `from`; quem não está lá não atravessa e não guarda
 * casa. O tamanho é o com que ela CHEGA: o padrão da cena de chegada `to`
 * (`tamanhoAoEntrar`, caça 12/11, nota do escritor H), ou o de agora quando
 * `to` falta (atalho na mesma cena, destino sem mapa). Nada a guardar: `hold`
 * como veio.
 */
export function holdAlongSeats(
  hold: SeatHold | undefined,
  along: readonly EntourageSeat[],
  from: MapData,
  to?: Pick<MapData, 'tamanhoDaFichaAoEntrar'>,
): SeatHold | undefined {
  const seats = along.flatMap((seat): HeldSeat[] => {
    const token = from.tokens.find((t) => t.id === seat.tokenId)
    if (token === undefined) return []
    return [{ x: seat.x, y: seat.y, size: to === undefined ? tokenSizeInSquares(token) : tamanhoAoEntrar(to, token) }]
  })
  if (seats.length === 0) return hold
  return { ...hold, seats: [...(hold?.seats ?? []), ...seats], keepClear: hold?.keepClear ?? [] }
}

/** Um passageiro que chega com o veículo: o afastamento que tinha dele na cena de origem, em px, e o tamanho em casas. */
export interface ArrivingRider {
  dx: number
  dy: number
  size: number
  /** Ia EM CIMA do casco (não ao lado): o afastamento já vem na medida do casco que chega, e ele fica no casco. */
  noCasco?: true
  /** O mestre o escondeu: senta depois dos outros (`vezDeSentar`), que não desviam dele. */
  hidden?: true
}

/**
 * O passageiro `rider` do veículo `vehicle`, como ele chega. EM CIMA do casco = numa casa dele, ou encostado na ficha dele (a
 * conta de `seatIsTaken`, a mesma do `disembarkSpot`): o afastamento dele é um lugar do VEÍCULO, e acompanha o casco quando a
 * cena de chegada tem outra grade ou dá outro tamanho às fichas. Ao lado, o afastamento é o que era. `grid` = a da cena de
 * onde saem; `chegada` = os tamanhos com que os dois entram (`tamanhoAoEntrar`) e a grade de lá.
 */
export function passageiroQueChega(rider: Token, vehicle: Token, grid: number, chegada: { casco: number; tamanho: number; grid: number }): ArrivingRider {
  const dx = rider.x - vehicle.x
  const dy = rider.y - vehicle.y
  const casco = tokenSizeInSquares(vehicle)
  const numaCasaDele = Math.max(Math.abs(dx), Math.abs(dy)) < (casco * grid) / 2
  const escondido: Pick<ArrivingRider, 'hidden'> = rider.hidden === true || rider.secret === true ? { hidden: true } : {}
  if (!numaCasaDele && !overlapsSeated([{ point: vehicle, size: casco }], rider, tokenSizeInSquares(rider), grid)) return { dx, dy, size: chegada.tamanho, ...escondido }
  const escala = (chegada.casco * chegada.grid) / (casco * grid)
  return { dx: dx * escala, dy: dy * escala, size: chegada.tamanho, noCasco: true, ...escondido }
}

/**
 * O lugar no casco de cada um que ia em cima dele: o MESMO do veículo em que saiu, com pino, ficha, água ou parede em volta. Só muda
 * quando a parede que corta o casco (ou a borda do chão ou do mapa) o deixaria do outro lado dela: ali ele veria a sala que
 * ninguém alcançou e cairia no passo seguinte (`riderFollows`). Vai então para a casa do casco mais perto, do lado do veículo.
 */
function lugaresNoCasco(reaches: (rider: ArrivingRider, p: Point) => boolean, vehicle: Point & { size: number }, riders: readonly ArrivingRider[], grid: number): Map<ArrivingRider, Point> {
  const mesmo = (rider: ArrivingRider): Point => ({ x: vehicle.x + rider.dx, y: vehicle.y + rider.dy })
  const longe = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
  const doCasco = riders.filter((rider) => rider.noCasco === true)
  const lugares = new Map(doCasco.filter((rider) => reaches(rider, mesmo(rider))).map((rider): [ArrivingRider, Point] => [rider, mesmo(rider)]))
  for (const rider of doCasco) {
    if (lugares.has(rider)) continue
    const livres = casasDoCasco(vehicle, vehicle.size, grid).filter((c) => reaches(rider, c) && [...lugares.values()].every((o) => longe(o, c) >= grid / 2))
    lugares.set(rider, livres.sort((a, b) => longe(a, mesmo(rider)) - longe(b, mesmo(rider)))[0] ?? { x: vehicle.x, y: vehicle.y })
  }
  return lugares
}

/** Onde a casa de um passageiro é procurada: a cena, ou o mapa que a tela da dona tem. */
interface BuscaDoPassageiro {
  serve: (casa: Point) => boolean
  seats: SeatFinder
}

/**
 * VEÍCULO QUE ATRAVESSA: onde cada passageiro assenta em volta do veículo que
 * acabou de chegar em `vehicle` (já na casa de chegada, e já ocupando ela).
 * Quem ia EM CIMA do casco (`noCasco`, quem pilota incluído) chega em cima
 * dele, no mesmo lugar (`lugaresNoCasco`): o casco ocupado não o empurra.
 * Quem ia ao lado e pode, mantém o afastamento da origem — o grupo chega como
 * saiu; quem não pode, assenta na casa livre mais perto do veículo, com a mesma
 * regra do "Reunir o grupo aqui" (`gatherSpots`).
 *
 * O afastamento só vale se a casa serve (dentro do mapa, no chão, sem parede
 * entre ela e o veículo, sem ficha em cima) e se fica a até `GATHER_MAX_RING`
 * casas: a ficha marcada a bordo lá do outro lado da cena não chega lá do
 * outro lado do pino. Sem casa livre nenhuma, o passageiro fica na casa do
 * próprio veículo — dentro dele —, nunca fora do mapa. Na mesma ordem de
 * `riders`.
 *
 * `keepClear`: o que nenhum passageiro cobre — a casa e a cabeça dos pinos de
 * viagem do destino (`pinClearance`), que o veículo chega colado a um deles.
 * Afastamento que cairia em cima do pino também não vale.
 *
 * `held`: casas já dadas a fichas que ainda não chegaram (`SeatHold`): contam
 * como ocupadas, como se a ficha já estivesse lá.
 *
 * `chaoDe`: o mapa como a dona do passageiro `i` o tem na tela, já no piso da
 * chegada (28/12/2026). A casa dele é procurada nele: a parede e a ficha que a
 * tela dela não mostra não o desviam, e ele nunca fica do outro lado de uma.
 * `null` = sem dona, vale `map`. O que é ocupado agora (o casco, `held`, quem já
 * sentou) conta para todos; por isso quem o mestre escondeu senta por último.
 */
export function vehicleRiderSpots(
  map: MapData,
  vehicle: LugarNoPiso & { size: number },
  riders: readonly ArrivingRider[],
  keepClear: readonly KeepClear[] = [],
  held: readonly HeldSeat[] = [],
  chaoDe: (rider: number) => ChaoDaReuniao | null = () => null,
): Point[] {
  const semDona: BuscaDoPassageiro = { serve: () => true, seats: seatFinder(map, vehicle, new Set(), keepClear) }
  const vezes = new Map<ArrivingRider, number>()
  const buscas = new Map(
    riders.map((rider, i): [ArrivingRider, BuscaDoPassageiro] => {
      const chao = chaoDe(i)
      vezes.set(rider, vezDeSentar(rider, chao))
      if (chao === null) return [rider, semDona]
      const serve = (casa: Point): boolean => !chao.cortada(vehicle, casa)
      return [rider, { serve, seats: seatFinder(chao.mapa, vehicle, new Set(), keepClear, serve) }]
    }),
  )
  const procuras = [semDona, ...[...buscas.values()].filter((busca) => busca !== semDona)]
  // Quem achou a casa já a tem na lista dele: repetida, não muda nada.
  const ocupar = (casa: Point, size: number): void => {
    for (const { seats } of procuras) seats.take(casa, size)
  }
  ocupar(vehicle, vehicle.size)
  for (const seat of held) ocupar({ x: seat.x, y: seat.y }, seat.size)
  const reach = GATHER_MAX_RING * map.grid
  // Os do casco primeiro: quem vai ao lado não senta na casa deles.
  const alcanca = (rider: ArrivingRider, p: Point): boolean => {
    const busca = buscas.get(rider)
    return busca !== undefined && busca.serve(p) && busca.seats.reaches(p)
  }
  const noCasco = lugaresNoCasco(alcanca, vehicle, riders, map.grid)
  for (const [rider, lugar] of noCasco) if (rider.hidden !== true) ocupar(lugar, rider.size)
  const casaDe = (rider: ArrivingRider): Point => {
    const doCasco = noCasco.get(rider)
    if (doCasco !== undefined) return doCasco
    const { seats } = buscas.get(rider) ?? semDona
    const kept = { x: vehicle.x + rider.dx, y: vehicle.y + rider.dy }
    if (Math.max(Math.abs(rider.dx), Math.abs(rider.dy)) <= reach && seats.fits(kept, rider.size)) return kept
    return seats.takeNearest(rider.size) ?? { x: vehicle.x, y: vehicle.y }
  }
  const casas = new Map<ArrivingRider, Point>()
  for (const rider of [...riders].sort((a, b) => (vezes.get(a) ?? 0) - (vezes.get(b) ?? 0))) {
    const casa = casaDe(rider)
    casas.set(rider, casa)
    ocupar(casa, rider.size)
  }
  return riders.map((rider) => casas.get(rider) ?? { x: vehicle.x, y: vehicle.y })
}

/** Até onde procurar em volta do veículo: do meio de um casco largo, as casas de sempre ainda ficam embaixo dele. */
function aneisEmVoltaDo(vehicle: Token, grid: number): number {
  if (!temCorpo(vehicle)) return GATHER_MAX_RING
  const { comprimento, largura } = medidasDoCorpo(vehicle, grid)
  return Math.max(GATHER_MAX_RING, Math.ceil(Math.min(comprimento, largura) / 2 / grid) + 1)
}

/**
 * DESCER DO VEÍCULO pela tela do jogador: onde a ficha `rider` fica. Ao lado
 * do veículo, fica onde está. Em cima dele (encosta na ficha do veículo, a
 * conta de `seatIsTaken`), vai para a casa livre mais perto de onde está, pela
 * regra de `gatherSpots` (no chão, sem parede no meio, sem ficha em cima).
 * `ignore`: fichas que não contam como ocupadas — as que o jogador não vê:
 * desviar delas diria que há algo ali. Sem casa livre, fica onde está.
 *
 * Primeiro em TERRA FIRME (`ondeETerra`, 26/12/2026), como na saída pela
 * porta: quem está em cima da água vai para a margem. Sem terra por perto, a
 * água rasa que deixa passar (`ondeDaPe`). `null` = nem ela: não dá para
 * descer aqui. `escondidos`: a água e o abismo que não contam, na resposta a quem joga.
 * `podeFicar`, de quem chama, recusa casas: a recusada é pulada. `aneis`: até quantas casas procurar (de fábrica, até sair de baixo do casco).
 */
export function disembarkSpot(map: MapData, vehicle: Token, rider: Token, ignore: ReadonlySet<string> = new Set(), escondidos: EscondidosDoVeiculo = {}, podeFicar: (casa: Point) => boolean = () => true, aneis = aneisEmVoltaDo(vehicle, map.grid)): Point | null {
  const here = { x: rider.x, y: rider.y }
  const size = tokenSizeInSquares(rider)
  const aoLado = !seatIsTaken({ ...map, tokens: [vehicle] }, here, size)
  const lugar = (serve: (p: Point) => boolean): Point | null => (aoLado && serve(here) ? here : (gatherSpots(map, rider, [size], new Set([...ignore, rider.id]), [], (p) => podeFicar(p) && serve(p), aneis)[0] ?? null))
  const daPe = ondeDaPe(map, pisoDe(rider), rider, escondidos)
  return lugar(ondeETerra(map, pisoDe(rider), rider, escondidos)) ?? lugar(daPe) ?? (daPe(here) ? here : null)
}

/**
 * O MESTRE tira a ficha do veículo: em terra firme se houver, senão na casa livre mais perto, com água ou sem. `escondidos` e
 * `podeFicar`, como em `disembarkSpot`: a ficha de jogadora desce pela tela da dona.
 */
export function disembarkSpotDoMestre(map: MapData, vehicle: Token, rider: Token, escondidos?: EscondidosDoVeiculo, podeFicar?: (casa: Point) => boolean): Point {
  return disembarkSpot(map, vehicle, rider, undefined, escondidos, podeFicar) ?? gatherSpots(map, rider, [tokenSizeInSquares(rider)], new Set([rider.id]), [], podeFicar)[0] ?? { x: rider.x, y: rider.y }
}

/** Uma ficha que a reunião põe em volta do pino. */
export interface GatherMove {
  playerId: string
  name: string
  tokenId: string
  /** `true` = vem de OUTRA cena: atravessa pelo caminho do "Mandar para…" e o jogador lê o aviso. */
  travels: boolean
  /**
   * Viaja A BORDO do veículo `carriedBy`, que também está no plano e viaja da
   * mesma cena: quando o veículo chega, ela já chegou junto — só anda até a
   * casa reservada. Ausente = viaja por conta própria.
   */
  carriedBy?: string
  x: number
  y: number
  /**
   * LEVAR FICHA JUNTO: a ficha que leva esta, quando ela também viaja na
   * reunião e sai da MESMA cena. A travessia dela traz esta junto; esta só
   * assenta na casa planejada. Ausente = viaja (ou anda) por conta própria.
   */
  vemCom?: string
  /**
   * MONTARIA E FAMILIAR: as outras fichas do dono que vêm junto, cada uma numa
   * casa colada à dele. Ausente = só a ficha dele. Séquito que não coube fica
   * onde estava.
   */
  entourage?: EntourageSeat[]
}

/**
 * Quem não coube em volta do pino mas vai A BORDO de um veículo que coube e
 * viaja da mesma cena: a travessia do veículo o traz de qualquer jeito
 * (`adventureStore.transferToken` leva todo passageiro), e ele assenta onde
 * ela o põe, em volta do veículo. Não é "sem casa": a ficha não fica onde estava.
 */
export interface GatherRider {
  playerId: string
  name: string
  tokenId: string
  /** O veículo que o traz: está em `moves`, com casa. */
  carriedBy: string
}

export interface GatherPlan {
  moves: GatherMove[]
  /** Nomes de quem não coube em volta do pino: o mestre é avisado, e a ficha fica onde estava. */
  leftOut: string[]
  /** Sem casa, mas vem a bordo de um veículo que tem: chega com ele, sem casa reservada. */
  ridesAlong: GatherRider[]
  /** O que cada travessia leva junto para quem vem a bordo não sentar na casa de outro (`SeatHold`). */
  hold: SeatHold
}

/** Um jogador da lista "Reunir o grupo aqui": só quem tem ficha em alguma cena. */
export interface GatherCandidate {
  playerId: string
  name: string
  /** Cor da ficha (`#rrggbb`), a mesma bolinha do painel Grupo. */
  color: string
  /** Cena onde a ficha está (`null` = mapa solto): é por ela que a lista agrupa. */
  sceneId: string | null
  /** Nome da cena, que o MESTRE lê no grupo ("PC - Cais (3)"). Nunca vai ao jogador. */
  sceneLabel: string
  /**
   * Já está no pino: na cena dele, a até `GATHER_MAX_RING` casas (a grande, um pouco mais: `aneisDaGrande`). Vem no
   * grupo "Já aqui", por último e desmarcado — o caso comum é trazer quem
   * está longe, e quem já está em volta do pino não precisa andar.
   */
  alreadyHere: boolean
}

/** Rótulo de quem tem ficha numa cena que o mundo do host não abriu (arquivo falhou): ainda aparece, sem nome. */
const UNKNOWN_SCENE_LABEL = 'Outra cena'

/** A lista em ordem de chegada; `pin` é o pino da cena ABERTA, o que decide quem "já está aqui". */
export function gatherCandidates(members: readonly PartyMember[], world: HostWorld, pin: Point): GatherCandidate[] {
  const grid = world.open.map.grid
  return members.flatMap((member) => {
    if (member.token === null) return []
    const scene = sceneOf(member, world)
    // Casas inteiras (Chebyshev), como os anéis de `gatherSpots`: ficha de 2 casas senta na linha da grade, o arredondamento a põe no anel certo.
    const ring = Math.round(Math.max(Math.abs(member.token.x - pin.x), Math.abs(member.token.y - pin.y)) / grid)
    const tokenId = member.token.id
    const token = scene?.map.tokens.find((t) => t.id === tokenId)
    const lado = tokenSizeInSquares(token)
    const aneis = token !== undefined && passaDeUmaCasa(quemSenta(token)) ? aneisDaGrande(lado) : GATHER_MAX_RING
    return [
      {
        playerId: member.playerId,
        name: member.name,
        color: member.token.color,
        sceneId: scene === undefined ? member.sceneId : scene.sceneId,
        sceneLabel: scene?.name ?? member.sceneName ?? UNKNOWN_SCENE_LABEL,
        alreadyHere: scene === world.open && ring <= aneis,
      },
    ]
  })
}

/** Quem o mestre pode mandar a um achado da busca: só quem tem ficha em alguma cena; sem pino, sem cena. */
export type SendCandidate = Pick<GatherCandidate, 'playerId' | 'name' | 'color'>

/** A lista do "Mandar ficha para cá", em ordem de chegada. */
export function sendCandidates(members: readonly PartyMember[]): SendCandidate[] {
  return members.flatMap((member) => (member.token === null ? [] : [{ playerId: member.playerId, name: member.name, color: member.token.color }]))
}

/** O grupo de quem já está no pino: sempre o último da lista. */
export const GATHER_HERE_LABEL = 'Já aqui'

/** Um bloco da lista: uma cena (ou "Já aqui"), com a caixa que marca todos de uma vez. */
export interface GatherGroup {
  key: string
  /** "PC - Cais (3)": nome da cena e quantos jogadores há nela. */
  label: string
  alreadyHere: boolean
  candidates: GatherCandidate[]
}

/**
 * Agrupa a lista por cena, na ordem em que cada cena aparece pela primeira vez
 * (a ordem de chegada da ponte), com "Já aqui" por último. Dentro do grupo, a
 * ordem de chegada também.
 */
export function gatherGroups(candidates: readonly GatherCandidate[]): GatherGroup[] {
  const byKey = new Map<string, { name: string; alreadyHere: boolean; candidates: GatherCandidate[] }>()
  for (const candidate of candidates) {
    // Prefixos diferentes: uma cena de id "aqui" não se mistura com o grupo "Já aqui".
    const key = candidate.alreadyHere ? 'aqui' : `cena:${candidate.sceneId ?? ''}`
    const group = byKey.get(key)
    if (group !== undefined) group.candidates.push(candidate)
    else byKey.set(key, { name: candidate.alreadyHere ? GATHER_HERE_LABEL : candidate.sceneLabel, alreadyHere: candidate.alreadyHere, candidates: [candidate] })
  }
  const groups = [...byKey].map(([key, group]) => ({
    key,
    label: `${group.name} (${group.candidates.length})`,
    alreadyHere: group.alreadyHere,
    candidates: group.candidates,
  }))
  return [...groups.filter((g) => !g.alreadyHere), ...groups.filter((g) => g.alreadyHere)]
}

function sceneOf(member: PartyMember, world: HostWorld): HostScene | undefined {
  if (member.sceneId === null) return world.open.sceneId === null ? world.open : undefined
  return [world.open, ...world.background].find((scene) => scene.sceneId === member.sceneId)
}

/** `map` com `taken` ocupando casa, como fichas de mentira: casas já dadas nesta reunião cujas fichas ainda não chegaram. */
function withTakenSeats(map: MapData, taken: readonly Seated[]): MapData {
  const pseudo = taken.map((seat, index): Token => ({ id: `reunir:casa-${index}`, characterId: null, name: '', x: seat.point.x, y: seat.point.y, size: seat.size, image: null }))
  return { ...map, tokens: [...map.tokens, ...pseudo] }
}

/**
 * As casas do séquito em volta de `center` (a casa do dono), na ordem de
 * `tokens`. `taken` são as casas já dadas nesta reunião; cada casa dada aqui
 * entra nela, para o séquito do próximo dono não cair em cima. `pin` é o pino
 * da reunião: o séquito não senta nele nem cobre a cabeça (`pinClearance`).
 * `chao`: a cena como a dona a tem na tela (`ChaoDaReuniao`).
 */
function entourageSpots(chao: ChaoDaReuniao, center: LugarNoPiso, pin: Point, tokens: readonly Token[], moving: ReadonlySet<string>, taken: Seated[], lado: (token: Token) => number): EntourageSeat[] {
  if (tokens.length === 0) return []
  const seats = gatherSpots(withTakenSeats(chao.mapa, taken), center, tokens.map((token) => quemSenta(token, lado(token))), moving, pinClearance(pin), (casa) => !chao.cortada(center, casa))
  const placed: EntourageSeat[] = []
  tokens.forEach((token, index) => {
    const seat = seats[index] ?? null
    if (seat === null) return
    placed.push({ tokenId: token.id, x: seat.x, y: seat.y })
    taken.push({ point: seat, size: lado(token) })
  })
  return placed
}

/**
 * VEÍCULO QUE SÓ ANDA NA CENA DO PINO: onde fica cada passageiro `riders` (a
 * bordo e não marcado) quando o veículo `vehicle` assenta em `seat`. O passo
 * local o arrasta pelo mesmo deslocamento (`moveTokenWithVehicle`) sem olhar
 * casa ocupada; por isso a reunião escolhe a casa do veículo em que o arrasto
 * cai em casa livre. Quem a parede barra (`withRiders`) fica onde está e desce
 * do veículo: `stays`.
 *
 * `null` = a casa não serve para o veículo: um passageiro cobriria o pino
 * (`pinClearance`) ou cairia em cima de quem fica; com `allFollow`, também
 * quando alguém ficaria para trás.
 */
function localRiderSeats(map: MapData, vehicle: Token, riders: readonly Token[], seat: Point, pin: Point, allFollow: boolean): Companion[] | null {
  if (riders.length === 0) return []
  const dx = seat.x - vehicle.x
  const dy = seat.y - vehicle.y
  const follows = withRiders(map, new Set([vehicle.id]), dx, dy)
  if (allFollow && riders.some((rider) => !follows.has(rider.id))) return null
  const along = riders.map((rider): Companion => {
    const size = tokenSizeInSquares(rider)
    return follows.has(rider.id) ? { point: { x: rider.x + dx, y: rider.y + dy }, size, stays: false } : { point: { x: rider.x, y: rider.y }, size, stays: true }
  })
  const clear = pinClearance(pin)
  const stayers = along.filter((c) => c.stays)
  const blocked = along.some((c) => !c.stays && (coversKeepClear(clear, c.point, c.size, map.grid) || overlapsSeated(stayers, c.point, c.size, map.grid)))
  return blocked ? null : along
}

/**
 * A cena da reunião como uma jogadora a tem na tela: as paredes que valem para a casa dela, e o que a corta do pino sem aparecer. `presa`: a
 * casa sem saída que a tela dela não mostra, para quem chega de cima e não vem de casa nenhuma.
 */
export type ChaoDaReuniao = Pick<ChaoDaChegada, 'mapa' | 'cortada'> & Partial<Pick<ChaoDaChegada, 'presa'>>

/**
 * A ordem em que as fichas postas pelo mestre sentam: a de jogadora à vista, a de jogadora que o mestre escondeu, a sem dona. Quem não
 * está na tela das outras escolhe depois delas, e desvia.
 */
export function vezDeSentar(token: Pick<Token, 'hidden' | 'secret'>, chao: ChaoDaReuniao | null): number {
  if (chao === null) return 2
  return token.hidden === true || token.secret === true ? 1 : 0
}

/** Onde `chaoDe` pergunta por uma ficha da reunião: quem já está na cena anda no próprio andar; quem vem de outra chega no térreo (`sendPlayer`). */
export function ondeSeReune(ponto: Point, token: Token, viaja: boolean): LugarNoPiso {
  return { x: ponto.x, y: ponto.y, ...(viaja ? {} : { piso: token.piso }) }
}

/**
 * Plano da reunião dos `members` marcados em volta de `pin`, que mora na cena
 * ABERTA (é nela que o mestre clicou no pino). Quem já está na cena só anda;
 * quem está em outra viaja. Ficha que não coube fica de fora do plano — menos
 * a que vai a bordo de um veículo que coube: essa vem com ele (`ridesAlong`).
 *
 * MONTARIA E FAMILIAR (`PartyMember.entourageIds`) vêm junto, numa casa
 * colada à do dono. Os donos sentam PRIMEIRO, todos em volta do pino; o
 * séquito depois, em volta de cada dono — o pônei não toma de um jogador a
 * casa perto do pino. As escondidas pelo mestre, e o séquito delas, só depois
 * das outras com o delas (`vezDeSentar`): o pônei também não desvia delas.
 *
 * VEÍCULO QUE JÁ ESTÁ NA CENA DO PINO: quem vai a bordo sem estar marcado
 * (NPC, jogador que o mestre não marcou) anda arrastado pelo veículo, no
 * mesmo afastamento. O veículo só senta numa casa em que esse arrasto cai em
 * casa livre, fora do pino e das casas dos outros (`localRiderSeats`), e essas
 * casas entram em `hold` como as de todo mundo.
 *
 * FICHA GRANDE (28/12/2026): a de mais de uma casa e o veículo sentam onde o corpo não cobre a ponta nem a cabeça do pino
 * (`deixaOPinoLivre`), e para isso procuram um pouco mais longe. Desde 29/12/2026, também com o corpo inteiro fora da parede, e isto
 * ganha do pino livre: o pino coberto ainda se toca pela borda, e a ficha na parede parece erro.
 *
 * A TELA DE CADA UMA (28/12/2026): `chaoDe` dá a cena como a dona da ficha a
 * tem (`HostSession.chaoDaDona`), com `viaja` para quem vem de outra cena. A
 * casa de cada uma é procurada nela: ocupam casa as fichas que estão nesse mapa
 * e as casas já dadas a quem sentou antes (`vezDeSentar`). Sem ela, a cena inteira.
 */
export function planGather(members: readonly PartyMember[], world: HostWorld, pin: Point, chaoDe?: (token: Token, viaja: boolean) => ChaoDaReuniao | null | undefined): GatherPlan {
  const openMap = world.open.map
  const joining: { member: PartyMember; token: Token; entourage: Token[]; travels: boolean; vehicle: string | null }[] = []
  for (const member of members) {
    if (member.token === null) continue
    const tokenId = member.token.id
    const sceneMap = sceneOf(member, world)?.map
    const token = sceneMap?.tokens.find((t) => t.id === tokenId)
    if (sceneMap === undefined || token === undefined) continue
    const wanted = new Set(member.entourageIds ?? [])
    const entourage = sceneMap.tokens.filter((t) => t.id !== tokenId && wanted.has(t.id))
    const travels = member.sceneId !== world.open.sceneId
    // VEÍCULO: o veículo que a leva na cena de onde ela sai (só conta para quem viaja).
    const vehicle = travels ? (vehicleCarrying(sceneMap, tokenId)?.id ?? null) : null
    joining.push({ member, token, entourage, travels, vehicle })
  }
  // O veículo que também viaja no plano, da mesma cena, leva a ficha junto.
  const carriedBy = (j: (typeof joining)[number]): string | undefined =>
    j.vehicle !== null && joining.some((other) => other.travels && other.token.id === j.vehicle && other.member.sceneId === j.member.sceneId) ? j.vehicle : undefined
  // VEÍCULO QUE SÓ ANDA: quem vai a bordo dele sem estar marcado anda arrastado
  // pelo veículo no passo local (`moveTokenWithVehicle`), sem casa própria.
  const joiningIds = new Set(joining.map((j) => j.token.id))
  const riders = joining.map((j) => (j.travels ? [] : passengersOf(openMap, j.token.id).filter((r) => !joiningIds.has(r.id))))
  // Quem já está na cena vai sair do lugar, com o séquito e quem vai a bordo: as casas de onde saem não contam como ocupadas.
  const moving = new Set([
    ...joining.filter((j) => !j.travels).flatMap((j) => [j.token, ...j.entourage].map((t) => t.id)),
    ...riders.flat().map((r) => r.id),
  ])
  const cenaInteira: ChaoDaReuniao = { mapa: openMap, cortada: () => false }
  const chaos = joining.map((j) => chaoDe?.(j.token, j.travels) ?? null)
  const taken: Seated[] = []
  // TAMANHO AO ENTRAR (`lib/tamanhoAoEntrar.ts`): quem vem de outra cena chega
  // com o padrão da cena do pino, e a casa dele é procurada nesse lado. Quem já
  // está aqui só anda: o tamanho fica.
  const ladoNaReuniao = (token: Token, travels: boolean): number => (travels ? tamanhoAoEntrar(openMap, token) : tokenSizeInSquares(token))
  const casaDe = (j: (typeof joining)[number], index: number): Point | null => {
    const size = ladoNaReuniao(j.token, j.travels)
    const aboard = riders[index] ?? []
    const { mapa, cortada } = chaos[index] ?? cenaInteira
    const quem = quemSenta(j.token, size)
    const procurar = (serve: (casa: Point) => boolean, aneis: number, inteiro = false): { seat: Point; along: Companion[] } | null => {
      const seats = seatFinder(mapa, ondeSeReune(pin, j.token, j.travels), moving, [], (casa) => !cortada(pin, casa) && serve(casa), [...seatedTokens(mapa, moving), ...taken], aneis)
      // Primeiro a casa em que todos a bordo acompanham; sem ela, a em que quem a parede barra fica e desce.
      return (
        seats.takeNearestWith(quem, (seat) => localRiderSeats(openMap, j.token, aboard, seat, pin, true), inteiro) ??
        (aboard.length === 0 ? null : seats.takeNearestWith(quem, (seat) => localRiderSeats(openMap, j.token, aboard, seat, pin, false), inteiro))
      )
    }
    // A grande senta com o pino livre em volta do corpo dela; sem espaço para isso (o quarto pequeno), senta como as outras: ninguém fica de fora por ser grande.
    const pinoLivre = (casa: Point): boolean => deixaOPinoLivre(j.token, size, casa, pin, openMap.grid)
    const daGrande = (inteiro: boolean) => procurar(pinoLivre, aneisDaGrande(size), inteiro) ?? (inteiro ? procurar(() => true, aneisDaGrande(size), true) : null)
    const found = (passaDeUmaCasa(quem) ? (daGrande(true) ?? daGrande(false)) : null) ?? procurar(() => true, GATHER_MAX_RING)
    if (found === null) return null
    taken.push({ point: found.seat, size }, ...found.along.map((c) => ({ point: c.point, size: c.size })))
    return found.seat
  }
  const naVez = joining.map((j, index) => ({ j, index, vez: vezDeSentar(j.token, chaos[index] ?? null) }))
  const spots: (Point | null)[] = []
  const sequitos: EntourageSeat[][] = []
  for (const vez of [...new Set(naVez.map((quem) => quem.vez))].sort((a, b) => a - b)) {
    const juntas = naVez.filter((quem) => quem.vez === vez)
    for (const { j, index } of juntas) spots[index] = casaDe(j, index)
    for (const { j, index } of juntas) {
      const spot = spots[index] ?? null
      if (spot !== null) sequitos[index] = entourageSpots(chaos[index] ?? cenaInteira, ondeSeReune(spot, j.token, j.travels), pin, j.entourage, moving, taken, (token) => ladoNaReuniao(token, j.travels))
    }
  }
  const seated = new Set(joining.filter((_j, index) => (spots[index] ?? null) !== null).map((j) => j.token.id))
  const moves: GatherMove[] = []
  const leftOut: string[] = []
  const ridesAlong: GatherRider[] = []
  joining.forEach((j, index) => {
    const spot = spots[index] ?? null
    const vehicle = carriedBy(j)
    if (spot === null) {
      // O veículo que tem casa atravessa com todo passageiro a bordo: dizer
      // "ficou onde estava" de quem vai nele seria falso.
      if (vehicle !== undefined && seated.has(vehicle)) ridesAlong.push({ playerId: j.member.playerId, name: j.member.name, tokenId: j.token.id, carriedBy: vehicle })
      else leftOut.push(j.member.name)
      return
    }
    const vemCom = carrierTravelingAlong(j, joining)
    const move: GatherMove = {
      playerId: j.member.playerId,
      name: j.member.name,
      tokenId: j.token.id,
      travels: j.travels,
      x: spot.x,
      y: spot.y,
      ...(vemCom === null ? {} : { vemCom }),
      ...(vehicle === undefined ? {} : { carriedBy: vehicle }),
    }
    const entourage = sequitos[index] ?? []
    if (entourage.length > 0) move.entourage = entourage
    moves.push(move)
  })
  // LEVAR FICHA JUNTO e VEÍCULO: quem vem junto viaja DEPOIS de quem o leva.
  // Se fosse antes, chegaria sozinho a uma cena sem quem o leva, e a travessia
  // solta o vínculo (`adventureStore.transferToken`): a reunião desfaria o
  // que o mestre prendeu.
  const along = (move: GatherMove): number => (broughtBy(move).length === 0 ? 0 : 1)
  // Com o séquito: `entourageSpots` pôs em `taken` as casas dele também.
  const hold: SeatHold = { seats: taken.map((seat) => ({ x: seat.point.x, y: seat.point.y, size: seat.size })), keepClear: pinClearance(pin) }
  return { moves: [...moves].sort((a, b) => along(a) - along(b)), leftOut, ridesAlong, hold }
}

/**
 * A ficha que leva `j` e viaja na mesma reunião, saindo da mesma cena — é a
 * travessia dela que traz `j` junto. `null`: `j` vai por conta própria.
 */
function carrierTravelingAlong(j: { member: PartyMember; token: Token; travels: boolean }, joining: readonly { member: PartyMember; token: Token; travels: boolean }[]): string | null {
  const carrierId = carrierIdOf(j.token)
  if (!j.travels || carrierId === null) return null
  const carrier = joining.find((k) => k.token.id === carrierId)
  return carrier !== undefined && carrier.travels && carrier.member.sceneId === j.member.sceneId ? carrierId : null
}

/** O que a reunião precisa do mundo para acontecer. O App liga isto à ponte e à store; o teste, ao que quiser. */
export interface GatherEffects {
  /** A cena do pino (a aberta). `null` no mapa solto: aí ninguém viaja. */
  sceneId: string | null
  /** A travessia do "Mandar para…" com a casa já escolhida (e a do séquito). `false` = não deu (sala fechada, ficha sumiu). */
  bringFromOtherScene(playerId: string, sceneId: string, at: GatherArrival): boolean
  /** As fichas que já estão na cena andam juntas, num passo só do desfazer. */
  placeInScene(positions: { id: string; x: number; y: number }[]): void
}

/**
 * Aplica o plano. PRIMEIRO as travessias: `transferToken` reescreve o
 * histórico da cena do pino com a ficha que chega (é assim que o Ctrl+Z não a
 * duplica nem a devolve para a outra cena). DEPOIS, o passo único de quem já
 * estava aqui — por cima do histórico já reescrito, então desfazer esse passo
 * volta só as fichas locais para onde estavam, e as que vieram de longe ficam.
 * Devolve os nomes de quem não pôde vir.
 *
 * VEÍCULO: quem viaja a bordo de um veículo do plano viaja depois dele. Se ele
 * chegou, a ficha chegou junto (a travessia leva os passageiros) e só anda até
 * a casa reservada, no passo de quem já estava aqui; se não chegou, ela tenta
 * a travessia por conta própria. Sem isso, a travessia dela acharia a ficha
 * já na cena do pino e contaria como falha.
 */
export function applyGatherPlan(plan: GatherPlan, effects: GatherEffects): string[] {
  const failed: string[] = []
  const arrived = new Set<string>()
  // Quem veio junto de quem leva (LEVAR FICHA JUNTO) ou a bordo do veículo já
  // está na cena: só assenta na casa planejada, no mesmo passo de quem já
  // estava aqui. `planGather` põe quem traz antes de quem é trazido.
  const broughtAlong = new Set<string>()
  const cameAlong = (move: GatherMove): boolean => broughtBy(move).some((id) => arrived.has(id))
  for (const move of plan.moves) {
    if (!move.travels) continue
    if (cameAlong(move)) {
      broughtAlong.add(move.tokenId)
      continue
    }
    const at: GatherArrival = { x: move.x, y: move.y, hold: plan.hold, ...(move.entourage === undefined ? {} : { entourage: move.entourage }) }
    const ok = effects.sceneId !== null && effects.bringFromOtherScene(move.playerId, effects.sceneId, at)
    if (ok) arrived.add(move.tokenId)
    else failed.push(move.name)
  }
  // O séquito de quem já estava aqui anda no MESMO passo do desfazer. Quem
  // veio junto de quem leva só assenta; o séquito dele não atravessou.
  const local = plan.moves
    .filter((move) => !move.travels || broughtAlong.has(move.tokenId))
    .flatMap((move) => [
      { id: move.tokenId, x: move.x, y: move.y },
      ...(move.travels ? [] : (move.entourage ?? [])).map((seat) => ({ id: seat.tokenId, x: seat.x, y: seat.y })),
    ])
  if (local.length > 0) effects.placeInScene(local)
  // Sem casa reservada, quem vai a bordo só chega se o veículo chegou (e aí
  // fica onde a travessia o pôs); se o veículo não veio, ele também não.
  for (const rider of plan.ridesAlong) if (!arrived.has(rider.carriedBy)) failed.push(rider.name)
  return failed
}

/** Quem traz a ficha na travessia da reunião: quem a leva (LEVAR FICHA JUNTO) e o veículo em que ela vai. */
function broughtBy(move: GatherMove): string[] {
  return [move.vemCom, move.carriedBy].filter((id): id is string => id !== undefined)
}
