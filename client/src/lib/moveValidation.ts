import type { Abismo, Agua, Carimbo, FloorPiece, MapData, Prop, RegionPoint, Token, Wall } from '../types/map'
import type { Point } from '../pixi/world'
import { DEFAULT_DOOR_SLACK, findTokenPath, isDoorPassable, moveCrossesWall, paredeDaFresta } from './collision'
import { ehBeiraDaCaverna, ehParedeDeAbismo, ladoNaTela, semParedesDeAbismo } from './abismo'

import { aguaQueBarra } from './agua/regra'
import { pisoDe } from './pisos'
import { pointInRing } from './floorContour'
import { compileFloor, pieceBounds, type CompiledFloor } from './floorSdf'
import { chaoQueLimita } from './offFloor'
// Direto das peças, não da fachada `fogFilter`: ela reexporta `nevoa/vidaParaJogador`, que chega
// em `regras/vida/onda` → `pisos` → `carry` → aqui, e fechava um ciclo de import.
import type { ChaoDaChegada } from './nevoa/chegadaDela'
import { terrenoDeQuemJoga } from './nevoa/chaoEscondido'
import { abismoEscondidoDosJogadores, aguaEscondidaDosJogadores, carimboEscondidoDosJogadores, mapaDoPasso, objetoEscondidoDosJogadores } from './nevoa/escondidoDosJogadores'
import { playerHiddenRings, type QuemVe } from './nevoa/salaSecreta'
import { semParedesDeObjeto } from './obstaculosDeObjeto'
import { findOccupant, passoMaximoDaFicha, tokensOccupy } from './movementRules'
import { passoEmBatalha, type PedidoEmBatalha } from './batalha/movimentoEmBatalha'
import type { Casa, ParedeDoPasso } from './batalha/blocos'
import { bordaDoMapa, dentroDaBorda, dentroDoMapa, trechoNaBorda, trechosNaBorda } from '../regras/bordaDoMapa'
import { estaCongelada } from '../regras/congelado'
import { aguaEVaoDoPasso, juntarAguaEVao } from '../regras/movimento/aguaEVao'
import { disputamACasa } from '../regras/movimento/altura'
import { ponteDepoisDoPasso, quemAPonteSepara, sobrePonteDoRelevo } from '../regras/relevo/altura'
import { ateOndeOCustoDeixa, custoEntreCasas } from '../regras/movimento/custo'
import { atravessaAAgua, atravessaOBuraco } from '../regras/movimento/jeito'
import { paredesDoChaoParaAFicha, paredesParaAndarDaFicha } from '../regras/movimento/paredes'
import { comOsCascos } from '../regras/veiculo/casco'
import { saidaDoComodoSemPorta } from '../regras/movimento/saidaDoComodo'
import { paredesComVaoDasPortas } from '../regras/vaoDaPorta'
import { terrenoDaCena, type TerrenoDaCena } from '../regras/movimento/terreno'
import { vaoQueBarra, vaoVistoQueBarra } from '../regras/plataforma'
import type { PlataformaVista } from '../types/mapa/plataformas'
import { passoDoVeiculo } from './vehicle'

/**
 * Validação autoritativa de movimento de token (modo jogador). O servidor/host
 * chama isto antes de aplicar o pedido; o cliente do jogador nunca é confiável.
 * Colisão é calculada pelo centro do token (`token.x`, `token.y`).
 */

export interface TokenMoveRequest {
  playerId: string
  tokenId: string
  x: number
  y: number
}

/**
 * `occupied`: a cena liga "Fichas ocupam espaço" e o destino cai sobre outra ficha ('Lugar ocupado').
 * `congelado`: CONGELAR FICHA — o mestre congelou a ficha (`Token.congelado`),
 * ou uma que iria presa a ela (a bordo, levada; a sessão confere, `lib/congelar.ts`).
 * `a_bordo`: VEÍCULO — a ficha vai a bordo e não é a motorista (`driverOf`): quem
 * vai de passageiro não anda; desce primeiro (a sessão confere, `net/hostSession.ts`).
 * `objeto`: OBJETO QUE BARRA (`lib/obstaculosDeObjeto.ts`) — o passo passaria
 * se não fosse a forma de um objeto no caminho ('Objeto no caminho'). Só do
 * objeto que o jogador está vendo (`TokenMoveOptions.objetoAVista`); o que ele
 * não vê barra igual e responde `wall`.
 */
export type TokenMoveRejection =
  | 'unknown_token'
  | 'not_owner'
  | 'locked'
  | 'congelado'
  | 'outside_map'
  | 'wall'
  | 'outside_floor'
  | 'occupied'
  | 'a_bordo'
  | 'objeto'
  /** ÁGUA com "Barra a passagem" no caminho (`lib/agua/regra.ts`). */
  | 'agua'
  /** ABISMO no caminho (`lib/abismo.ts`): a ficha do jogador não entra no buraco. */
  | 'abismo'
  /** O veículo que "Só anda na água" ia para a terra (`regras/veiculo/naAgua.ts`; a sessão confere). */
  | 'fora_da_agua'

/**
 * Por que o movimento aceito parou em outro lugar que não o pedido.
 * `nearest_floor`: a ficha estava sem chão debaixo (o mestre apagou ou mudou
 * o chão) e foi levada ao chão mais próximo que ela alcança.
 */
export type TokenMoveLanding = 'nearest_floor'

/**
 * `blocos`: só no MODO BATALHA — os blocos que este movimento andou (`lib/batalha/movimentoEmBatalha.ts`). `custo`: quanto
 * ele gasta do Movimento, quando o terreno pesa e a conta difere dos blocos.
 */
export type TokenMoveResult =
  | { ok: true; x: number; y: number; landing?: TokenMoveLanding; blocos?: number; custo?: number; caminho?: readonly Casa[] }
  | { ok: false; reason: TokenMoveRejection }

