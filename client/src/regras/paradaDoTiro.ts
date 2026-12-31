import { isDoorPassable } from '../lib/collision'
import { trechoSegura, type Olho, type Segment } from '../lib/linhaDeVisao'
import { construcoesQueContem } from '../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../lib/pisos'
import { visionSegments } from '../lib/visibility'
import type { DoorState, MapData, Prop, Wall } from '../types/map'
import { atingidos, bateNaPorta, bocaDoCanhao, canhaoDaPeca, canhaoLigado, distanciaAteAParede, frenteDaPeca, paradaDaBala, type Atingido, type CanhaoResolvido, type Ponto, type TrechoDoTiro } from './canhao'
import { culatraDoCanhao } from './bocaDoCanhao'
import { marcarMureta } from './muretaDoCanhao'
import { oQueCobreOPonto } from './cidade/paredes'
import { mapaComVaoDasPortas } from './vaoDaPorta'
import { alturaNoPonto } from './relevo/altura'
import { ALTURA_DO_OLHO } from './relevo/medidas'
import { semQuemVaiNoTunel } from './ferrovia/naCena'
import { acharCanhao, naveDoCanhao } from './veiculo/canhoesDeBordo'
import { cascoDe, fichasNoAr } from './veiculo/noAr'

/**
 * ONDE A BALA PARA (25/12/2026): as paredes que seguram o tiro do canhão, tiradas do mapa. A regra é a do golpe à distância
 * da batalha e a do olhar (`visionSegments` com o vão das portas aberto): a parede, a porta fechada, a secreta e a beira do
 * chão seguram; a janela, a grade, a porta aberta e a parede que não tapa a luz deixam passar. A conta sobre os trechos é
 * de `regras/canhao.ts` (`paradaDaBala`, `atingidos`); aqui mora só o que lê o mapa. A parede da torre ou do cômodo da peça
 * deixa o tiro sair (`muretaDoCanhao.ts`).
 *
 * Cada tela passa o mapa que ela tem. O do mestre é inteiro. O da jogadora é o recorte dela: a parede que a névoa ainda cobre
 * não segura a mira, e a bala para lá do mesmo jeito. O tiro dela, quem conta é o mestre, no mapa como ela o conhece
 * (`comoElaConhece`, `lib/nevoa/escondidoDela.ts`), e a do mestre para na parede que alguém na cena conhece
 * (`SessaoDoCanhao.mapaDaBala`). Quem a bala pega são as fichas do mapa inteiro, separadas dela só pelas paredes desse mapa
 * (`daBala`): a que ninguém conhece não salva ninguém nem segura a porta de trás.
 */

/**
 * De que altura o tiro sai: a do chão embaixo do MEIO da peça. O cano que passa da beira da muralha tem a boca por cima do chão de baixo, e medir ali
 * faria a própria beira segurar a bala. No andar sem relevo, o ponto dado, sem mais nada.
 */
function comAAltura(map: MapData, peca: Prop & { readonly alturaDoTiro?: number }, ponto: Ponto): Olho {
  if (map.alturas === undefined || (peca.alturaDoTiro ?? 0) > 0) return ponto
  return { x: ponto.x, y: ponto.y, olho: alturaNoPonto(map, peca, pisoDe(peca)) + ALTURA_DO_OLHO }
}

/** De onde a bala sai: a boca no chão e, no relevo, a altura do canhão. A altura fica na conta: não viaja com o tiro. */
export const origemDoTiro = (map: MapData, peca: Prop): Olho => comAAltura(map, peca, bocaDoCanhao(peca))

const guardados = new WeakMap<MapData, Map<string, readonly TrechoDoTiro[]>>()

/** A porta que a bala arromba: fechada ou trancada, que o mestre já revelou. A secreta é parede até ele revelar; a grade deixa a bala passar. */
function arrombavel(door: DoorState): boolean {
  return door.secret !== true && door.kind !== 'gate' && !isDoorPassable(door)
}

/** A ponta da culatra fica isto para dentro da beira de trás, em casas: a parede encostada nela não conta como atravessada. */
const CULATRA_PARA_DENTRO_CASAS = 0.25

const linhaDe = (s: Segment) => `${s.x1},${s.y1},${s.x2},${s.y2}`

/** A peça e a construção em volta da boca não seguram a própria bala: o torreão atira de dentro dele. */
export function paredesDoTiro(map: MapData, peca: Prop): readonly TrechoDoTiro[] {
  let porPeca = guardados.get(map)
  if (porPeca === undefined) guardados.set(map, (porPeca = new Map()))
  const guardado = porPeca.get(peca.id)
  if (guardado !== undefined) return guardado
  const doPiso = mapaDoPiso(map, pisoDe(peca))
  const portas = new Set(doPiso.walls.filter((w) => w.door !== null && arrombavel(w.door)).map(linhaDe))
  const seguram = visionSegments(mapaComVaoDasPortas(doPiso), undefined, new Set([peca.id, ...construcoesQueContem(doPiso.props, map.grid, bocaDoCanhao(peca)), ...oQueCobreOPonto(doPiso, bocaDoCanhao(peca)).map((c) => c.lugar)]))
  const paredes = marcarMureta(seguram.map((s): TrechoDoTiro => (portas.has(linhaDe(s)) ? { ...s, porta: true } : s)), peca, map.grid)
  // A peça que atravessa a muralha já tem a boca do lado de fora: a mureta dela ficou para trás.
  const culatra = comAAltura(map, peca, culatraDoCanhao(peca, CULATRA_PARA_DENTRO_CASAS * map.grid))
  // A beira de onde ele atira não é parede: em cima da muralha o cano passa dela sem atravessar nada.
  const atravessa = distanciaAteAParede(culatra, bocaDoCanhao(peca), paredes.filter((s) => trechoSegura(s, 0, 'olho', culatra))) !== null
  const doTiro = atravessa ? paredes.map((s): TrechoDoTiro => ({ ...s, jaFora: true })) : paredes
  porPeca.set(peca.id, doTiro)
  return doTiro
}

