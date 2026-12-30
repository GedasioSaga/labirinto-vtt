import type { ExitPassage, MapData, Pin, PinDestination, PinExit, PinExitLabel, PinPassage } from '../types/map'
import { ladoDeQuemSenta, passaDeUmaCasa, type QuemSenta } from '../regras/assentoDoCorpo'
import { bordaDoMapa, noMapaMaisPerto } from '../regras/bordaDoMapa'
import { gatherSpots, seatChecker, seatIsTaken } from './gatherParty'
import { bocaDoBueiro, chegadaLongeDaPedra, ehEscadaDeBueiro } from './escadaDeBueiro'
import { PIN_HEAD_OFFSET, PIN_HEAD_RADIUS, PIN_HEIGHT, passageOf, pinSummary } from './pins'
import { SCENE_TRAIL_SEPARATOR } from './adventure'
import { seatTokenCenter } from './tokenSize'
import { snapPointForTarget } from '../pixi/tokenInteraction'
import { pisoDe, type LugarNoPiso } from './pisoDaEntidade'

/**
 * PINO DE VIAGEM — as regras da ligação, puras: sem store, sem DOM, sem Pixi.
 *
 * Um pino de viagem leva a outra cena da aventura e chega num pino PAR de lá,
 * que é o ponto de chegada. A ligação mora nos DOIS pinos (mão dupla):
 * A → (cena B, pino B) e B → (cena A, pino A), para o par sempre trazer de
 * volta. Só conta como ligado o par que se aponta de volta: meia ligação
 * (sobra de um desfazer, arquivo editado à mão) é "sem destino" na tela e no
 * clique — o mestre nunca atravessa para um lugar de onde o pino não o traz.
 */

/** Forma de destino que o resto do app pode usar sem conferir de novo. */
export function isPinDestination(value: unknown): value is PinDestination {
  if (value === null || typeof value !== 'object') return false
  const { sceneId, pinId } = value as Record<string, unknown>
  return typeof sceneId === 'string' && sceneId.length > 0 && typeof pinId === 'string' && pinId.length > 0
}

/**
 * Leitura do disco: a forma certa vira destino (só os dois campos, sem o que
 * mais o arquivo trouxer); qualquer outra coisa é "sem destino".
 */
export function readPinDestination(value: unknown): PinDestination | null {
  return isPinDestination(value) ? { sceneId: value.sceneId, pinId: value.pinId } : null
}

/** Mesmo destino. Ausente e `null` são o mesmo "sem destino". */
export function sameDestination(a: PinDestination | null | undefined, b: PinDestination | null | undefined): boolean {
  if (!a || !b) return !a && !b
  return a.sceneId === b.sceneId && a.pinId === b.pinId
}

/** O destino que vale: só pino de VIAGEM leva a algum lugar. */
export function travelDestinationOf(pin: Pin): PinDestination | null {
  return pin.kind === 'viagem' && isPinDestination(pin.destino) ? pin.destino : null
}

/**
 * MÃO ÚNICA — o pino é a CHEGADA OCULTA de uma ligação que não volta.
 *
 * Só vale no pino de viagem: a marca esquecida num pino que virou "!" (o
 * mestre trocou o tipo) não pode sumir com um marcador comum da tela do
 * jogador. Voltando a ser de viagem, a ligação e a marca voltam juntas.
 * Quem pergunta: o recorte do jogador, o host (pedido de viagem), o painel e
 * o desenho do mestre — um predicado só para os quatro.
 */
export function isArrivalOnly(pin: Pin): boolean {
  return pin.kind === 'viagem' && pin.soChegada === true
}

/**
 * Marca (`on`) ou desmarca o pino `pinId` desta cena como chegada oculta.
 * Devolve o MESMO mapa quando nada muda, para quem grava não sujar a cena à toa.
 * Pino que sumiu ou que não é de viagem fica como está.
 */
export function setArrivalOnly(map: MapData, pinId: string, on: boolean): MapData {
  const pin = map.pins.find((p) => p.id === pinId)
  if (pin === undefined || pin.kind !== 'viagem') return map
  if ((pin.soChegada === true) === on) return map
  return {
    ...map,
    pins: map.pins.map((p) => {
      if (p.id !== pinId) return p
      if (on) return { ...p, soChegada: true }
      // Desmarcar TIRA a chave, em vez de gravar `undefined`: o pino volta a
      // ser, campo a campo, o par de sempre.
      const { soChegada: _tirada, ...semMarca } = p
      return semMarca
    }),
  }
}

/**
 * ENCRUZILHADA — um pino de viagem com várias saídas.
 *
 * A principal continua em `Pin.destino` (rótulo em `Pin.rotulo`) e as outras
 * em `Pin.saidas`: mapa gravado antes disto abre sem migração, e todo código
 * que só conhece `destino` continua certo para o pino de uma saída. O id da
 * principal é fixo — é o que vale quando o pedido do jogador não diz a saída
 * (cliente antigo) — e nenhuma saída extra pode usá-lo.
 */
export const SAIDA_PRINCIPAL = 'principal'
/** Teto do id de uma saída: o mesmo `REQ_ID_MAX_LENGTH` que o protocolo aceita no pedido. */
export const EXIT_ID_MAX_LENGTH = 64
/** Teto do rótulo: cabe num botão do cartão do jogador sem virar parágrafo. */
export const EXIT_LABEL_MAX_LENGTH = 40
/**
 * Teto de saídas EXTRAS de um pino (12 saídas contando a principal). Sem ele,
 * um arquivo com dezenas de milhares de saídas válidas congelava o host: o
 * recorte do jogador remonta `escolhas` por pino a cada envio, e a comparação
 * de ligações é quadrática no número de saídas (revisão de segurança, 22/09).
 */
export const EXIT_EXTRA_MAX_COUNT = 11

/** Uma saída que leva a algum lugar, com o id que o pedido do jogador usa. */
export interface TravelExit {
  id: string
  rotulo: string
  destino: PinDestination
  /** MODO POR SAÍDA: o modo próprio da saída extra (a principal nunca tem: o dela é o do pino). */
  passagem?: ExitPassage
}

/** O rótulo como o disco e o painel o guardam: texto, sem espaço nas pontas, no teto. */
export function cleanExitLabel(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, EXIT_LABEL_MAX_LENGTH) : ''
}

/**
 * Leitura do disco das saídas extras. Saída sem id, com id repetido (ou o da
 * principal), longo demais, ou com destino fora da forma é DESCARTADA — as
 * outras ficam. Nada sobrou = campo ausente, o pino de uma saída de sempre.
 */