export interface TokenMoveOptions {
  /** Mestre: sem passo máximo e sem ocupação. */
  isHost?: boolean
  /**
   * Fichas que contam para "Fichas ocupam espaço". O host passa só as que o
   * JOGADOR enxerga (o recorte dele): ficha oculta, secreta ou na névoa não
   * pode recusar, porque a recusa diria que há alguém ali. Ausente = todas.
   */
  occupants?: readonly Token[]
  /**
   * MODO BATALHA (fatia B4): a cena está em batalha. O destino vai para o
   * centro da casa, os blocos contam pelo menor caminho legal e a resposta
   * leva `blocos` (`lib/batalha/movimentoEmBatalha.ts`). `paredesDoJogador`: as
   * paredes do recorte que ESTE jogador recebeu, no piso da ficha (o caminho é
   * o que ele faria; o host o anda com as paredes de `map`). Ausente = fora da
   * batalha. Não vale para o mestre (`isHost`).
   */
  batalha?: {
    paredesDoJogador: readonly Wall[]
    /** B6: devolve também as casas andadas (`caminho`), para a prévia desenhar. O host não pede. */
    comCaminho?: boolean
    /**
     * L7 (MUR): as paredes da Muralha de pé (`paredesDaMuralha` em `lib/batalha/zona.ts`). Valem como parede que o
     * jogador conhece e que o host anda: o caminho dá a volta, e a casa dela recusa com `wall`. Ausente = sem Muralha.
     */
    muralha?: readonly ParedeDoPasso[]
    /** Os poços de plataforma da última tela dele (`plataformasVistas`): os outros seguram calados, como a parede que ele não vê. Ausente = todos à vista. */
    vaosDoJogador?: readonly PlataformaVista[]
  }
  /**
   * OBJETO QUE BARRA (`lib/obstaculosDeObjeto.ts`): o HOST diz quais objetos
   * ESTE jogador está recebendo (os da última tela dele). O objeto fora dela
   * (névoa, escuro) barra do mesmo jeito, mas a recusa é `wall`, a mesma da
   * parede que ele não vê: `objeto` contaria que ali há um objeto. Ausente =
   * todo objeto do mapa está à vista (a tela do próprio jogador, em que o mapa
   * já é o recorte). Em batalha a recusa `objeto` sai só de `paredesDoJogador`,
   * que o host monta com os objetos dessa mesma tela.
   */
  objetoAVista?: (prop: Prop) => boolean
  /**
   * VEÍCULO DIRIGIDO PELO JOGADOR (construções, 12/11/2026, decisão do mestre): o passo do veículo é o do mestre
   * (`isHost`: sem passo máximo, sem ocupação), mas os objetos que barram seguram o veículo como seguram a ficha
   * do jogador, com o mesmo "nunca prender" (pela posição do veículo) e o mesmo filtro do que os jogadores não
   * recebem. Sem `isHost` não muda nada (o jogador já é barrado).
   */
  objetosBarram?: boolean
  /**
   * ÁGUA QUE BARRA (`lib/agua/regra.ts`), o par de `objetoAVista`: o HOST diz quais águas ESTE jogador está
   * recebendo (as da última tela dele). A que está fora dela (névoa, escuro, teto fechado) barra do mesmo
   * jeito, mas a recusa é `wall`: `agua` contaria que ali há água. Ausente = toda água do mapa está à vista. `p`: o
   * ponto em que ela barra; do mar com terra (`Agua.ilhas`), que enche o mapa, ela só conhece um pedaço.
   * A que o recorte nunca entrega (camada, zona oculta, sala secreta) nem barra (`aguaEscondidaDosJogadores`).
   */
  aguaAVista?: (agua: Agua, p?: RegionPoint) => boolean
  /** ABISMO, o par de `objetoAVista`: o que ele não está vendo barra igual e responde `wall`; `abismo` contaria que ali há um buraco. Ausente = todos à vista. */
  abismoAVista?: (abismo: Abismo) => boolean
  /** PLATAFORMA NO AR, o par de `abismoAVista`: as que estão com a moldura na última tela dele. Ausente = todas à vista. */
  chaoAVista?: (peca: FloorPiece) => boolean
  /** O ABISMO DA CAVERNA não é peça do mapa: é a beira que nasce das células dela. O mesmo par, por trecho de beira (`ladoNaTela`). Ausente = todas à vista. */
  beiraAVista?: (beira: Wall) => boolean
  /** O VÃO DA PLATAFORMA, o par de `abismoAVista`: os da última tela dele. Ausente = todos à vista. */
  vaosAVista?: readonly PlataformaVista[]
  /** As salas secretas que ele já descobriu (`PlayerMemory.secretRooms`): o barranco e o vão de dentro delas estão na tela dele, e seguram. A que ele pisa abre sozinha. */
  salasAbertas?: ReadonlySet<string>
  /** No passo do veículo, as fichas de quem dirige (`QuemVe.dela`). A pé, a posse já as diz. */
  dela?: QuemVe['dela']
  /**
   * SAÍDA DO CÔMODO SEM PORTA (28/12/2026): o chão que ela tem na tela (`lib/nevoa/chegadaDela.ts`), perguntado só quando a fresta é
   * a única saída. O cômodo é contado nele, e a fresta nunca leva para dentro da sala secreta que ela não abriu. Ausente = o próprio
   * mapa (a tela dela, em que o mapa já é o recorte).
   */
  chaoDaTela?: () => Pick<ChaoDaChegada, 'mapa' | 'naSecreta'>
  /**
   * O CASCO POUSADO (30/12/2026, `regras/veiculo/casco.ts`): as fichas cujo casco segura o passo a pé. O host passa só as da última tela
   * dele: a recusa por um dirigível que ele não vê contaria que está ali. Ausente = as mesmas de `occupants`.
   */
  cascos?: readonly Token[]
  /** TERRENO CUSTA MAIS (22/12/2026, item 22): o custo para ESTE jogador (o host monta na tela dele). Ausente = o do próprio mapa. */
  terreno?: TerrenoDaCena
}

