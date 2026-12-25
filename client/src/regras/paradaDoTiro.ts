import { isDoorPassable } from '../lib/collision'
import type { Segment } from '../lib/linhaDeVisao'
import { construcoesQueContem } from '../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { visionSegments } from '../lib/visibility'
import type { DoorState, MapData, Prop, Wall } from '../types/map'
import { atingidos, bocaDoCanhao, canhaoLigado, distanciaAteAParede, frenteDaPeca, paradaDaBala, resolverCanhao, type Atingido, type CanhaoResolvido, type Ponto } from './canhao'
import { mapaComVaoDasPortas } from './vaoDaPorta'

/**
 * ONDE A BALA PARA (25/12/2026): as paredes que seguram o tiro do canhão, tiradas do mapa. A regra é a do golpe à distância
 * da batalha e a do olhar (`visionSegments` com o vão das portas aberto): a parede, a porta fechada, a secreta e a beira do
 * chão seguram; a janela, a grade, a porta aberta e a parede que não tapa a luz deixam passar. A conta sobre os trechos é
 * de `regras/canhao.ts` (`paradaDaBala`, `atingidos`); aqui mora só o que lê o mapa.
 *
 * Cada tela passa o mapa que ela tem. O do mestre é inteiro. O da jogadora é o recorte dela: a parede que ela não conhece
 * não segura a mira, e a bala para lá do mesmo jeito.
 */

const guardados = new WeakMap<MapData, Map<string, readonly Segment[]>>()

/** A peça e a construção em volta da boca não seguram a própria bala: o torreão atira de dentro dele. */
export function paredesDoTiro(map: MapData, peca: Prop): readonly Segment[] {
  let porPeca = guardados.get(map)
  if (porPeca === undefined) guardados.set(map, (porPeca = new Map()))
  const guardado = porPeca.get(peca.id)
  if (guardado !== undefined) return guardado
  const doPiso = mapaDoPiso(map, pisoDe(peca))
  const paredes = visionSegments(mapaComVaoDasPortas(doPiso), undefined, new Set([peca.id, ...construcoesQueContem(doPiso.props, map.grid, bocaDoCanhao(peca))]))
  porPeca.set(peca.id, paredes)
  return paredes
}

/** A porta que a bala arromba: fechada ou trancada, que o mestre já revelou. A secreta é parede até ele revelar; a grade deixa a bala passar. */
function arrombavel(door: DoorState): boolean {
  return door.secret !== true && door.kind !== 'gate' && !isDoorPassable(door)
}

/** A porta e a parede que a segura podem estar na mesma linha: até isto de diferença, foi na porta que a bala bateu. */
const FOLGA_DA_PORTA_CASAS = 0.05

export interface TiroNoMapa {
  readonly peca: string
  readonly origem: Ponto
  readonly quedas: readonly Ponto[]
  /** Onde cada bala cairia sem parede no caminho, no mesmo lugar da lista. Ausente = as `quedas`. */
  readonly miradas?: readonly Ponto[]
}

/** Os ids das portas em que as balas bateram e que este canhão arromba, no mapa de agora. */
export function portasArrombadas(c: Pick<CanhaoResolvido, 'forma' | 'paraNaParede' | 'arrombaPorta'>, tiro: TiroNoMapa, map: MapData): string[] {
  const peca = map.props.find((p) => p.id === tiro.peca)
  if (peca === undefined || !c.arrombaPorta || !c.paraNaParede || c.forma === 'arco') return []
  const paredes = paredesDoTiro(map, peca)
  const portas = mapaDoPiso(map, pisoDe(peca)).walls.filter((w): w is Wall & { door: DoorState } => w.door !== null && arrombavel(w.door))
  const batidas = (tiro.miradas ?? tiro.quedas).flatMap((ate) => {
    const parou = distanciaAteAParede(tiro.origem, ate, paredes)
    if (parou === null) return []
    return portas.filter((w) => {
      const naPorta = distanciaAteAParede(tiro.origem, ate, [w])
      return naPorta !== null && Math.abs(naPorta - parou) <= FOLGA_DA_PORTA_CASAS * map.grid
    })
  })
  return [...new Set(batidas.map((w) => w.id))]
}

/** Quem as balas pegam no mapa de agora: as fichas do piso da peça que atirou, sem parede entre a queda e elas. */
export function pegosPelasBalas(c: CanhaoResolvido, tiro: TiroNoMapa, map: MapData): Atingido[] {
  const peca = map.props.find((p) => p.id === tiro.peca)
  if (peca === undefined) return []
  const piso = pisoDe(peca)
  return atingidos(c, tiro.origem, tiro.quedas, map.tokens.filter((t) => pisoDe(t) === piso), map.grid, paredesDoTiro(map, peca))
}

/** Passo da procura de um rumo livre dentro da abertura do cano, em graus. */
const PASSO_DO_RUMO_GRAUS = 5

/**
 * Este canhão tem para onde atirar? O arco sempre tem. O tiro que para na parede só tem com algum rumo da abertura livre até
 * o alcance mínimo; a porta conta como aberta se ele a arromba, porque o primeiro tiro a derruba.
 */
export function temRumoLivre(map: MapData, peca: Prop): boolean {
  if (!canhaoLigado(peca)) return false
  const c = resolverCanhao(peca.canhao)
  if (c.forma === 'arco' || !c.paraNaParede) return true
  const comPortasAbertas = !c.arrombaPorta ? map : { ...map, walls: map.walls.map((w) => (w.door !== null && arrombavel(w.door) ? { ...w, door: { ...w.door, open: true, locked: false } } : w)) }
  const paredes = paredesDoTiro(comPortasAbertas, peca)
  const origem = bocaDoCanhao(peca)
  const meia = c.abertura / 2
  const frente = frenteDaPeca(peca)
  for (let graus = -meia; graus <= meia; graus += PASSO_DO_RUMO_GRAUS) {
    const a = frente + (graus * Math.PI) / 180
    const ate = { x: origem.x + Math.cos(a) * c.min * map.grid, y: origem.y + Math.sin(a) * c.min * map.grid }
    const parou = paradaDaBala(c, origem, ate, paredes, map.grid)
    if (parou.x === ate.x && parou.y === ate.y) return true
  }
  return false
}