export function readPinExits(value: unknown): PinExit[] | undefined {
  if (!Array.isArray(value)) return undefined
  const vistos = new Set<string>([SAIDA_PRINCIPAL])
  const saidas: PinExit[] = []
  for (const item of value) {
    if (saidas.length >= EXIT_EXTRA_MAX_COUNT) break
    if (item === null || typeof item !== 'object') continue
    const { id, rotulo, destino } = item as Record<string, unknown> // objeto não-nulo acima; cada campo é conferido abaixo
    if (typeof id !== 'string' || id.length === 0 || id.length > EXIT_ID_MAX_LENGTH || vistos.has(id)) continue
    const lido = readPinDestination(destino)
    if (lido === null) continue
    vistos.add(id)
    const saida: PinExit = { id, rotulo: cleanExitLabel(rotulo), destino: lido }
    // MODO POR SAÍDA: só um modo da lista volta; o resto (o passe, texto
    // torto) volta AUSENTE — a saída segue o modo da principal.
    const passagem = (item as Record<string, unknown>).passagem // objeto não-nulo acima; o valor é conferido na linha seguinte
    if (isExitPassage(passagem)) saida.passagem = passagem
    saidas.push(saida)
  }
  return saidas.length === 0 ? undefined : saidas
}

/** Os modos que uma saída pode ter por conta própria, na ordem do painel do mestre. */
export const EXIT_PASSAGE_ORDER: readonly ExitPassage[] = ['pede', 'livre', 'trancada']

/** Guarda de leitura do modo de uma saída: arquivo editado à mão ou host de versão futura não vale. */
export function isExitPassage(value: unknown): value is ExitPassage {
  return EXIT_PASSAGE_ORDER.some((passage) => passage === value)
}

/**
 * MODO POR SAÍDA — como o jogador passa pela saída `exitId` (ausente = a
 * principal). A principal é o modo do pino; a extra usa o dela e, sem modo
 * próprio (ou com um torto), o da principal. Id que não é saída deste pino
 * também responde o do pino: quem recusa a saída inventada é o host, depois.
 */
export function exitPassageOf(pin: Pin, exitId: string = SAIDA_PRINCIPAL): PinPassage {
  if (exitId === SAIDA_PRINCIPAL) return passageOf(pin)
  const propria = (pin.saidas ?? []).find((saida) => saida.id === exitId)?.passagem
  return isExitPassage(propria) ? propria : passageOf(pin)
}

/**
 * O mesmo, lido do pino que o JOGADOR recebeu: o modo vem em `escolhas[]`
 * (só quando difere do pino). O pacote chega da rede sem conferência campo a
 * campo: modo torto cai no do pino.
 */
export function playerExitPassageOf(pin: Pick<Pin, 'passagem' | 'escolhas'>, exitId?: string): PinPassage {
  const propria = exitId === undefined ? undefined : (pin.escolhas ?? []).find((saida) => saida.id === exitId)?.passagem
  return isExitPassage(propria) ? propria : passageOf(pin)
}

/** Pedido pela saída `exitId` trancada que aceita tentativas: trancada e o pino sem a marca `mudo`. */
export function acceptsLockedExitRequest(pin: Pin, exitId: string = SAIDA_PRINCIPAL): boolean {
  return exitPassageOf(pin, exitId) === 'trancada' && pin.mudo !== true
}

/** O que muda num pino quando o modo de uma saída muda: vai direto para `updatePin`. */
export type ExitPassagePatch = Partial<Pick<Pin, 'passagem' | 'saidas'>>

/**
 * Grava o modo da saída `exitId`. Na principal é o modo do pino (`undefined`
 * = "pede", o de sempre). Na extra, `undefined` TIRA a chave: a saída volta a
 * seguir a principal. Saída que não é deste pino não muda nada.
 */
export function setExitPassage(pin: Pin, exitId: string, passagem: ExitPassage | undefined): ExitPassagePatch {
  if (exitId === SAIDA_PRINCIPAL) return { passagem }
  const extras = pin.saidas ?? []
  if (!extras.some((saida) => saida.id === exitId)) return {}
  return {
    saidas: extras.map((saida) => {
      if (saida.id !== exitId) return saida
      if (passagem !== undefined) return { ...saida, passagem }
      const { passagem: _tirada, ...semModo } = saida
      return semModo
    }),
  }
}

/**
 * "Trancar/Destrancar os dois lados" vale para o pino INTEIRO: as saídas
 * extras que `escolhe` aceita perdem o modo próprio e voltam a seguir a
 * principal — uma "Escada" livre deixada assim continuaria abrindo com o
 * pino "trancado". Devolve `undefined` quando nenhuma delas tinha modo
 * próprio: não há o que gravar em `saidas`.
 */
export function extrasFollowingMain(pin: Pin, escolhe: (saida: PinExit) => boolean = () => true): PinExit[] | undefined {
  const extras = pin.saidas ?? []
  if (!extras.some((saida) => saida.passagem !== undefined && escolhe(saida))) return undefined
  return extras.map((saida) => {
    if (saida.passagem === undefined || !escolhe(saida)) return saida
    const { passagem: _tirada, ...semModo } = saida
    return semModo
  })
}

/**
 * Como o jogador passa pelo PAR de volta a `destino` (este pino): o modo da
 * saída do par que leva até aqui — o par também pode ser uma encruzilhada, e
 * a volta pode ser uma extra com modo próprio. Só é "trancada" se TODA saída
 * de volta estiver trancada; par que não volta responde o modo do pino.
 */
export function backPassageOf(partner: Pin, destino: PinDestination): PinPassage {
  const modos = travelExitsOf(partner)
    .filter((saida) => sameDestination(saida.destino, destino))
    .map((saida) => exitPassageOf(partner, saida.id))
  if (modos.length === 0) return passageOf(partner)
  return modos.find((modo) => modo !== 'trancada') ?? 'trancada'
}

/** As saídas que levam a algum lugar, na ordem: a principal primeiro. Só pino de VIAGEM tem saída. */
export function travelExitsOf(pin: Pin): TravelExit[] {
  if (pin.kind !== 'viagem') return []
  const saidas: TravelExit[] = []
  if (isPinDestination(pin.destino)) saidas.push({ id: SAIDA_PRINCIPAL, rotulo: pin.rotulo ?? '', destino: pin.destino })
  for (const saida of pin.saidas ?? []) {
    if (saida.id !== SAIDA_PRINCIPAL && isPinDestination(saida.destino)) saidas.push(saida)
  }
  return saidas
}