/** Fração da célula entre amostras do trajeto: garante corredor de 1/4 de célula detectado. */
const SAMPLES_PER_CELL = 4
/** Passo mínimo de amostragem, em px de mundo, para grade inválida (0 ou negativa). */
const MIN_SAMPLE_STEP = 1
/** Teto de amostras do trajeto: coordenada hostil nunca vira laço gigante no mestre. */
export const MAX_PATH_SAMPLES = 10_000

function isInsideMap(map: MapData, x: number, y: number): boolean {
  return dentroDoMapa(map, { x, y })
}

/** A que distância o raio que sai de `from` entra no mapa: 0 para quem já está nele; `null` = ele não passa por aqui. */
function entradaNoMapa(map: MapData, from: Point, { dx, dy }: Direction): number | null {
  if (isInsideMap(map, from.x, from.y)) return 0
  const borda = bordaDoMapa(map)
  const longe = Math.abs(from.x) + Math.abs(from.y) + borda.largura + borda.altura
  const dentro = trechoNaBorda(borda, { x1: from.x, y1: from.y, x2: from.x + dx * longe, y2: from.y + dy * longe })
  return dentro === null ? null : Math.hypot(dentro.x1 - from.x, dentro.y1 - from.y) + RING_EXIT_EPSILON
}

/** Direções fixas (espaçadas por igual) em que se procura o chão mais próximo de uma ficha sem chão. */
const RESCUE_DIRECTIONS = 64
/**
 * Teto de direções do resgate somando as fixas e as miradas (pontas de parede,
 * peças de chão): mapa com milhares de paredes nunca vira laço gigante no mestre.
 */
const MAX_RESCUE_RAYS = 2048
/** Quanto o raio mirado passa ao lado da ponta de uma parede, em px: sai pelo vão sem raspar na ponta. */
const WALL_END_CLEARANCE = 1
/** Teto de amostras POR direção: mapa hostil (enorme, grade 1) nunca vira laço gigante no mestre. */
const MAX_RESCUE_SAMPLES_PER_DIRECTION = 512
/** Quanto a ficha entra além da borda do chão achado, em fração da célula: não fica equilibrada na linha. */
const RESCUE_INSET_CELLS = 0.25

function sampleStep(map: MapData): number {
  return Math.max(map.grid / SAMPLES_PER_CELL, MIN_SAMPLE_STEP)
}

interface FloorHit {
  x: number
  y: number
  distance: number
}

/** Quanto a marcha passa da borda de uma área escondida ao sair dela, em px: basta para o ponto cair fora do anel. */
const RING_EXIT_EPSILON = 0.01

/**
 * Menor `s > t` em que o raio `from + (dx, dy)·s` cruza a borda de algum dos
 * `rings`; `null` se não cruza nenhuma. Entre `t` e esse `s` o raio não entra
 * nem sai de área escondida nenhuma.
 */
function nextRingCrossing(from: Point, dx: number, dy: number, t: number, rings: readonly RegionPoint[][]): number | null {
  let best: number | null = null
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[j]
      const b = ring[i]
      const ex = b.x - a.x
      const ey = b.y - a.y
      const denom = dx * ey - dy * ex
      if (denom === 0) continue // raio paralelo à aresta: não a cruza
      const ax = a.x - from.x
      const ay = a.y - from.y
      const s = (ax * ey - ay * ex) / denom
      const u = (ax * dy - ay * dx) / denom
      if (u < 0 || u > 1 || s <= t) continue
      if (best === null || s < best) best = s
    }
  }
  return best
}

/**
 * Primeiro ponto de chão PERMITIDO na direção (dx, dy) a partir de `from`,
 * andando pelo campo de distância. Chão dentro de `hidden` (escondido do
 * jogador) não encerra a marcha: ela o atravessa, porque o chão livre logo
 * atrás dele continua sendo o mais próximo naquela direção. A travessia salta
 * direto para a próxima borda de área escondida, então o tamanho da zona não
 * consome o teto de amostras (cada travessia gasta uma amostra por borda cruzada).
 */
function marchToFloor(
  map: MapData,
  compiled: CompiledFloor,
  from: Point,
  dx: number,
  dy: number,
  hidden: readonly RegionPoint[][],
): FloorHit | null {
  const step = sampleStep(map)
  // Lipschitz ≥ 1 por construção; a guarda só impede divisão que pule chão se um dia vier 0 ou NaN.
  const lipschitz = compiled.lipschitz >= 1 ? compiled.lipschitz : 1
  const inset = map.grid * RESCUE_INSET_CELLS
  const allowed = (x: number, y: number): boolean => !hidden.some((ring) => pointInRing({ x, y }, ring))
  // Quem ficou além da borda procura o chão a partir de onde o raio entra no mapa.
  const entrada = entradaNoMapa(map, from, { dx, dy })
  if (entrada === null) return null
  let t = entrada
  for (let i = 0; i < MAX_RESCUE_SAMPLES_PER_DIRECTION; i += 1) {
    const x = from.x + dx * t
    const y = from.y + dy * t
    if (!isInsideMap(map, x, y)) return null
    const d = compiled.sample(x, y)
    if (d <= 0) {
      if (allowed(x, y)) {
        // Entra um pouco além da borda, se ali ainda for chão permitido (sala mais fina que a folga fica na borda mesmo).
        const ix = x + dx * inset
        const iy = y + dy * inset
        if (isInsideMap(map, ix, iy) && compiled.sample(ix, iy) <= 0 && allowed(ix, iy)) {
          return { x: ix, y: iy, distance: t + inset }
        }
        return { x, y, distance: t }
      }
      // Dentro de área escondida tudo até a próxima borda dela também é escondido: salta até lá.
      const exit = nextRingCrossing(from, dx, dy, t, hidden)
      t = exit === null ? t + step : exit + RING_EXIT_EPSILON
      continue
    }
    // Fora do chão, `d / lipschitz` nunca pula chão (a distância não cai mais rápido que isso).
    t += Math.max(d / lipschitz, step)
  }
  return null
}

