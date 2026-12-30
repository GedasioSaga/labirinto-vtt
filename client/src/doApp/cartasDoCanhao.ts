import { devolverBala } from '../lib/canhao/municaoNaMochila'
import { carriedItemsOf } from '../lib/items'
import type { AcaoDoTiro, BalaGasta, DecisaoDoTiro, TiroDoMestre } from '../net/canhaoNoHost'
import { setWallDoor } from '../lib/mapFactory'
import { canhaoDaPeca, canhaoLigado, comCanhaoNaPeca, pegosPelasBalas, type CanhaoResolvido, type Ponto } from '../regras/canhao'
import { acharCanhao } from '../regras/veiculo/canhoesDeBordo'
import { portasArrombadas, quedasNoMapa } from '../regras/paradaDoTiro'
import { applyItemsInScene, useAdventureStore } from '../stores/adventureStore'
import { useCanhaoStore, type CartaDoTiro, type PortaArrombada } from '../stores/canhaoStore'
import { devolverVidaDoTiro, linhasDaCarta, tirarVidaDoTiro } from '../stores/danoDoCanhao'
import { useMapStore } from '../stores/mapStore'
import { devolverAAcao } from './canhaoNaBatalha'
import type { DoorState, MapData } from '../types/map'
import type { CanhaoDoObjeto } from '../types/mapa/objetos'

/**
 * A CARTA DO TIRO, a mesma para o tiro do mestre e o da jogadora: abre quando a última bala cai, com quem está no lugar
 * NAQUELA hora (quem correu durante o voo se salva), só no piso do canhão. O dano só sai no "Aplicar". A porta fechada em
 * que a bala bate abre arrombada na queda, antes da conta de quem levou: quem está logo atrás dela também leva. A bala que
 * parou numa parede diz isso na carta, com o botão que deixa os próximos tiros passarem por cima. A que passou por uma parede
 * que ninguém na cena conhece também diz (`mapaDaBala`).
 */
export interface TiroComCarta {
  readonly tiro: Pick<TiroDoMestre, 'id' | 'peca' | 'mapId' | 'origem' | 'quedas' | 'miradas' | 'rumos'>
  readonly canhao: CanhaoResolvido
  readonly titulo: string
  /** Do disparo à última bala no chão, em s. */
  readonly ultimaQueda: number
  /** O tiro é de uma jogadora: a sessão anota quem ela vê ser pego, e a decisão chega a ela. */
  readonly caiu?: (pegos: readonly string[]) => void
  readonly acao?: AcaoDoTiro
  readonly bala?: BalaGasta
  /** O mapa com as paredes que seguram esta bala: as da tela de quem está na cena. Ausente = o mapa inteiro. */
  readonly mapaDaBala?: (map: MapData) => MapData
}

/** A cena de fundo com este mapa (o grupo dividido). */
function cenaDeFundo(mapId: string): { readonly sceneId: string; readonly map: MapData } | null {
  for (const [sceneId, slot] of Object.entries(useAdventureStore.getState().cache)) if (slot.status === 'ok' && slot.map.id === mapId) return { sceneId, map: slot.map }
  return null
}

/** O mapa do tiro como está agora: o aberto, ou o de uma cena de fundo. */
function mapaDoTiro(mapId: string): MapData | null {
  const { map } = useMapStore.getState()
  return map.id === mapId ? map : (cenaDeFundo(mapId)?.map ?? null)
}

/** A animação de porta que a deixa quebrada (`animacoes/porta/arrombada.ts`). Sem o pacote dela, a porta só abre. */
const ANIMACAO_ARROMBADA = 'arrombada'

function trocarPorta(mapId: string, wallId: string, porta: DoorState): void {
  if (useMapStore.getState().map.id === mapId) {
    useMapStore.getState().setWallDoor(wallId, porta)
    return
  }
  const cena = cenaDeFundo(mapId)
  if (cena !== null) useAdventureStore.getState().updateBackgroundScene(cena.sceneId, (map) => setWallDoor(map, wallId, porta))
}

function arrombar(ids: readonly string[], map: MapData): PortaArrombada[] {
  return map.walls.flatMap((w) => {
    if (w.door === null || !ids.includes(w.id)) return []
    trocarPorta(map.id, w.id, { ...w.door, open: true, locked: false, animacao: ANIMACAO_ARROMBADA })
    return [{ wallId: w.id, antes: w.door }]
  })
}

/** A porta volta a ser a de antes do tiro. A que o mestre fechou, trocou ou apagou depois fica como ele a deixou. */
function devolverPortas({ mapId, portas }: CartaDoTiro): void {
  if (mapId === undefined || portas === undefined) return
  for (const { wallId, antes } of portas) {
    const agora = mapaDoTiro(mapId)?.walls.find((w) => w.id === wallId)?.door
    if (agora?.open === true && agora.animacao === ANIMACAO_ARROMBADA) trocarPorta(mapId, wallId, antes)
  }
}

/** A bala volta à mochila da ficha, na cena onde ela atirou. A ficha que saiu de lá fica sem: o mestre a dá à mão. */
function devolverABala({ mapId, sceneId, tokenId, vaga }: BalaGasta): void {
  const ficha = mapaDoTiro(mapId)?.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined) return
  applyItemsInScene({ ...(sceneId === null ? {} : { sceneId }), mochilas: [{ tokenId, mochila: devolverBala(carriedItemsOf(ficha), vaga) }] })
}

/** A queda e o rumo a menos disto um do outro, em px, são o mesmo ponto: nada segurou a bala. */
const MESMO_PONTO_PX = 1

const longe = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y)

