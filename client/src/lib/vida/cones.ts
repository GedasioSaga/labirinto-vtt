import type { MapData, Token } from '../../types/map'
import type { VidaDaFicha } from '../../types/mapa/vida'
import { watchConePolygon } from '../npcWatch'
import { chaoQueLimita } from '../offFloor'
import { rochasDoMapa, type RochaDePe } from '../../regras/caverna/paredes'
import { relevosDoMapa, type RelevoDePe } from '../../regras/relevo/dePe'
import { casasDoMapa, type CidadeDePe } from '../../regras/cidade/paredes'
import { mapaComVaoDasPortas } from '../../regras/vaoDaPorta'
import { mapaDoPiso, pisoDe } from '../pisos'
import { type Segment, visionSegments } from '../visibility'
import type { FichaComVida } from './fichas'
import { fichasComVidaDe } from './naCena'

/**
 * OS CONES DOS GUARDAS (R0.3 da rotina de NPC): cada ficha com vida olha para onde anda, num cone de 80° e 9 casas
 * que para na parede (o mesmo `watchConePolygon` dos olhos do guarda do editor). Desde o R2.4 só o Guarda tem cone
 * (`temCone`), e a ficha liga ou desliga o dela; a vida sem jeito segue com cone, como no R0 (o pior caso).
 *
 * Puro: o mapa e o ângulo de cada ficha entram; sai a lista de cones em px de mundo. O mestre desenha todos; a
 * jogadora recebe só os que vê, cortados pela névoa dela (`lib/nevoa/vidaParaJogador.ts`).
 */

export const ABERTURA_DO_CONE_GRAUS = 80
export const ALCANCE_DO_CONE_CASAS = 9

export interface ConeDaFicha {
  readonly tokenId: string
  /** `[ox, oy, x1, y1, ...]` em px de mundo: a ponta (o olho da ficha) primeiro, depois o arco. */
  readonly pontos: readonly number[]
  /** Para onde olha, em radianos (0 = leste, sentido horário da tela): a jogadora refaz o cone na geometria dela. */
  readonly ang: number
  /** O piso da ficha (o cone dela só vai a quem está nele). */
  readonly piso: number
}

interface SegmentosDoPiso {
  readonly floor: unknown
  readonly props: MapData['props']
  readonly casas: CidadeDePe | null
  readonly rochas: readonly RochaDePe[]
  readonly relevos: readonly RelevoDePe[]
  readonly segmentos: readonly Segment[]
}

/** Os segmentos de visão de cada piso, guardados pela lista de paredes: porta que abre troca a lista e refaz. */
const guardados = new WeakMap<MapData['walls'], Map<number, SegmentosDoPiso>>()

/** Os segmentos de visão do piso (parede, porta fechada, o que tapa), em cache: também servem à linha dos olhos (R3.2). */
export function segmentosDoPiso(map: MapData, piso: number): readonly Segment[] {
  let porPiso = guardados.get(map.walls)
  if (porPiso === undefined) {
    porPiso = new Map()
    guardados.set(map.walls, porPiso)
  }
  const floor = chaoQueLimita(map)
  const antes = porPiso.get(piso)
  const casas = casasDoMapa(map)
  const rochas = rochasDoMapa(map)
  const relevos = relevosDoMapa(map)
  if (antes !== undefined && antes.floor === floor && antes.props === map.props && antes.casas === casas && antes.rochas === rochas && antes.relevos === relevos) return antes.segmentos
  const segmentos = visionSegments(mapaComVaoDasPortas(mapaDoPiso(map, piso)))
  porPiso.set(piso, { floor, props: map.props, casas, rochas, relevos, segmentos })
  return segmentos
}

/** Só os segmentos que podem cortar um cone com a ponta em (x, y): o `watchConePolygon` testa cada raio contra todos. */
function pertoDe(segmentos: readonly Segment[], x: number, y: number, alcance: number): Segment[] {
  const x1 = x - alcance
  const x2 = x + alcance
  const y1 = y - alcance
  const y2 = y + alcance
  return segmentos.filter((s) => Math.max(s.x1, s.x2) >= x1 && Math.min(s.x1, s.x2) <= x2 && Math.max(s.y1, s.y2) >= y1 && Math.min(s.y1, s.y2) <= y2)
}

/** Os ângulos das fichas com vida desta cena (a que ainda não andou olha para leste). */
export function angulosDaCena(map: MapData, fichas: ReadonlyMap<string, FichaComVida>): Map<string, number> {
  const angulos = new Map<string, number>()
  for (const id of fichasComVidaDe(map)) angulos.set(id, fichas.get(id)?.ang ?? 0)
  return angulos
}

/**
 * O cone de cada ficha com vida que tem ângulo (`angulos`, em radianos, 0 = leste, sentido horário da tela). A ficha
 * escondida dos jogadores (`hidden`) também olha: o mestre vê o cone dela, e o recorte decide se a jogadora vê.
 */
export function conesDasFichasComVida(map: MapData, angulos: ReadonlyMap<string, number>): ConeDaFicha[] {
  if (angulos.size === 0 || map.grid <= 0) return []
  const alcance = ALCANCE_DO_CONE_CASAS * map.grid
  const cones: ConeDaFicha[] = []
  for (const token of map.tokens) {
    const ang = token.vida === undefined || !temCone(token.vida) ? undefined : angulos.get(token.id)
    if (ang === undefined || !Number.isFinite(ang)) continue
    cones.push({ tokenId: token.id, pontos: coneDe(token, ang, map, alcance), ang, piso: pisoDe(token) })
  }
  return cones
}

/**
 * R2.4: quem tem cone. O "Cone de visão" da ficha (`vida.cone`) manda; ausente, só o Guarda olha, e a vida sem jeito
 * (a do R0, que mede o pior caso) também. Trabalhador, Vendedor, Morador e Bicho ficam sem cone.
 */
export function temCone(vida: VidaDaFicha): boolean {
  return vida.cone ?? (vida.jeito === undefined || vida.jeito === 'guarda')
}

/**
 * Os cones cuja ficha segue no mapa e ainda olha. A store aplica fora do tique, como em `genteComAreaViva`: apagar a
 * última ficha com vida desliga o relógio, e nenhum tique viria tirar o cone dela. Ninguém sai: a MESMA lista.
 */
export function conesDeQuemAindaOlha(map: Pick<MapData, 'tokens'>, cones: readonly ConeDaFicha[]): readonly ConeDaFicha[] {
  const olham = new Set(map.tokens.filter((t) => t.vida !== undefined && temCone(t.vida)).map((t) => t.id))
  const ficam = cones.filter((c) => olham.has(c.tokenId))
  return ficam.length === cones.length ? cones : ficam
}

function coneDe(token: Token, ang: number, map: MapData, alcance: number): number[] {
  const segmentos = pertoDe(segmentosDoPiso(map, pisoDe(token)), token.x, token.y, alcance)
  const watch = { direcao: (ang * 180) / Math.PI, abertura: ABERTURA_DO_CONE_GRAUS, alcance: ALCANCE_DO_CONE_CASAS }
  const arco = watchConePolygon({ x: token.x, y: token.y }, watch, map.grid, segmentos)
  const pontos: number[] = []
  for (const p of arco) pontos.push(p.x, p.y)
  return pontos
}