interface Direction {
  dx: number
  dy: number
}

/** Direção unitária de `from` até `to`; `null` se coincidem ou a conta não é finita. */
function directionTo(from: Point, to: Point): Direction | null {
  const vx = to.x - from.x
  const vy = to.y - from.y
  const length = Math.hypot(vx, vy)
  if (!(length > 0) || !Number.isFinite(length)) return null
  return { dx: vx / length, dy: vy / length }
}

/**
 * Direções em que o resgate procura chão: as fixas, mais as miradas.
 *
 * As fixas sozinhas deixam a ficha presa quando o chão só é alcançado por uma
 * fresta mais estreita que o espaço entre dois raios vizinhos: o vão de uma
 * parede lá longe, ou uma sala estreita e distante. Toda fresta entre paredes
 * é limitada por ponta SOLTA de parede (que não emenda em outra parede que
 * barra), então um raio rente a cada lado de cada ponta solta passa por ela; e
 * um raio para o centro de cada peça de chão acha a peça estreita que caiu
 * entre dois raios fixos.
 *
 * Alvo que a ficha não enxerga (parede no meio) não vira raio: tudo que ele
 * acharia está atrás daquela parede. Com a regra da ponta solta, é o que
 * mantém o custo perto do das direções fixas em mapa cheio de salas muradas.
 */
function rescueDirections(map: MapData, from: Point): Direction[] {
  const directions: Direction[] = []
  for (let i = 0; i < RESCUE_DIRECTIONS; i += 1) {
    const angle = (i / RESCUE_DIRECTIONS) * 2 * Math.PI
    directions.push({ dx: Math.cos(angle), dy: Math.sin(angle) })
  }
  const blockers = paredesComVaoDasPortas(map.walls).filter((wall) => wall.blocksMove && !isDoorPassable(wall.door))
  const seen = (target: Point): boolean => !blockers.some((wall) => moveCrossesWall(from, target, wall))
  const aimAt = (target: Point): void => {
    if (directions.length >= MAX_RESCUE_RAYS || !seen(target)) return
    const direction = directionTo(from, target)
    if (direction !== null) directions.push(direction)
  }
  for (const piece of map.floor) {
    if (piece.hidden || piece.op !== 'add') continue
    const b = pieceBounds(piece)
    aimAt({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 })
  }
  // Quantas paredes que barram terminam em cada ponto: 1 é ponta solta (borda de vão).
  const endKey = (x: number, y: number): string => `${x},${y}`
  const endCount = new Map<string, number>()
  for (const wall of blockers) {
    for (const key of [endKey(wall.x1, wall.y1), endKey(wall.x2, wall.y2)]) endCount.set(key, (endCount.get(key) ?? 0) + 1)
  }
  for (const wall of blockers) {
    for (const end of [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ]) {
      if (endCount.get(endKey(end.x, end.y)) !== 1) continue
      const toEnd = directionTo(from, end)
      if (toEnd === null) continue
      // Perpendicular ao raio: um alvo de cada lado da ponta.
      aimAt({ x: end.x - toEnd.dy * WALL_END_CLEARANCE, y: end.y + toEnd.dx * WALL_END_CLEARANCE })
      aimAt({ x: end.x + toEnd.dy * WALL_END_CLEARANCE, y: end.y - toEnd.dx * WALL_END_CLEARANCE })
    }
  }
  return directions
}

/** O trajeto da ficha, de onde ela está até `para`, contra estas paredes; `null` = barrado. */
type CaminhoDaFicha = (para: Point, paredes: readonly Wall[]) => Point[] | null

/**
 * `findTokenPath`, mais a saída de quem já está num cômodo sem porta: a fresta estreita segura o passo de todos, menos o
 * dela (`regras/movimento/saidaDoComodo.ts`). A pergunta do cômodo só roda quando foi a fresta que barrou.
 */
function caminhoDaFicha(map: MapData, piso: number, from: Point, chaoDaTela: TokenMoveOptions['chaoDaTela']): CaminhoDaFicha {
  let saida: ReturnType<typeof saidaDoComodoSemPorta> | null = null
  return (para, paredes) => {
    const caminho = findTokenPath(from, para, paredes, map.grid)
    if (caminho !== null) return caminho
    const pelaFresta = findTokenPath(from, para, paredes, map.grid, 'abertas')
    if (pelaFresta === null) return null
    const dela = chaoDaTela?.()
    if (dela?.naSecreta(para) === true) return null
    saida ??= saidaDoComodoSemPorta(dela?.mapa ?? map, piso, from)
    return saida.levaAte(para) ? pelaFresta : null
  }
}

/**
 * Chão mais próximo que a ficha em `from` (fora do chão) alcança: sem
 * atravessar parede, e fora de zona oculta e sala secreta que não contêm a
 * própria ficha. O ponto volta para o jogador (é onde a ficha dele passa a
 * estar); um ponto de chão escondido diria que ali existe chão.
 *
 * Sala com teto é destino permitido, como no movimento normal
 * (`validateTokenMove` não consulta teto): é entrando que o teto abre.
 */