/** A saída `exitId` do pino (ausente = a principal), ou `null` se ela não leva a lugar nenhum. */
export function travelExitOf(pin: Pin, exitId: string = SAIDA_PRINCIPAL): TravelExit | null {
  return travelExitsOf(pin).find((saida) => saida.id === exitId) ?? null
}

/**
 * O que o JOGADOR lê de cada saída: o id e o rótulo, nunca o destino. Sem
 * rótulo, "Saída 1", "Saída 2"… pela posição — um botão sem nome não dá
 * para escolher.
 */
export function exitLabelsOf(pin: Pin): PinExitLabel[] {
  return travelExitsOf(pin).map((saida, index) => {
    const rotulo = cleanExitLabel(saida.rotulo)
    return { id: saida.id, rotulo: rotulo === '' ? `Saída ${index + 1}` : rotulo }
  })
}

/**
 * As saídas de uma placa que o jogador ainda NÃO consegue ler (pino "só de
 * perto", ficha longe): o id fica — é com ele que o pedido de passagem volta —,
 * mas o nome vira "Saída N" pela posição. O rótulo é texto escrito na placa, e
 * texto de pino "só de perto" não sai de longe.
 */
export function unreadExitLabels(saidas: readonly PinExitLabel[]): PinExitLabel[] {
  return saidas.map((saida, index) => ({ id: saida.id, rotulo: `Saída ${index + 1}` }))
}

/** Alguma saída do pino leva a `destino`. É assim que o par "aponta de volta". */
export function leadsTo(pin: Pin, destino: PinDestination): boolean {
  return travelExitsOf(pin).some((saida) => sameDestination(saida.destino, destino))
}

/** O que muda num pino quando uma saída dele muda: vai direto para `updatePin`. */
export type ExitPatch = Partial<Pick<Pin, 'destino' | 'rotulo' | 'saidas' | 'passagem'>>

/**
 * Qual extra sobe para o lugar da principal. Em regra, a primeira. No pino
 * de PASSE ou TRANCADO, sobe a primeira extra que passa no MODO DO PINO (sem
 * modo próprio, ou com o próprio igual ao do pino), se houver: o modo do pino
 * não muda. O passe (`Pin.passe`), o "Abre com" e o motivo são do pino e só
 * valem com ele nesse modo (`keyForPin`, `blockReasonOf`) — gravar o modo
 * antigo por escrito na extra que fica não os leva junto, e a Chave de ferro
 * deixaria de abrir o Poço. Nenhuma extra nesse modo: nenhuma saída que fica
 * depende deles, e sobe a primeira.
 */
function exitToPromote(modoAntigo: PinPassage, extras: readonly PinExit[]): PinExit | undefined {
  const [primeira] = extras
  if (primeira === undefined || (modoAntigo !== 'passe' && modoAntigo !== 'trancada')) return primeira
  const passaNoModoDoPino = (saida: PinExit): boolean => !isExitPassage(saida.passagem) || saida.passagem === modoAntigo
  return extras.find(passaNoModoDoPino) ?? primeira
}

/**
 * Uma extra (`exitToPromote`) sobe para o lugar da principal levando o MODO
 * dela: o modo da principal é o do pino, então o modo próprio da extra vira o
 * do pino. As extras que ficam e seguiam a principal sem modo próprio ganham
 * o modo antigo por escrito, para a troca do pino não mudar como se passa por
 * elas. Extra promovida sem modo próprio já seguia o pino: nada muda no modo.
 * As outras extras ficam na ordem em que estavam.
 */
function promoteExtraExit(pin: Pin, extras: readonly PinExit[]): ExitPatch {
  const modoAntigo = passageOf(pin)
  const promovida = exitToPromote(modoAntigo, extras)
  if (promovida === undefined) return { destino: null }
  const resto = extras.filter((saida) => saida !== promovida)
  const rotulo = promovida.rotulo === '' ? undefined : promovida.rotulo
  const modoNovo = isExitPassage(promovida.passagem) ? promovida.passagem : modoAntigo
  const saidas = resto.length === 0 ? undefined : resto
  if (modoNovo === modoAntigo) return { destino: promovida.destino, rotulo, saidas }
  // Aqui o modo antigo só é 'passe' ou 'trancada' se nenhuma extra que fica
  // passa nesse modo (`exitToPromote`): todas têm outro modo próprio e passam intactas.
  const restoComModo = resto.map((saida) =>
    isExitPassage(saida.passagem) || !isExitPassage(modoAntigo) ? saida : { ...saida, passagem: modoAntigo },
  )
  return { destino: promovida.destino, rotulo, passagem: modoNovo, saidas: restoComModo.length === 0 ? undefined : restoComModo }
}

/**
 * Liga a saída `exitId` a `destino`, ou a desliga (`null`). Desligar a
 * principal de uma encruzilhada faz uma extra (em regra a primeira) subir
 * para o lugar dela, com o modo dela (`promoteExtraExit`): a principal é a que o cliente antigo
 * pede, e um pino com saídas extras e sem principal deixaria esse jogador sem
 * porta nenhuma.
 * Não confere o tipo do pino: quem desliga o par de um pino que deixou de ser
 * de viagem ainda precisa achar a ligação crua.
 */
export function setExitDestination(pin: Pin, exitId: string, destino: PinDestination | null): ExitPatch {
  const extras = pin.saidas ?? []
  if (exitId === SAIDA_PRINCIPAL) {
    if (destino !== null) return { destino }
    return promoteExtraExit(pin, extras)
  }
  if (!extras.some((saida) => saida.id === exitId)) return {}
  if (destino === null) {
    const resto = extras.filter((saida) => saida.id !== exitId)
    return { saidas: resto.length === 0 ? undefined : resto }
  }
  return { saidas: extras.map((saida) => (saida.id === exitId ? { ...saida, destino } : saida)) }
}

/**
 * "+ Outra saída": acrescenta a saída `exitId` para `destino`. Pino ainda sem
 * a principal ganha a principal — a primeira ligação é sempre a de hoje.
 */
export function addExit(pin: Pin, exitId: string, destino: PinDestination): ExitPatch {
  if (!isPinDestination(pin.destino)) return { destino }
  const extras = pin.saidas ?? []
  if (extras.length >= EXIT_EXTRA_MAX_COUNT) return {}
  return { saidas: [...extras, { id: exitId, rotulo: '', destino }] }
}