/** Alguma bala passou por uma parede do mapa que não está no da bala? Sem a linha da carta, o mestre leria isso como defeito. */
function passouPorEscondida(canhao: CanhaoResolvido, tiro: TiroComCarta['tiro'], map: MapData, daBala: MapData): boolean {
  const peca = acharCanhao(map, tiro.peca)
  if (daBala === map || peca === undefined) return false
  const comTodas = quedasNoMapa(canhao, tiro, map, peca)
  return quedasNoMapa(canhao, tiro, daBala, peca).some((queda, i) => longe(queda, comTodas[i] ?? queda) >= MESMO_PONTO_PX)
}

/** A quantas casas da boca a parede segurou o tiro; `null` = alguma bala chegou aonde ia. */
function casasAteAParede({ origem, quedas, rumos }: Pick<TiroDoMestre, 'origem' | 'quedas' | 'rumos'>, grid: number): number | null {
  if (rumos === undefined || quedas.length === 0) return null
  const livre = quedas.some((q, i) => longe(q, rumos[i] ?? q) < MESMO_PONTO_PX)
  return livre ? null : Math.min(...quedas.map((q) => longe(origem, q))) / grid
}

/** O canhão da carta passa por cima das paredes agora? A ficha do objeto manda: o mestre pode ter mudado lá, ou desfeito. */
export function passaPorCima({ mapId, naParede }: CartaDoTiro): boolean {
  const map = mapId === undefined ? null : mapaDoTiro(mapId)
  const peca = map === null || naParede === undefined ? undefined : acharCanhao(map, naParede.peca)
  return peca !== undefined && canhaoLigado(peca) && !canhaoDaPeca(peca).paraNaParede
}

/** O botão da carta: o mesmo "Para na parede" da ficha do objeto, na cena em que o canhão está. */
export function trocarParedeDaCarta({ mapId, naParede }: CartaDoTiro, passa: boolean): void {
  if (mapId === undefined || naParede === undefined) return
  const map = mapaDoTiro(mapId)
  const canhao = map === null ? undefined : acharCanhao(map, naParede.peca)?.canhao
  if (canhao === undefined) return
  const { paraNaParede: _antes, ...resto } = canhao
  const novo: CanhaoDoObjeto = passa ? { ...resto, paraNaParede: false } : resto
  if (useMapStore.getState().map.id === mapId) {
    useMapStore.getState().darCanhaoAPeca(naParede.peca, novo)
    return
  }
  const cena = cenaDeFundo(mapId)
  if (cena !== null) useAdventureStore.getState().updateBackgroundScene(cena.sceneId, (map) => comCanhaoNaPeca(map, naParede.peca, novo))
}

export function abrirCartaNaQueda({ tiro, canhao, titulo, ultimaQueda, caiu, acao, bala, mapaDaBala = (map) => map }: TiroComCarta): void {
  window.setTimeout(() => {
    useCanhaoStore.getState().caiu(tiro.id)
    const antes = mapaDoTiro(tiro.mapId)
    if (antes === null) return
    const escondida = passouPorEscondida(canhao, tiro, antes, mapaDaBala(antes))
    const portas = arrombar(portasArrombadas(canhao, tiro, antes, mapaDaBala(antes)), antes)
    const map = mapaDoTiro(tiro.mapId) ?? antes
    const pegos = pegosPelasBalas(canhao, tiro, map, mapaDaBala(map))
    caiu?.(pegos.map((a) => a.id))
    const naParede = portas.length > 0 ? null : casasAteAParede(tiro, map.grid)
    useCanhaoStore.getState().abrirCarta({
      id: tiro.id, titulo, estado: 'pendente', atingidos: linhasDaCarta(pegos, map.tokens), tirada: [], daJogadora: caiu !== undefined,
      ...(map.id === useMapStore.getState().map.id ? {} : { onde: map.name }),
      ...(acao === undefined ? {} : { acao }),
      ...(bala === undefined ? {} : { bala }),
      ...(escondida ? { passouPorEscondida: true as const } : {}),
      ...(portas.length === 0 ? {} : { portas, mapId: tiro.mapId }),
      ...(naParede === null ? {} : { naParede: { peca: tiro.peca, casas: naParede }, mapId: tiro.mapId }),
    })
  }, ultimaQueda * 1000)
}

export interface DecisoesDaCarta {
  aplicar: (carta: CartaDoTiro) => void
  naoVale: (carta: CartaDoTiro) => void
  desfazer: (carta: CartaDoTiro) => void
}

/** `aoDecidir`: a decisão do tiro de uma jogadora, que a ponte leva a ela. */
export function decisoesDaCarta(aoDecidir: (tiroId: string, decisao: DecisaoDoTiro) => void): DecisoesDaCarta {
  const contar = (carta: CartaDoTiro, decisao: DecisaoDoTiro) => {
    if (carta.daJogadora) aoDecidir(carta.id, decisao)
  }
  return {
    aplicar: (carta) => {
      const tirada = tirarVidaDoTiro(carta.atingidos)
      useCanhaoStore.getState().marcarCarta(carta.id, 'aplicado', tirada)
      contar(carta, 'valeu')
    },
    naoVale: (carta) => {
      devolverPortas(carta)
      useCanhaoStore.getState().marcarCarta(carta.id, 'nao-vale')
      contar(carta, 'naoVale')
    },
    desfazer: (carta) => {
      devolverVidaDoTiro(carta.tirada)
      devolverPortas(carta)
      if (carta.acao !== undefined) devolverAAcao(carta.acao)
      if (carta.bala !== undefined) devolverABala(carta.bala)
      useCanhaoStore.getState().tirarCarta(carta.id)
      contar(carta, 'desfeito')
    },
  }
}