function findNearestFloor(map: MapData, compiled: CompiledFloor, from: Point, caminho: CaminhoDaFicha): Point | null {
  const hidden = playerHiddenRings(map).filter((ring) => ring.length >= 3 && !pointInRing(from, ring))
  const hits: FloorHit[] = []
  for (const { dx, dy } of rescueDirections(map, from)) {
    const hit = marchToFloor(map, compiled, from, dx, dy, hidden)
    if (hit !== null) hits.push(hit)
  }
  hits.sort((a, b) => a.distance - b.distance)
  for (const hit of hits) {
    const point = { x: hit.x, y: hit.y }
    if (caminho(point, paredesComVaoDasPortas(map.walls)) === null) continue
    return point
  }
  return null
}

function pathStaysOnFloor(map: MapData, compiled: CompiledFloor, fromX: number, fromY: number, toX: number, toY: number): boolean {
  // Sem peça 'add' visível não há chão para restringir o movimento.
  if (!compiled.bounds) return true
  const step = sampleStep(map)
  const length = Math.hypot(toX - fromX, toY - fromY)
  const wanted = Math.ceil(length / step)
  const segments = Number.isFinite(wanted) ? Math.min(MAX_PATH_SAMPLES, Math.max(1, wanted)) : MAX_PATH_SAMPLES
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    if (compiled.sample(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t) > 0) return false
  }
  return true
}

/**
 * As travas que seguram a ficha de um JOGADOR, qualquer que seja o jeito de
 * andar: o passo (`validateTokenMove`), a troca de piso pela escada
 * (`handleTokenPiso` no host) e o "Subir"/"Descer" do veículo. Cadeado do
 * mestre e ficha CONGELADA pelo mestre (o cadeado vence: segura mais). O
 * mestre não passa por aqui. `estaCongelada` vem de `regras/congelado.ts`,
 * que não importa nada (o `lib/congelar.ts` puxa este arquivo pelo `carry`).
 */
export function travaDaFichaDoJogador(token: Pick<Token, 'locked' | 'congelado'>): 'locked' | 'congelado' | null {
  if (token.locked) return 'locked'
  if (estaCongelada(token)) return 'congelado'
  return null
}