/** Dá nome à saída `exitId`. Vazio = sem nome (o jogador lê "Saída N"). */
export function renameExit(pin: Pin, exitId: string, rotulo: string): ExitPatch {
  const limpo = cleanExitLabel(rotulo)
  if (exitId === SAIDA_PRINCIPAL) return { rotulo: limpo === '' ? undefined : limpo }
  const extras = pin.saidas ?? []
  if (!extras.some((saida) => saida.id === exitId)) return {}
  return { saidas: extras.map((saida) => (saida.id === exitId ? { ...saida, rotulo: limpo } : saida)) }
}

/** Mesmas saídas, mesmos rótulos, mesmos modos: o que `updatePin` usa para não empilhar desfazer vazio. */
export function sameExits(a: Pin, b: Pin): boolean {
  if ((a.rotulo ?? '') !== (b.rotulo ?? '')) return false
  const x = a.saidas ?? []
  const y = b.saidas ?? []
  return (
    x.length === y.length &&
    x.every((saida, i) => saida.id === y[i].id && saida.rotulo === y[i].rotulo && saida.passagem === y[i].passagem && sameDestination(saida.destino, y[i].destino))
  )
}

/** As ligações CRUAS do pino (sem conferir tipo nem forma), com o id de cada saída. */
function rawLinks(pin: Pin): { id: string; destino: PinDestination | null | undefined }[] {
  return [{ id: SAIDA_PRINCIPAL, destino: pin.destino }, ...(pin.saidas ?? [])]
}

/** Uma cena como a ligação a enxerga: o nome e o mapa (`null` = a cena não abriu). */
export interface TravelScene {
  name: string
  map: MapData | null
  /** Sem mapa só por enquanto: a cena ainda está vindo do disco. Ausente = não está carregando. */
  loading?: boolean
}

/** Para onde um pino de viagem leva, do ponto de vista da cena onde ele está. */
export type PinTravel =
  | { status: 'sem-destino' }
  /**
   * A cena de destino está na aventura, mas o mapa dela não está aqui: o
   * arquivo não abriu, ou (`loading`) ainda está sendo lido do disco.
   */
  | { status: 'indisponivel'; sceneId: string; sceneName: string; loading?: boolean }
  /**
   * `sameScene`: ATALHO NA MESMA CENA — o par mora no mesmo mapa (a escada do
   * térreo que leva ao topo da mesma torre). Ausente na viagem entre cenas.
   */
  | { status: 'ligado'; sceneId: string; sceneName: string; partner: Pin; sameScene?: true }

const SEM_DESTINO: PinTravel = { status: 'sem-destino' }

/**
 * Resolve a ligação da saída `exitId` de `pin` (ausente = a principal), que
 * mora na cena `hereSceneId`. `sceneById` entrega as cenas da aventura (a
 * aberta e as de fundo). O par vale se QUALQUER saída dele volta para este
 * pino: o par também pode ser uma encruzilhada.
 *
 * ATALHO NA MESMA CENA: o destino pode ser outro pino do MESMO mapa, com as
 * mesmas regras (mão dupla, modo de passagem, mão única). Um pino nunca leva
 * a si mesmo.
 */
export function resolvePinTravel(
  pin: Pin,
  hereSceneId: string | null,
  sceneById: (sceneId: string) => TravelScene | null,
  exitId: string = SAIDA_PRINCIPAL,
): PinTravel {
  const destino = travelExitOf(pin, exitId)?.destino ?? null
  if (destino === null || hereSceneId === null) return SEM_DESTINO
  const sameScene = destino.sceneId === hereSceneId
  if (sameScene && destino.pinId === pin.id) return SEM_DESTINO
  const scene = sceneById(destino.sceneId)
  if (scene === null) return SEM_DESTINO
  if (scene.map === null) {
    const indisponivel: PinTravel = { status: 'indisponivel', sceneId: destino.sceneId, sceneName: scene.name }
    return scene.loading === true ? { ...indisponivel, loading: true } : indisponivel
  }
  const partner = scene.map.pins.find((p) => p.id === destino.pinId)
  if (partner === undefined) return SEM_DESTINO
  if (!leadsTo(partner, { sceneId: hereSceneId, pinId: pin.id })) return SEM_DESTINO
  if (sameScene) return { status: 'ligado', sceneId: destino.sceneId, sceneName: scene.name, partner, sameScene: true }
  return { status: 'ligado', sceneId: destino.sceneId, sceneName: scene.name, partner }
}

/** Nome do "Outro ponto desta cena", como o painel do mestre o diz. */
export const SAME_SCENE_PLACE = 'outro ponto desta cena'

/**
 * Para onde a ligação leva, em texto do mestre: o nome da cena, ou
 * "outro ponto desta cena" no atalho. Nunca vai ao jogador.
 */
export function travelPlaceName(travel: Extract<PinTravel, { status: 'ligado' }>): string {
  return travel.sameScene === true ? SAME_SCENE_PLACE : travel.sceneName
}

/**
 * PASSAGEM SÓ DE IDA: por pino (id), as saídas (ids) cujo par é a chegada
 * oculta. Pino sem saída só de ida não entra. É o que o recorte do jogador
 * usa para marcar `semVolta` / `soIda` — só os ids DESTA cena, nada da outra.
 */
export type OneWayExits = ReadonlyMap<string, ReadonlySet<string>>

/**
 * As saídas só de ida dos pinos de `map`, a cena `hereSceneId`. Só conta a
 * ligação que `resolvePinTravel` dá como ligada (o par existe e aponta de
 * volta) e cujo par é `isArrivalOnly`. Cena de destino que não abriu fica de
 * fora: sem certeza, o cartão não promete nada.
 */
export function oneWayExitsOf(
  map: MapData,
  hereSceneId: string | null,
  sceneById: (sceneId: string) => TravelScene | null,
): OneWayExits {
  const found = new Map<string, Set<string>>()
  if (hereSceneId === null) return found
  for (const pin of map.pins) {
    for (const saida of travelExitsOf(pin)) {
      const travel = resolvePinTravel(pin, hereSceneId, sceneById, saida.id)
      if (travel.status !== 'ligado' || !isArrivalOnly(travel.partner)) continue
      const exits = found.get(pin.id) ?? new Set<string>()
      exits.add(saida.id)
      found.set(pin.id, exits)
    }
  }
  return found
}

/** Um pino da cena aberta cuja ligação mudou entre dois estados do mapa. */
export interface TravelLinkChange {
  pinId: string
  before: PinDestination | null
  after: PinDestination | null
}