export interface TiroNoMapa {
  readonly peca: string
  readonly origem: Ponto
  readonly quedas: readonly Ponto[]
  /** Até onde cada bala segue na reta (`TiroSolto.rumos`), no mesmo lugar da lista. Ausente = as `quedas`. */
  readonly rumos?: readonly Ponto[]
}

/**
 * Onde cada bala do tiro já solto cai com as paredes de `map`: na que a segura ou, sem nenhuma, onde ela cairia sem parede (`miradas`).
 * `peca`: a que atirou, do mapa inteiro. O da tela dela pode não a ter: o canhão na mesma zona oculta da parede. Sem os `rumos`, as
 * quedas do próprio tiro.
 */
export function quedasNoMapa(c: CanhaoResolvido, tiro: TiroNoMapa & { readonly miradas?: readonly Ponto[] }, map: MapData, peca: Prop): readonly Ponto[] {
  if (tiro.rumos === undefined) return tiro.quedas
  const paredes = paredesDoTiro(map, peca)
  const origem = comAAltura(map, peca, tiro.origem)
  return tiro.rumos.map((ate, i) => {
    const parou = paradaDaBala(c, origem, ate, paredes, map.grid)
    return parou === ate ? (tiro.miradas?.[i] ?? ate) : parou
  })
}

/** Os ids das portas em que as balas bateram e que este canhão arromba, no mapa de agora. `daBala`: o mapa com as paredes que a seguram. */
export function portasArrombadas(c: Pick<CanhaoResolvido, 'forma' | 'paraNaParede' | 'arrombaPorta'> & Partial<Pick<CanhaoResolvido, 'altura'>>, tiro: TiroNoMapa, map: MapData, daBala: MapData = map): string[] {
  const peca = acharCanhao(map, tiro.peca)
  if (peca === undefined || !c.arrombaPorta || !c.paraNaParede || c.forma === 'arco' || (c.altura ?? 0) > 0) return []
  const paredes = paredesDoTiro(daBala, peca)
  const portas = mapaDoPiso(daBala, pisoDe(peca)).walls.filter((w): w is Wall & { door: DoorState } => w.door !== null && arrombavel(w.door))
  const origem = comAAltura(map, peca, tiro.origem)
  const batidas = (tiro.rumos ?? tiro.quedas).flatMap((ate) => portas.filter((w) => bateNaPorta(origem, ate, w, paredes, map.grid)))
  return [...new Set(batidas.map((w) => w.id))]
}

/**
 * Quem as balas pegam no mapa de agora: as fichas do piso da peça que atirou, sem parede de `daBala` entre a queda e elas. No túnel do trem,
 * ninguém. Quem está no ar só leva de quem também está no ar, ou do antiaéreo; e o canhão de bordo nunca pega o próprio casco nem quem vai nele.
 */
export function pegosPelasBalas(c: CanhaoResolvido, tiro: TiroNoMapa, map: MapData, daBala: MapData = map): Atingido[] {
  const peca = acharCanhao(map, tiro.peca)
  if (peca === undefined) return []
  const piso = pisoDe(peca)
  const nave = naveDoCanhao(map, tiro.peca)
  const noAr = c.altura > 0 || c.modelo === 'antiaereo' ? null : fichasNoAr(map)
  const alvos = semQuemVaiNoTunel(map).tokens.filter((t) => pisoDe(t) === piso && noAr?.has(t.id) !== true && (nave === null || cascoDe(map, t.id) !== nave))
  return atingidos(c, comAAltura(map, peca, tiro.origem), tiro.quedas, alvos, map.grid, paredesDoTiro(daBala, peca))
}

/** Passo da procura de um rumo livre dentro da abertura do cano, em graus. */
const PASSO_DO_RUMO_GRAUS = 5

/**
 * Este canhão tem para onde atirar? O arco sempre tem. O tiro que para na parede só tem com algum rumo da abertura livre até
 * o alcance mínimo; a porta conta como aberta se ele a arromba, porque o primeiro tiro a derruba.
 */
export function temRumoLivre(map: MapData, peca: Prop): boolean {
  if (!canhaoLigado(peca)) return false
  const c = canhaoDaPeca(peca)
  if (c.forma === 'arco' || !c.paraNaParede || c.altura > 0) return true
  const comPortasAbertas = !c.arrombaPorta ? map : { ...map, walls: map.walls.map((w) => (w.door !== null && arrombavel(w.door) ? { ...w, door: { ...w.door, open: true, locked: false } } : w)) }
  const paredes = paredesDoTiro(comPortasAbertas, peca)
  const origem = origemDoTiro(map, peca)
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