export function validateTokenMove(
  mapa: MapData,
  request: TokenMoveRequest,
  ownership: Record<string, string[]>,
  options: TokenMoveOptions = {},
): TokenMoveResult {
  const token = mapa.tokens.find((t) => t.id === request.tokenId)
  if (!token) return { ok: false, reason: 'unknown_token' }

  if (!options.isHost) {
    const owned = ownership[request.playerId] ?? [] // jogador sem entrada no mapa de posse não possui nada
    if (!owned.includes(token.id)) return { ok: false, reason: 'not_owner' }
    const trava = travaDaFichaDoJogador(token)
    if (trava !== null) return { ok: false, reason: trava }
  }

  // PAREDE NA ZONA, BARRANCO E VÃO DA PLATAFORMA que o recorte nunca entrega: para quem joga, não estão ali.
  // O veículo não abre sala: quem abre é a ficha, e o host já sabe quais (`salasAbertas`).
  const quem: QuemVe = options.isHost ? { olhos: [], dela: options.dela } : { olhos: [token], dela: mapa.tokens.filter((t) => ownership[request.playerId]?.includes(t.id)) }
  const map = options.isHost && options.objetosBarram !== true ? mapa : mapaDoPasso(mapa, token, { ...quem, descobertas: options.salasAbertas })
  // Parada onde está não é passo para fora: assim o host pergunta só pela posse e pela trava de quem dirige além da borda.
  const parada = request.x === token.x && request.y === token.y
  if (!parada && !isInsideMap(map, request.x, request.y)) return { ok: false, reason: 'outside_map' }

  const from = { x: token.x, y: token.y }
  // Passo máximo da cena: o jogador anda até o último ponto do alcance, na
  // direção que pediu. Parede e chão são checados no trecho que ele anda DE
  // FATO — obstáculo além do alcance não recusa um passo que nem chega lá.
  // LENTO (Fase 3): a ficha com a pastilha anda metade do passo (`passoMaximoDaFicha`), aqui e na batalha abaixo.
  const passoDaFicha = passoMaximoDaFicha(map, { ...token, passoDoBarco: Math.max(token.passoDoBarco ?? 0, passoDoVeiculo(map, token.id)) })
  const terreno = options.terreno ?? terrenoDaCena(map, token)
  const to = options.isHost ? { x: request.x, y: request.y } : ateOndeOCustoDeixa(map, terreno, from, { x: request.x, y: request.y }, passoDaFicha)
  // FORA DO CHÃO: na cena livre nenhuma peça limita (`chaoQueLimita`), e as três travas do chão abaixo não seguram.
  const compiled = compileFloor(chaoQueLimita(map))
  // BARRANCO (`lib/barranco.ts`): a linha do barranco do piso da ficha segura o passo como parede que deixa ver. O jeito de
  // andar e a altura dela entram aqui e nas de baixo (`regras/movimento/paredes.ts`).
  const doChao = paredesDoChaoParaAFicha(map.walls, map, token)
  // ALÉM DA BORDA DO MAPA: a ficha que ficou do lado de fora só tem de voltar, e nada de lá a segura (`mapaDoPasso`). Aqui saem as
  // linhas que nascem do relevo e a água de lá, que o mapa do passo ainda leva inteiros.
  const naMaoDoMestre = options.isHost === true && options.objetosBarram !== true
  const borda = bordaDoMapa(map)
  const alem = (p: Point): boolean => !naMaoDoMestre && !dentroDaBorda(borda, p)
  const voltando = alem(token)
  const semObjetos = voltando ? trechosNaBorda(borda, doChao) : doChao
  /** As paredes de andar, até a borda para quem volta. A lista sem objeto nenhum segue sendo a mesma de `semObjetos`. */
  const ateABorda = (lista: Wall[]): Wall[] => (lista === doChao ? semObjetos : voltando ? trechosNaBorda(borda, lista) : lista)
  // OBJETO QUE BARRA (`lib/obstaculosDeObjeto.ts`): só o JOGADOR; o mestre atravessa sempre. A ficha que
  // começa dentro de um objeto ignora as paredes dele (nunca fica presa), e o objeto que o recorte não
  // entrega a ele (camada, zona oculta, sala secreta) não barra: a recusa contaria que ele existe.
  let testeDoEscondido: ((prop: Prop) => boolean) | null = null
  const escondido = (prop: Prop): boolean => (testeDoEscondido ??= objetoEscondidoDosJogadores(map))(prop)
  // O CARIMBO que barra segue a mesma regra (auditoria de 16/11/2026): o escondido dele não segura o passo.
  let testeDoCarimbo: ((carimbo: Carimbo) => boolean) | null = null
  const carimboEscondido = (carimbo: Carimbo): boolean => (testeDoCarimbo ??= carimboEscondidoDosJogadores(map))(carimbo)
  // O ABISMO (16/11/2026) também: o que o recorte nunca entrega a ele não segura o passo.
  let testeDoAbismo: ((abismo: Abismo) => boolean) | null = null
  const abismoEscondido = (abismo: Abismo): boolean => (testeDoAbismo ??= abismoEscondidoDosJogadores(map))(abismo)
  // A PLATAFORMA NO AR (30/12/2026), idem: a beira segue o Chão, as Salas, os desenhos e a tinta que ele recebe.
  const terrenoDele = terrenoDeQuemJoga(map)
  // A ÁGUA QUE BARRA, idem. Quem nada ou voa atravessa: para ela a água é como a que não existe, e a recusa nunca sai.
  let testeDaAgua: ((agua: Agua) => boolean) | null = null
  const aguaEscondidaDele = (agua: Agua, p: RegionPoint): boolean => (voltando && alem(p)) || atravessaAAgua(token, agua) || (testeDaAgua ??= aguaEscondidaDosJogadores(map))(agua)
  const comCascos = (lista: Wall[]): Wall[] => (options.isHost ? lista : comOsCascos(lista, map, token, options.cascos ?? options.occupants))
  const paredes = naMaoDoMestre ? semObjetos : ateABorda(comCascos(paredesParaAndarDaFicha(map.walls, map, token, { objeto: escondido, carimbo: carimboEscondido, abismo: abismoEscondido, terreno: terrenoDele })))
  // O abismo da caverna já está nas paredes do chão, com objeto no mapa ou sem.
  const temAbismo = paredes.some((w) => ehParedeDeAbismo(w.id))
  const caminho = caminhoDaFicha(map, pisoDe(token), from, options.chaoDaTela)

  // O chão sumiu debaixo da ficha (o mestre apagou ou mudou o chão): todo
  // trajeto partiria de fora do chão e seria recusado para sempre. O arrasto
  // leva a ficha ao chão mais próximo, e `landing` conta o porquê.
  if (compiled.bounds && compiled.sample(from.x, from.y) > 0) {
    const landing = findNearestFloor(map, compiled, from, caminho)
    if (landing === null) return { ok: false, reason: 'outside_floor' }
    return { ok: true, x: landing.x, y: landing.y, landing: 'nearest_floor' }
  }

  // MODO BATALHA: centro da casa, blocos pelo menor caminho legal (o mestre anda livre).
  if (!options.isHost && options.batalha !== undefined) {
    const separa = quemAPonteSepara(map, token)
    const occupants = (options.occupants ?? map.tokens).filter((outra) => disputamACasa(outra, token) && separa?.(outra) !== true)
    // L7 (MUR): a Muralha entra nas duas listas, e também nas contas de "foi o abismo / foi o objeto" abaixo.
    const muralha = options.batalha.muralha ?? []
    const comAMuralha = (lista: readonly ParedeDoPasso[]): readonly ParedeDoPasso[] => (muralha.length === 0 ? lista : [...lista, ...muralha])
    // ÁGUA QUE BARRA e POÇO DA PLATAFORMA (`regras/movimento/aguaEVao.ts`): como fora da batalha, mais abaixo, casa a casa.
    const { noHost, paraOJogador } = aguaEVaoDoPasso(map, token, {
      aguaEscondida: aguaEscondidaDele,
      ponteEscondida: escondido,
      aguaAVista: options.aguaAVista,
      vaosDoJogador: options.batalha.vaosDoJogador,
    })
    const paredesDoJogador = voltando ? trechosNaBorda(borda, options.batalha.paredesDoJogador) : options.batalha.paredesDoJogador
    const pedido: PedidoEmBatalha = {
      grid: map.grid,
      colunas: map.width,
      linhas: map.height,
      de: from,
      para: { x: request.x, y: request.y },
      tamanho: token.size,
      passoMaximo: passoDaFicha,
      paredesDoHost: comAMuralha(paredes),
      paredesDoJogador: comAMuralha(paredesDoJogador),
      barradoNoHost: juntarAguaEVao(noHost),
      barradoParaOJogador: juntarAguaEVao(paraOJogador),
      noChao: (p: Point): boolean => !compiled.bounds || compiled.sample(p.x, p.y) <= 0,
      ocupada: (p: Point): boolean => tokensOccupy(map) && findOccupant(occupants, token.id, p, map.grid) !== undefined,
      custoDaCasa: custoEntreCasas(terreno, map.grid, token.size),
    }
    const passo = passoEmBatalha(pedido)
    // Sem caminho por causa de um ABISMO que ele vê (a casa pedida fica na boca, ou atrás dela): a recusa diz isso. O outro segue no
    // caminho do host: contaria que ali há um buraco.
    if (!passo.ok && passo.reason === 'wall' && temAbismo) {
      const naTelaDele = ladoNaTela(() => paredesDoJogador, map.grid)
      const semOsQueEleVe = paredes.filter((w) => !ehParedeDeAbismo(w.id) || !naTelaDele(w))
      const semAbismo = passoEmBatalha({ ...pedido, paredesDoHost: comAMuralha(semOsQueEleVe), paredesDoJogador: comAMuralha(semParedesDeAbismo(paredesDoJogador)) })
      if (semAbismo.ok) return { ok: false, reason: 'abismo' }
    }
    // Sem caminho por causa de um objeto (a casa pedida fica dentro dele, ou cercada por eles): a recusa diz isso.
    if (!passo.ok && passo.reason === 'wall' && paredes !== semObjetos) {
      const semOsObjetos = passoEmBatalha({ ...pedido, paredesDoHost: comAMuralha(semObjetos), paredesDoJogador: comAMuralha(semParedesDeObjeto(paredesDoJogador)) })
      if (semOsObjetos.ok) return { ok: false, reason: 'objeto' }
    }
    // Sem caminho por causa da água ou do poço que ele vê: a recusa é a mesma de fora da batalha.
    if (!passo.ok && passo.reason === 'wall') {
      if (paraOJogador.agua !== undefined && passoEmBatalha({ ...pedido, barradoNoHost: noHost.vao, barradoParaOJogador: paraOJogador.vao }).ok) return { ok: false, reason: 'agua' }
      if (paraOJogador.vao !== undefined && passoEmBatalha({ ...pedido, barradoNoHost: noHost.agua, barradoParaOJogador: paraOJogador.agua }).ok) return { ok: false, reason: 'abismo' }
    }
    // O caminho só vai a quem pediu (a prévia do jogador, B6); o host responde o lugar e os blocos.
    if (!passo.ok || options.batalha.comCaminho === true) return passo
    return { ok: true, x: passo.x, y: passo.y, blocos: passo.blocos, ...(passo.custo === undefined ? {} : { custo: passo.custo }) }
  }

  // Pode ter 2 trechos: entrar em diagonal por porta aberta passa pelo vão (lib/collision.ts).
  const path = caminho(to, paredes)
  if (path === null) {
    // Passaria se não fosse o objeto ou o abismo? Então quem barrou foi ele. Parede no mesmo traço continua `wall`.
    const foiObjeto = (paredes !== semObjetos || temAbismo) && caminho(to, temAbismo ? semParedesDeAbismo(semObjetos) : semObjetos) !== null
    if (!foiObjeto) return { ok: false, reason: 'wall' }
    // Passaria só com os objetos e os abismos que ele está VENDO (`objetoAVista`, `abismoAVista`)? Então quem barrou
    // foi um que ele não vê: a recusa é a da parede que ele não vê, e não conta que ali há um objeto ou um buraco.
    const { objetoAVista, abismoAVista, chaoAVista, beiraAVista } = options
    const pecasQueEleVe =
      objetoAVista === undefined && abismoAVista === undefined && chaoAVista === undefined
        ? paredes
        : ateABorda(
            comCascos(
              paredesParaAndarDaFicha(map.walls, map, token, {
                objeto: (prop) => escondido(prop) || objetoAVista?.(prop) === false,
                carimbo: carimboEscondido,
                abismo: (abismo) => abismoEscondido(abismo) || abismoAVista?.(abismo) === false,
                terreno: terrenoDele,
                chao: (peca) => chaoAVista?.(peca) === false,
              }),
            ),
          )
    const oQueEleVe = beiraAVista === undefined || !temAbismo ? pecasQueEleVe : pecasQueEleVe.filter((w) => !ehBeiraDaCaverna(w.id) || beiraAVista(w))
    if (oQueEleVe !== paredes && caminho(to, oQueEleVe) !== null) return { ok: false, reason: 'wall' }
    // Passaria sem as beiras de abismo? Então quem barrou foi o buraco.
    if (temAbismo && caminho(to, semParedesDeAbismo(oQueEleVe)) !== null) return { ok: false, reason: 'abismo' }
    return { ok: false, reason: 'objeto' }
  }

  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]
    const b = path[i]
    if (a === undefined || b === undefined) continue
    if (!pathStaysOnFloor(map, compiled, a.x, a.y, b.x, b.y)) return { ok: false, reason: 'outside_floor' }
  }

  // ÁGUA QUE BARRA (`lib/agua/regra.ts`): só o JOGADOR; o mestre atravessa, como nos objetos. A que o
  // recorte nunca entrega a ele não barra (a recusa contaria que ela existe), e a que ele não está vendo
  // agora barra com a recusa da parede que ele não vê. A PONTE (08/12/2026) abre a passagem por cima dela,
  // menos a que o recorte não entrega a ele (o mesmo `escondido` do objeto que barra).
  if (!options.isHost || options.objetosBarram === true) {
    const barraNoCaminho = (escondida: (agua: Agua, p: RegionPoint) => boolean): boolean => {
      // Trecho por trecho: quem sobe a escada e entra na ponte do relevo passa por cima da água que corre embaixo.
      let aqui = token
      return path.some((b, i) => {
        const a = i > 0 ? path[i - 1] : undefined
        if (a === undefined) return false
        const naPonte = sobrePonteDoRelevo(map, aqui)
        const barra = aguaQueBarra(map, pisoDe(token), a, b, (agua, p) => naPonte?.(p) === true || escondida(agua, p), escondido) !== null
        aqui = { ...aqui, x: b.x, y: b.y, naPonte: ponteDepoisDoPasso(map, aqui, b) }
        return barra
      })
    }
    if (barraNoCaminho(aguaEscondidaDele)) {
      const aVista = options.aguaAVista
      const foiUmaQueEleVe = aVista === undefined || barraNoCaminho((agua, p) => !aVista(agua, p) || aguaEscondidaDele(agua, p))
      return { ok: false, reason: foiUmaQueEleVe ? 'agua' : 'wall' }
    }
  }

  // O VÃO DA PLATAFORMA (mecânica 3b, `regras/plataforma.ts`): no piso em que ela não está, a área dela é poço e barra
  // só o JOGADOR, como a água; a secreta não barra. A recusa é a do buraco, se ele o vê; senão, a da parede que ele não vê.
  if ((!options.isHost || options.objetosBarram === true) && map.plataformas !== undefined && !atravessaOBuraco(token)) {
    const piso = pisoDe(token)
    const plataformas = map.plataformas
    if (path.some((b, i) => i > 0 && vaoQueBarra(plataformas, piso, path[i - 1] ?? b, b, map.grid) !== null)) {
      const { vaosAVista } = options
      const foiUmQueEleVe = vaosAVista === undefined || path.some((b, i) => i > 0 && vaoVistoQueBarra(vaosAVista, path[i - 1] ?? b, b, map.grid) !== null)
      return { ok: false, reason: foiUmQueEleVe ? 'abismo' : 'wall' }
    }
  }

  // "Lugar ocupado" só depois de saber que o caminho existe, senão
  // a recusa diria que há alguém atrás de uma parede.
  if (!options.isHost && tokensOccupy(map)) {
    const separa = quemAPonteSepara(map, token)
    const quemOcupa = (options.occupants ?? map.tokens).filter((outra) => disputamACasa(outra, token) && separa?.(outra) !== true)
    if (findOccupant(quemOcupa, token.id, to, map.grid) !== undefined) return { ok: false, reason: 'occupied' }
  }

  return { ok: true, x: to.x, y: to.y }
}