/** Os destinos de todas as saídas de cada pino de viagem que leva a algum lugar. */
function linksOf(pins: readonly Pin[]): Map<string, PinDestination[]> {
  const links = new Map<string, PinDestination[]>()
  for (const pin of pins) {
    const destinos = travelExitsOf(pin).map((saida) => saida.destino)
    if (destinos.length > 0) links.set(pin.id, destinos)
  }
  return links
}

const semOs = (lista: readonly PinDestination[], tirar: readonly PinDestination[]): PinDestination[] =>
  lista.filter((destino) => !tirar.some((outro) => sameDestination(outro, destino)))

/**
 * O que mudou nas ligações entre `before` e `after` da MESMA cena: pino
 * ligado, desligado, religado a outro par, apagado (sai com `after: null`),
 * devolvido pelo desfazer (entra com `before: null`) ou que deixou de ser de
 * viagem. É a entrada de quem mantém o par do outro lado em dia.
 *
 * Numa encruzilhada cada saída é uma ligação: o que saiu e o que entrou são
 * pareados na ordem (religar uma saída continua sendo UMA mudança com antes e
 * depois), e o que sobra sai sozinho. Saída que só mudou de rótulo não muda
 * ligação nenhuma.
 */
export function travelLinkChanges(before: readonly Pin[], after: readonly Pin[]): TravelLinkChange[] {
  if (before === after) return []
  const antes = linksOf(before)
  const depois = linksOf(after)
  const changes: TravelLinkChange[] = []
  const parear = (pinId: string, eram: readonly PinDestination[], sao: readonly PinDestination[]) => {
    const sairam = semOs(eram, sao)
    const entraram = semOs(sao, eram)
    for (let i = 0; i < Math.max(sairam.length, entraram.length); i++) {
      changes.push({ pinId, before: sairam[i] ?? null, after: entraram[i] ?? null })
    }
  }
  for (const [pinId, destinos] of depois) parear(pinId, antes.get(pinId) ?? [], destinos)
  for (const [pinId, destinos] of antes) {
    if (!depois.has(pinId)) parear(pinId, destinos, [])
  }
  return changes
}

function withPatch(map: MapData, pinId: string, patch: ExitPatch): MapData {
  return { ...map, pins: map.pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p)) }
}

/**
 * Grava no pino `partnerId` desta cena a volta para `back` (o outro lado da
 * mão dupla). Devolve o mapa — o MESMO objeto quando nada muda — e o destino
 * que o par tinha antes, que perdeu a volta e precisa ser desligado.
 * Pino que sumiu ou que não é de viagem não é ligado: a ida fica sem volta e
 * `resolvePinTravel` a trata como "sem destino".
 */
export function linkBack(map: MapData, partnerId: string, back: PinDestination): { map: MapData; displaced: PinDestination | null } {
  const partner = map.pins.find((p) => p.id === partnerId)
  if (partner === undefined || partner.kind !== 'viagem') return { map, displaced: null }
  // O par já volta para cá por alguma saída (ele mesmo pode ser encruzilhada): nada a gravar.
  if (leadsTo(partner, back)) return { map, displaced: null }
  const current = travelDestinationOf(partner)
  return { map: withPatch(map, partnerId, { destino: { sceneId: back.sceneId, pinId: back.pinId } }), displaced: current }
}

/**
 * Desliga, no pino `partnerId` desta cena, a saída que ainda leva a `back`.
 * Quem já foi religado a outro par fica como está: desligar A não pode
 * desmanchar a ligação nova de B com C. Numa encruzilhada, só a saída que
 * voltava para `back` sai; as outras ficam.
 */
export function unlinkBack(map: MapData, partnerId: string, back: PinDestination): MapData {
  const partner = map.pins.find((p) => p.id === partnerId)
  if (partner === undefined) return map
  const saida = rawLinks(partner).find((link) => sameDestination(link.destino, back))
  if (saida === undefined) return map
  const desligado = withPatch(map, partnerId, setExitDestination(partner, saida.id, null))
  // MÃO ÚNICA ÓRFÃ: a origem sumiu (apagada, religada a outro par, desligada)
  // e a chegada oculta volta a ser um pino de viagem COMUM, sem par — não
  // some. Apagar pino do mestre numa cena que ele nem está olhando seria
  // perder trabalho sem aviso; e uma chegada escondida sem origem ficaria
  // invisível ao jogador para sempre, sem motivo que o mestre enxergue.
  return setArrivalOnly(desligado, partnerId, false)
}

/** Alguma saída do pino de viagem leva à cena `sceneId`. É o pino que fica órfão se ela for apagada. */
export function leadsToScene(pin: Pin, sceneId: string): boolean {
  return travelExitsOf(pin).some((saida) => saida.destino.sceneId === sceneId)
}

/**
 * CENA APAGADA: desliga toda saída desta cena que levava a `goneSceneId`, e a
 * chegada oculta que vinha de lá volta a ser pino comum (mesmo motivo de
 * `unlinkBack`). As outras saídas de uma encruzilhada ficam. Devolve o MESMO
 * mapa quando nenhum pino levava à cena apagada.
 */
export function unlinkFromScene(map: MapData, goneSceneId: string): MapData {
  const exitToGone = (pin: Pin) => rawLinks(pin).find((link) => link.destino?.sceneId === goneSceneId)
  if (!map.pins.some((pin) => exitToGone(pin) !== undefined)) return map
  return {
    ...map,
    pins: map.pins.map((pin) => {
      let saida = exitToGone(pin)
      if (saida === undefined) return pin
      let solto = pin
      // Uma saída por volta: desligar a principal sobe a primeira extra para o
      // lugar dela, e cada volta tira uma ligação — o laço sempre termina.
      while (saida !== undefined) {
        solto = { ...solto, ...setExitDestination(solto, saida.id, null) }
        saida = exitToGone(solto)
      }
      if (solto.soChegada === undefined) return solto
      const { soChegada: _tirada, ...semMarca } = solto
      return semMarca
    }),
  }
}

/**
 * ATALHO NA MESMA CENA: liga a saída `exitId` do pino `pinId` (`null` = uma
 * saída nova, com o id `newExitId`) ao pino `partnerId` do MESMO mapa, e grava
 * a volta no par — os dois lados numa mudança só, porque não há cena de fundo
 * para o guardião da aventura manter. As mesmas regras da ligação entre cenas:
 * - um par, uma volta: outra saída daqui que chegava no par perde a ligação;
 * - o par antigo desta saída (se era desta cena) perde a volta;
 * - quem o par novo trazia antes (se era desta cena) perde a volta.
 * Ligação velha para OUTRA cena é desfeita lá pelo guardião, que enxerga a
 * mudança no mapa aberto. Devolve o MESMO mapa quando não dá para ligar: o
 * próprio pino, pino que não existe ou que não é de viagem.
 */
export function linkWithinScene(map: MapData, sceneId: string, pinId: string, exitId: string | null, partnerId: string, newExitId: string): MapData {
  if (pinId === partnerId) return map
  const pin = map.pins.find((p) => p.id === pinId)
  const partner = map.pins.find((p) => p.id === partnerId)
  if (pin === undefined || pin.kind !== 'viagem' || partner === undefined || partner.kind !== 'viagem') return map
  const destino: PinDestination = { sceneId, pinId: partnerId }
  const daqui: PinDestination = { sceneId, pinId }
  let next = map
  for (const other of map.pins) {
    for (const saida of travelExitsOf(other)) {
      if (!sameDestination(saida.destino, destino)) continue
      if (other.id === pinId && saida.id === exitId) continue
      const atual = next.pins.find((p) => p.id === other.id)
      if (atual !== undefined) next = withPatch(next, other.id, setExitDestination(atual, saida.id, null))
    }
  }
  const velho = exitId === null ? undefined : rawLinks(pin).find((link) => link.id === exitId)?.destino
  if (isPinDestination(velho) && velho.sceneId === sceneId && velho.pinId !== partnerId) next = unlinkBack(next, velho.pinId, daqui)
  const atual = next.pins.find((p) => p.id === pinId)
  if (atual === undefined) return map
  // A saída pode ter mudado de id acima (a principal desligada e uma extra
  // subindo no lugar): a que ainda não existe vira nova.
  const alvo = exitId !== null && exitId !== SAIDA_PRINCIPAL && !(atual.saidas ?? []).some((s) => s.id === exitId) ? null : exitId
  const ida = alvo === null ? addExit(atual, newExitId, destino) : setExitDestination(atual, alvo, destino)
  // Teto de saídas: sem ida, nada de volta — meia ligação não se grava.
  if (Object.keys(ida).length === 0) return map
  next = withPatch(next, pinId, ida)
  const volta = linkBack(next, partnerId, daqui)
  next = volta.map
  const deslocado = volta.displaced
  if (deslocado !== null && deslocado.sceneId === sceneId && deslocado.pinId !== pinId) next = unlinkBack(next, deslocado.pinId, destino)
  return next
}

/**
 * Desliga a saída `exitId` do pino `pinId`. Se ela levava a outro ponto do
 * MESMO mapa, o par perde a volta na mesma mudança (e, se era chegada
 * oculta, volta a ser um pino comum — ver `unlinkBack`). Ligação para outra
 * cena desliga só o lado daqui: o de lá é do guardião da aventura.
 * Saída sem ligação devolve o MESMO mapa.
 */
export function unlinkWithinScene(map: MapData, sceneId: string, pinId: string, exitId: string): MapData {
  const pin = map.pins.find((p) => p.id === pinId)
  if (pin === undefined) return map
  const velho = rawLinks(pin).find((link) => link.id === exitId)?.destino
  if (velho === undefined || velho === null) return map
  const desligado = withPatch(map, pinId, setExitDestination(pin, exitId, null))
  if (!isPinDestination(velho) || velho.sceneId !== sceneId || velho.pinId === pinId) return desligado
  return unlinkBack(desligado, velho.pinId, { sceneId, pinId })
}

/**
 * Onde nasce a chegada de um atalho na MESMA cena: na casa livre mais perto
 * do pino de origem (o mestre a arrasta até o outro andar), nunca em cima de
 * outro pino. Sem casa livre por perto, cai na regra da chegada de outra cena.
 */
export function nearbyArrivalPoint(map: MapData, origin: { x: number; y: number }): { x: number; y: number } {
  const largura = map.width * map.grid
  const altura = map.height * map.grid
  const livre = (x: number, y: number) => map.pins.every((p) => Math.hypot(p.x - x, p.y - y) >= PIN_HEAD_RADIUS * 2)
  for (let anel = 1; anel <= ANEIS_DE_PROCURA; anel++) {
    for (const [dx, dy] of DIRECOES) {
      const x = origin.x + dx * anel * map.grid
      const y = origin.y + dy * anel * map.grid
      if (x < 0 || y < 0 || x > largura || y > altura) continue
      if (livre(x, y)) return { x, y }
    }
  }
  return arrivalPoint(map)
}

/** Direções em que o pino de chegada procura lugar quando o centro já tem pino. */
const DIRECOES: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
]
/** Quantas casas para fora do centro a procura vai antes de desistir e empilhar. */
const ANEIS_DE_PROCURA = 4

/**
 * Onde o pino de chegada nasce: no centro da cena, para o mestre achar e
 * arrastar. Se o centro já tem pino (a segunda ligação para a mesma cena), a
 * chegada nasce na casa livre mais perto — dois pinos na mesma ponta deixariam
 * o de baixo impossível de clicar.
 */
export function arrivalPoint(map: MapData): { x: number; y: number } {
  const largura = map.width * map.grid
  const altura = map.height * map.grid
  const centro = { x: largura / 2, y: altura / 2 }
  const livre = (x: number, y: number) => map.pins.every((p) => Math.hypot(p.x - x, p.y - y) >= PIN_HEAD_RADIUS * 2)
  if (livre(centro.x, centro.y)) return centro
  for (let anel = 1; anel <= ANEIS_DE_PROCURA; anel++) {
    for (const [dx, dy] of DIRECOES) {
      const x = centro.x + dx * anel * map.grid
      const y = centro.y + dy * anel * map.grid
      if (x < 0 || y < 0 || x > largura || y > altura) continue
      if (livre(x, y)) return { x, y }
    }
  }
  return centro
}

/**
 * A casa do próprio pino par: a ponta grudada no centro da célula como o snap
 * de token do editor (`snapPointForTarget` + `seatTokenCenter`, o mesmo par de
 * `applySnap`), e puxada para dentro do mapa — pino arrastado até a borda não
 * pode largar a ficha fora do mundo, onde nenhum movimento a traria de volta.
 */
function pinSeat(map: MapData, partner: Pin, tokenCells: number): { x: number; y: number } {
  const raw = { x: partner.x, y: partner.y }
  const snapped = snapPointForTarget('token', map.gridShape, raw.x, raw.y, map.grid)
  const seated = map.gridShape === 'square' ? seatTokenCenter(raw, snapped, map.grid, tokenCells) : snapped
  const largura = map.width * map.grid
  const altura = map.height * map.grid
  return { x: Math.min(largura, Math.max(0, seated.x)), y: Math.min(altura, Math.max(0, seated.y)) }
}