/**
 * Por que o traço do token não passou (`fresta`: ele não encosta em parede nenhuma, e o vão
 * entre duas é mais estreito que a ficha, `regras/fresta.ts`). Nomes separados de `TokenMoveRejection`
 * de propósito: aquele é o veredito do HOST sobre o pedido de um jogador
 * (posse, trava, fora do mapa); este descreve só o OBSTÁCULO no caminho, que é
 * o que a tela do mestre precisa contar.
 */
export type BlockedMoveReason = 'wall' | 'door_closed' | 'door_locked' | 'door_secret' | 'fresta'

export interface BlockedMove {
  reason: BlockedMoveReason
  /** Parede que barrou — quando é porta, o PEDAÇO que virou porta (é ele que tem `door`). */
  wallId: string
  /**
   * Só em `door_closed`: abrir ESTA porta libera o traço inteiro (nada mais
   * barra). `false` quando outra parede continuaria segurando — aí abrir a
   * porta não adiantaria nada e não se mexe nela.
   */
  opensPath: boolean
}

/**
 * Quem barrou o traço reto de `from` a `to`, e por quê. `null` quando o
 * movimento passa (direto ou pelo vão de uma porta aberta), exatamente pelo
 * mesmo critério de `resolveTokenMove` — as duas respondem a partir de
 * `findTokenPath`, então nunca divergem sobre "passou ou não".
 *
 * Existe porque `resolveTokenMove` devolve só um Ponto: "voltou pra origem"
 * não diz QUAL parede segurou nem se era porta, e era isso que fazia a recusa
 * chegar muda na tela (jornada "não consigo entrar na casa").
 *
 * Ordem de preferência quando várias paredes cruzam o traço: porta fechada,
 * depois porta secreta, depois porta trancada, depois parede sólida. É a ordem do que o mestre pode
 * RESOLVER — uma porta no caminho é a explicação útil, mesmo que a parede
 * sólida ao lado também cruze.
 */
export function describeBlockedMove(
  from: Point,
  to: Point,
  walls: readonly Wall[],
  doorSlack: number = DEFAULT_DOOR_SLACK,
): BlockedMove | null {
  if (findTokenPath(from, to, walls, doorSlack) !== null) return null

  // `moveCrossesWall` já ignora parede que não bloqueia e porta passável:
  // o que sobra aqui é exatamente quem barrou.
  const crossing = walls.filter((wall) => moveCrossesWall(from, to, wall))

  const closed = crossing.find((wall) => wall.door !== null && !wall.door.locked && wall.door.secret !== true)
  if (closed !== undefined) {
    const opened = walls.map((wall) =>
      wall.id === closed.id && wall.door !== null ? { ...wall, door: { ...wall.door, open: true } } : wall,
    )
    return {
      reason: 'door_closed',
      wallId: closed.id,
      opensPath: findTokenPath(from, to, opened, doorSlack) !== null,
    }
  }

  // Secreta barra aberta ou fechada (`isDoorPassable`): abrir não resolve, e
  // não abre sozinha no arrasto. Vem antes da trancada: o cadeado só importa
  // depois que a passagem é revelada.
  const secret = crossing.find((wall) => wall.door?.secret === true)
  if (secret !== undefined) return { reason: 'door_secret', wallId: secret.id, opensPath: false }

  const locked = crossing.find((wall) => wall.door !== null)
  if (locked !== undefined) return { reason: 'door_locked', wallId: locked.id, opensPath: false }

  const solid = crossing.at(0)
  if (solid !== undefined) return { reason: 'wall', wallId: solid.id, opensPath: false }
  // Sem cruzamento e sem trajeto: quem segurou foi a fresta estreita entre duas paredes. Devolver
  // `null` aqui diria "passou" a quem moveu a ficha, e ela entraria na sala fechada.
  const daFresta = paredeDaFresta(from, to, walls, doorSlack)
  return daFresta === null ? null : { reason: 'fresta', wallId: daFresta.id, opensPath: false }
}