/**
 * O mapa como a procura de casa livre o enxerga: só com as fichas que algum
 * jogador pode receber. Ficha secreta ou escondida pelo mestre não ocupa casa
 * — se ocupasse, a chegada desviaria dela e o jogador descobriria que há algo
 * ali. O preço é a do mestre ficar por baixo, e só ele a vê.
 */
export function withPlayerVisibleTokens(map: MapData): MapData {
  return { ...map, tokens: map.tokens.filter((t) => t.secret !== true && t.hidden !== true) }
}

/**
 * Onde o token de quem ATRAVESSA assenta na cena de destino: na casa livre
 * mais perto do pino par — a mesma procura do "Reunir o grupo aqui"
 * (`gatherSpots`): fora da casa do pino, sem cruzar parede, sem encostar em
 * outra ficha e sem cobrir a cabeça do pino, que continua tocável. Assim quem
 * passa pelo mesmo pino chega em casas vizinhas, e não empilhado (a ficha de
 * baixo sumia e o dono não a arrastava). `arrivingTokenId` é a própria ficha,
 * que não conta como obstáculo para si. Sem casa livre em volta (pino cercado),
 * cai na casa do pino, como antes: chegar empilhado é melhor que não chegar.
 * A de mais de uma casa e o veículo procuram antes um lugar em que o corpo inteiro fica fora da parede (`gatherSpots`).
 * Pelo bueiro, a ficha fica ainda meia casa longe da pedra (`longeDaPedraDoBueiro`).
 * `podeFicar`, de quem chama, recusa casas: a recusada é pulada, e se nem a do
 * pino serve a ficha fica no ponto dele.
 */
export function arrivalSpot(map: MapData, partner: Pin, quem: QuemSenta, arrivingTokenId?: string, podeFicar: (casa: { x: number; y: number }) => boolean = () => true): { x: number; y: number } {
  const moving = new Set(arrivingTokenId === undefined ? [] : [arrivingTokenId])
  const head = { x: partner.x, y: partner.y - PIN_HEAD_OFFSET, radius: PIN_HEAD_RADIUS }
  const [free] = gatherSpots(withPlayerVisibleTokens(map), partner, [quem], moving, [head], podeFicar)
  const casa = free ?? pinSeat(map, partner, ladoDeQuemSenta(quem))
  // O pino guardado além da borda do mapa: ela chega na beira mais perto dele, nunca do lado de fora.
  if (!podeFicar(casa)) return noMapaMaisPerto(bordaDoMapa(map), { x: partner.x, y: partner.y })
  const longe = longeDaPedraDoBueiro(map, partner, casa, quem, moving, head)
  return podeFicar(longe) ? longe : casa
}

/**
 * O pino par é o de um bueiro (`escadaId`): a chegada anda para fora até a
 * borda da ficha ficar a meia casa da pedra (`chegadaLongeDaPedra`), se a ficha
 * cabe lá (no chão, longe de parede, sem ficha em cima e sem cobrir a cabeça do
 * pino). Não cabe, ou não é bueiro: a casa que a procura achou.
 */
function longeDaPedraDoBueiro(
  map: MapData,
  partner: Pin,
  spot: { x: number; y: number },
  quem: QuemSenta,
  moving: ReadonlySet<string>,
  head: { x: number; y: number; radius: number },
): { x: number; y: number } {
  const escada = partner.escadaId === undefined ? undefined : map.stairs.find((s) => s.id === partner.escadaId)
  const boca = escada !== undefined && ehEscadaDeBueiro(escada) ? bocaDoBueiro(escada) : null
  if (boca === null) return spot
  const raio = (ladoDeQuemSenta(quem) * map.grid) / 2
  const longe = chegadaLongeDaPedra(boca, spot, raio, map.grid)
  if (longe === spot) return spot
  const cobreACabeca = Math.hypot(head.x - longe.x, head.y - longe.y) < raio + head.radius
  return !cobreACabeca && seatChecker(withPlayerVisibleTokens(map), moving, 'corpo', pisoDe(partner))(longe, quem) ? longe : spot
}

/** Até quantas casas do centro a chegada sem pino procura uma que sirva, quando o centro é um lugar em que ela pode ficar. */
const ANEIS_DA_CHEGADA_SEM_PINO = 6

/**
 * "Mandar para…" e "Enviar para cena" sem pino: o centro da cena
 * (`arrivalPoint`) quando está livre; ocupado por ficha, a casa livre mais
 * perto dele, pela mesma procura (`freeSeatNear`). Centro cortado por parede
 * ou fora do chão: a casa que serve mais perto dele (`seatChecker`) — a ficha
 * nunca nasce dentro de uma parede no meio da cena. Nenhuma serve até
 * `ANEIS_DA_CHEGADA_SEM_PINO` casas: o centro, como antes — chegar é melhor
 * que não chegar. `podeFicar`, de quem chama, recusa casas (a sala secreta
 * fechada, que a chegada abriria). Com o centro numa delas, a procura segue até
 * a borda da cena: ele só serve quando a cena não tem mais nenhum lugar.
 * A de mais de uma casa e o veículo procuram primeiro onde o corpo inteiro cabe; sem lugar assim, vale a regra de uma casa.
 */
export function arrivalSpotWithoutPin(map: MapData, quem: QuemSenta, arrivingTokenId?: string, podeFicar: (casa: { x: number; y: number }) => boolean = () => true): { x: number; y: number } {
  const centro = arrivalPoint(map)
  const tokenCells = ladoDeQuemSenta(quem)
  const visivel = withPlayerVisibleTokens(map)
  const chegando = new Set(arrivingTokenId === undefined ? [] : [arrivingTokenId])
  const centroServe = (regra: 'corpo' | 'meiaCasa'): boolean => podeFicar(centro) && seatChecker({ ...map, tokens: [] }, undefined, regra)(centro, quem)
  if (centroServe('corpo')) return freeSeatNear(map, centro, quem, arrivingTokenId, podeFicar)
  if (passaDeUmaCasa(quem)) {
    const cabeInteira = seatChecker(visivel, chegando)
    const inteira = casasEmVoltaDe(map, centro, tokenCells, ANEIS_DA_CHEGADA_SEM_PINO).find((casa) => podeFicar(casa) && cabeInteira(casa, quem))
    if (inteira !== undefined) return inteira
    if (centroServe('meiaCasa')) return freeSeatNear(map, centro, quem, arrivingTokenId, podeFicar)
  }
  const serve = seatChecker(visivel, chegando, 'meiaCasa')
  // O centro sai do meio até `ANEIS_DE_PROCURA` casas, por um pino (`arrivalPoint`).
  const ateABorda = Math.ceil(Math.max(map.width, map.height) / 2) + ANEIS_DE_PROCURA
  for (let aneis = ANEIS_DA_CHEGADA_SEM_PINO; ; aneis = Math.min(aneis * 2, ateABorda)) {
    const livre = casasEmVoltaDe(map, centro, tokenCells, aneis).find((casa) => podeFicar(casa) && serve(casa, quem))
    if (livre !== undefined) return livre
    if (podeFicar(centro)) return freeSeatNear(map, centro, quem, arrivingTokenId, podeFicar)
    if (aneis >= ateABorda) return freeSeatNear(map, centro, quem, arrivingTokenId)
  }
}

/** As casas de uma ficha de `tokenCells` a até `aneis` casas de `centro`, da mais perto à mais longe. */
function casasEmVoltaDe(map: MapData, centro: { x: number; y: number }, tokenCells: number, aneis: number): { x: number; y: number }[] {
  const casas: { x: number; y: number }[] = []
  for (let dy = -aneis; dy <= aneis; dy++) {
    for (let dx = -aneis; dx <= aneis; dx++) {
      const bruto = { x: centro.x + dx * map.grid, y: centro.y + dy * map.grid }
      const casa = snapPointForTarget('token', map.gridShape, bruto.x, bruto.y, map.grid)
      casas.push(map.gridShape === 'square' ? seatTokenCenter(bruto, casa, map.grid, tokenCells) : casa)
    }
  }
  const distancia = (p: { x: number; y: number }) => Math.hypot(p.x - centro.x, p.y - centro.y)
  return casas.sort((a, b) => distancia(a) - distancia(b))
}

/**
 * `point` quando a casa está livre; ocupada por outra ficha que os jogadores
 * veem, a casa livre mais perto dela (a procura do "Reunir o grupo aqui").
 * Sem casa livre em volta, fica em `point`: chegar empilhado é melhor que não
 * chegar. Usada pelo "Desfazer" do diário, que devolve a ficha à casa de
 * onde saiu — e alguém pode ter parado nela enquanto isso. `podeFicar`: a casa ao
 * lado também precisa passar por ela.
 */
export function freeSeatNear(map: MapData, point: LugarNoPiso, quem: QuemSenta, arrivingTokenId?: string, podeFicar?: (casa: { x: number; y: number }) => boolean): { x: number; y: number } {
  const moving = new Set(arrivingTokenId === undefined ? [] : [arrivingTokenId])
  const visible = withPlayerVisibleTokens(map)
  if (!seatIsTaken(visible, point, ladoDeQuemSenta(quem), moving)) return point
  const [free] = gatherSpots(visible, point, [quem], moving, [], podeFicar)
  return free ?? point
}

/**
 * O ponto que a câmera centraliza ao chegar por um pino: o meio do desenho, não
 * a ponta cravada. Sem haste, o desenho é só a cabeça, e o meio é o centro dela.
 */
export function pinFocusPoint(pin: Pin): { x: number; y: number } {
  if (pin.semHaste === true) return { x: pin.x, y: pin.y - PIN_HEAD_OFFSET }
  return { x: pin.x, y: pin.y - PIN_HEIGHT / 2 }
}

/** Uma cena na lista "Leva a…". */
export interface TravelSceneOption {
  id: string
  /** O nome da cena, sem o caminho. */
  name: string
  /** `false` = o arquivo da cena não abriu: aparece, desabilitada, com o motivo. */
  available: boolean
  /** As cenas de fora, da mais de fora para a mais de dentro; ausente ou vazio = primeiro nível. */
  trail?: readonly string[]
  /** A cena ainda está vindo do disco: desabilitada só por enquanto. Ausente = não está carregando. */
  loading?: boolean
  /** "Esta cena": o atalho para outro ponto do mapa aberto. Ausente nas outras cenas. */
  here?: true
}

/** O nome com o caminho, numa linha só: "Porto Cinza › Taverna". Duas Tavernas não se confundem. */
export function travelSceneLabel(scene: Pick<TravelSceneOption, 'name' | 'trail'>): string {
  return [...(scene.trail ?? []), scene.name].join(SCENE_TRAIL_SEPARATOR)
}

/** Um pino de viagem da cena escolhida, para ligar a um que já existe. */
export interface TravelPinOption {
  id: string
  label: string
  /** Por que não dá para escolher (`null` = livre): ele já é o destino atual, ou já leva a outra cena. */
  note: string | null
}

/**
 * Os pinos de viagem de `sceneId` que podem receber a ligação de `pinId`
 * (da cena `hereSceneId`). Pino já ligado a outro aparece com o motivo em vez
 * de sumir: o mestre vê que ele existe e por que não dá para escolhê-lo.
 */
export function travelPinOptions(
  sceneId: string,
  hereSceneId: string | null,
  pinId: string,
  sceneById: (sceneId: string) => TravelScene | null,
): TravelPinOption[] {
  const map = sceneById(sceneId)?.map ?? null
  if (map === null) return []
  const doMestre: PinDestination | null = hereSceneId === null ? null : { sceneId: hereSceneId, pinId }
  // Na própria cena (atalho), o pino não é par de si mesmo.
  const aqui = sceneId === hereSceneId
  return map.pins
    .filter((p) => p.kind === 'viagem')
    .map((p, index) => ({ p, index }))
    .filter(({ p }) => !(aqui && p.id === pinId))
    .map(({ p, index }) => {
      const label = p.description.trim() === '' ? `${pinSummary(p)} ${index + 1}` : pinSummary(p)
      const travel = resolvePinTravel(p, sceneId, sceneById)
      if (travel.status !== 'ligado') return { id: p.id, label, note: null }
      if (doMestre !== null && leadsTo(p, doMestre)) return { id: p.id, label, note: 'destino atual' }
      // Atalho de LÁ para lá mesmo: "desta cena" só quando lá é aqui.
      const lugar = travel.sameScene !== true ? travel.sceneName : aqui ? SAME_SCENE_PLACE : `outro ponto de ${travel.sceneName}`
      return { id: p.id, label, note: `já leva a ${lugar}` }
    })
}
