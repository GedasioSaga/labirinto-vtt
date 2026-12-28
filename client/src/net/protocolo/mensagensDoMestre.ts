/** O que o mestre manda ao jogador e os motivos de cada recusa (saíram do `protocol.ts`, Fase 3). A união `HostMessage` mora em `todasAsMensagensDoMestre.ts`. */

import type { CondicaoPropria, PinCard, RegionPoint } from '../../types/map'
import type { TokenMoveRejection } from '../../lib/moveValidation'
import type { MotivoDaCaminhada } from '../../lib/cliqueParaAndar'
import { CLUE_TEXT_MAX_LENGTH, CLUE_TITLE_MAX_LENGTH } from '../../lib/clues'
import type { LetterVia } from '../../lib/correio'
import type { ChatChannel } from '../../lib/chat'
import { APARELHO_TOKEN_PADRAO } from '../../lib/contasDosJogadores'
import type { NoiseDirection } from '../../lib/noise'
import { parsePersonalNoteList, type PersonalNote } from '../../lib/minhasNotas'
import type { AbaloSeta } from '../../lib/abalo'
import type { ColecaoProgresso } from '../../lib/colecao'
import type { TokenAction, TokenActionRejection } from '../../lib/tokenActions'
import type { FimDaEspera, MinhaEspera } from '../../lib/encontroMarcado'
import type { Espiada } from '../../lib/espiar'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, isRecord } from '../../lib/fio/validar'
import type { ImagemDoChat } from '../../regras/imagemDoChat'
import type { AjustesDaNarracao } from '../../regras/narracao'
import { type CallReason, REQ_ID_MAX_LENGTH } from './limitesDoProtocolo'

/**
 * MINHAS NOTAS: a lista INTEIRA das anotações pessoais do jogador, de todos os
 * mapas (`lib/minhasNotas.ts`). O host guarda por jogador e devolve só a ele
 * (`mynotes.book`). Lista, e não "uma a mais": a volta de uma queda nunca
 * deixa o host com metade do caderno.
 */
export interface MyNotesSetMessage {
  type: 'mynotes.set'
  notes: PersonalNote[]
}

/**
 * MINHAS NOTAS, na volta e só ao próprio jogador: `mynotes.book` é a lista
 * guardada (na entrada e na volta, só quando há nota — como `clues.book`);
 * `mynotes.rejected` diz que a lista chegou antes do intervalo mínimo e não
 * foi guardada — a tela manda de novo.
 */
export type MyNotesHostMessage = { type: 'mynotes.book'; notes: PersonalNote[] } | { type: 'mynotes.rejected'; reason: 'too_soon' }

/** Valida o que o jogador recebe de MINHAS NOTAS. Lista torta recusa a mensagem inteira. */
export function parseMyNotesHostMessage(value: unknown): MyNotesHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'mynotes.rejected') return value.reason === 'too_soon' ? { type: 'mynotes.rejected', reason: 'too_soon' } : null
  if (value.type !== 'mynotes.book') return null
  const notes = parsePersonalNoteList(value.notes)
  return notes === null ? null : { type: 'mynotes.book', notes }
}

/**
 * Por que o pedido de esconder-se não virou ficha escondida. `denied`: o
 * mestre disse "Não". Os outros são do host, antes de perguntar: `pending`
 * (já há um esperando), `too_soon` (insistiu antes do intervalo) e
 * `unavailable` — genérico de propósito, para ficha que não é dele, que não
 * existe, que já está escondida ou cena pausada: um motivo por caso ensinaria ids.
 */
export type TokenHideRejection = 'denied' | 'pending' | 'too_soon' | 'unavailable'

export const TOKEN_HIDE_REJECTIONS: readonly TokenHideRejection[] = ['denied', 'pending', 'too_soon', 'unavailable']

/**
 * Por que a alavanca não moveu nada. `unavailable` junta pino inexistente, no
 * escuro, oculto e que não é alavanca. `stuck` junta porta ligada trancada,
 * alavanca solta e porta apagada: um motivo por caso diria ao jogador o
 * estado de uma porta que ele talvez nem veja.
 */
export type PinLeverRejection = 'unavailable' | 'far' | 'stuck'

export const PIN_LEVER_REJECTIONS: readonly PinLeverRejection[] = ['unavailable', 'far', 'stuck']

/**
 * Por que o host não levou o "Pegar" ao mestre. `unavailable` junta pino
 * inexistente, no escuro, oculto e que não é item — um motivo por caso diria
 * o que existe no escuro. `pending`: um pedido de item dele já espera.
 */
export type PinTakeRejection = 'unavailable' | 'far' | 'pending'

export const PIN_TAKE_REJECTIONS: readonly PinTakeRejection[] = ['unavailable', 'far', 'pending']

/**
 * Por que o host não levou o "Quero" ao mestre. `unavailable` junta banca
 * inexistente, no escuro, oculta, em outra cena, mercadoria inventada e que
 * acabou — um motivo por caso diria o que existe no escuro. `far`: nenhuma
 * ficha dele na banca. `pending`: um pedido de compra dele já espera.
 * `too_soon`: pediu de novo antes do intervalo mínimo. `no_coins` (Fase 5):
 * a mercadoria do Acervo custa mais que a bolsa da ficha dele.
 */
export type PinBuyRejection = 'unavailable' | 'far' | 'pending' | 'too_soon' | 'no_coins'

export const PIN_BUY_REJECTIONS: readonly PinBuyRejection[] = ['unavailable', 'far', 'pending', 'too_soon', 'no_coins']

/** Por que o "Dar a…" não valeu: colega longe, ou item/ficha que não servem. */
export type ItemGiveRejection = 'unavailable' | 'far'

export const ITEM_GIVE_REJECTIONS: readonly ItemGiveRejection[] = ['unavailable', 'far']

/**
 * Jogador leu o cartão do pino `pinId` (abriu, com o texto já chegado). Só o
 * id: o host confere que o pino saiu mesmo para ele antes de contar.
 */
export interface PinReadMessage {
  type: 'pin.read'
  pinId: string
}

/**
 * Resposta do jogador ao teste secreto `id`. Só o número: o host confere que
 * o pedido foi mesmo para ele antes de contar.
 */
export interface SecretCheckAnswerMessage {
  type: 'secret.check.answer'
  id: string
  result: number
}

/**
 * Por que o host recusou o pedido de porta do jogador. `wrong_side` (porta de
 * um lado, `DoorState.opensFrom`) é aditivo: jogador antigo descarta o motivo
 * desconhecido e só não vê o aviso; a porta não abre do mesmo jeito. `blocked`:
 * fechar com uma ficha que ele VÊ no vão (nunca diz qual). Também aditivo.
 * `no_peek`: o "Espiar pela porta" numa porta que o mestre marcou sem espiar
 * (`DoorState.semEspiar`) — só "não dá para espiar aqui", nada do outro lado.
 * Aditivo como os outros. `ja_trancada`: o "Trancar deste lado" numa porta
 * que já está trancada (pelo mestre ou pelo ferrolho de um colega, a mesma
 * resposta para os dois): só "Já está trancada", sem os botões do pedido de
 * quem quer entrar. Aditivo: jogador antigo descarta e não vê aviso.
 */
export type DoorToggleRejection = 'locked' | 'far' | 'not_visible' | 'wrong_side' | 'blocked' | 'no_peek' | 'ja_trancada'

/** Os motivos que esta versão conhece: o jogador descarta o resto (`isDoorToggleRejection`). */
export const DOOR_TOGGLE_REJECTIONS: readonly DoorToggleRejection[] = ['locked', 'far', 'not_visible', 'wrong_side', 'blocked', 'no_peek', 'ja_trancada']

export function isDoorToggleRejection(value: unknown): value is DoorToggleRejection {
  return DOOR_TOGGLE_REJECTIONS.some((reason) => reason === value)
}

/**
 * Por que o "Pagar a…" não valeu: `short` = a bolsa das fichas dele encostadas
 * não tem o bastante; `far` = colega longe; `unavailable` = ficha que não é de
 * colega, que ele não vê ou a própria — o mesmo motivo para os três.
 */
export type CoinsGiveRejection = 'unavailable' | 'far' | 'short'

export const COINS_GIVE_REJECTIONS: readonly CoinsGiveRejection[] = ['unavailable', 'far', 'short']

/**
 * Como a troca acabou, para quem a recebeu: `done` (itens e moedas já
 * trocaram de lado), `refused` (ele recusou, ou o mestre recusou a
 * contraproposta), `cancelled` (o mestre desistiu) e `unavailable` (ele não
 * tem mais o que pagar, ou a ficha mudou).
 */
export type TradeClosedResult = 'done' | 'refused' | 'cancelled' | 'unavailable'

export const TRADE_CLOSED_RESULTS: readonly TradeClosedResult[] = ['done', 'refused', 'cancelled', 'unavailable']

/**
 * Por que o host não levou o pedido da porta trancada ao mestre. `pending`: um
 * pedido de porta dele já espera; `not_locked`: a porta abre com o toque.
 * Porta inexistente ou no escuro respondem o mesmo `not_visible` do toque.
 */
export type DoorRequestRejection = 'pending' | 'far' | 'not_visible' | 'not_locked'

export const DOOR_REQUEST_REJECTIONS: readonly DoorRequestRejection[] = ['pending', 'far', 'not_visible', 'not_locked']

/** A resposta do mestre ao pedido da porta. Sem id de porta nem de cena: quem pediu já sabe qual foi. */
export type DoorRequestAnswer = 'opened' | 'denied'

/**
 * Por que o host recusou o pedido de passagem SEM levar ao mestre. Genérico de
 * propósito: pino inexistente, no escuro, sem destino ou cena sem token do
 * jogador respondem todos `unavailable` — um motivo por caso diria ao jogador
 * o que existe do outro lado. `pending`: ele já tem um pedido esperando;
 * `too_soon`: pediu de novo pelo mesmo pino antes do intervalo mínimo.
 * `far`: o pino está no recorte dele, mas nenhuma ficha dele encosta no pino
 * (`regras/alcance.ts`, `alcancaPino`). Só sai para pino que ele já vê, e
 * antes de olhar o outro lado: não diz se o pino leva a algum lugar.
 * `congelado`: CONGELAR FICHA — só fichas DELE congeladas encostam no pino, ou
 * ele escolheu uma, ou uma congelada iria presa a quem passa (a bordo,
 * levada). Sai no lugar do `far` (mesma altura, antes do outro lado) ou no fim,
 * com a viagem já válida; também no "Deixar ir" de pedido feito antes de congelar.
 * `a_bordo`: VEÍCULO — a ficha dele que passaria vai a bordo sem dirigir (só
 * a motorista leva o veículo pelo pino); também no "Deixar ir" de pedido feito
 * antes de subir. Aditivo: jogador antigo ignora o motivo que não conhece.
 * `cheio` e `sem_saida`: VEÍCULO COM MAPA DE DENTRO — não há lugar para quem
 * entra, ou em volta dele só há água, abismo ou parede para quem sai. Sem
 * lotação, sem nome e sem dizer onde ele está.
 */
export type PinTravelRejection = 'unavailable' | 'pending' | 'too_soon' | 'far' | 'congelado' | 'a_bordo' | 'cheio' | 'sem_saida'

/**
 * Por que o pedido de passagem saiu da espera sem resposta do mestre:
 * `player` = o jogador desistiu; `far` = a ficha dele se afastou do pino.
 * Só o motivo: nem o pino nem o destino voltam ao jogador.
 */
export type PinTravelCancelReason = 'player' | 'far'

/**
 * A resposta do host à tentativa na fechadura: `ok` abriu. Recusa sem motivo é
 * "não abre" — a mesma para combinação errada, pino que não existe, no escuro
 * ou já aberto, para não dizer ao jogador o que existe. `too_soon`: tentou de
 * novo antes do intervalo mínimo, e a tentativa nem foi conferida.
 */
export interface PinAnswerResultMessage {
  type: 'pin.answer.result'
  pinId: string
  ok: boolean
  reason?: 'too_soon'
}

/**
 * Por que a marca não ficou. Genérico de propósito: longe da ficha, fora do
 * mapa, num ponto que o jogador não conhece ou numa zona oculta respondem
 * todos `unavailable` — um motivo por caso diria o que existe ali. `full`: ele
 * já deixou o teto de marcas nesta cena; `too_soon`: deixou outra há pouco.
 */
export type MarkPlaceRefusal = 'unavailable' | 'full' | 'too_soon'

/** A resposta do host a `mark.place`: ficou (`ok`) ou não, com o motivo. */
export type MarkPlaceResultMessage = { type: 'mark.place.result'; ok: true } | { type: 'mark.place.result'; ok: false; reason: MarkPlaceRefusal }

/**
 * Por que o host não deixou espiar. Genérico pelo mesmo motivo da passagem:
 * pino sem vista, longe, no escuro ou sem par respondem todos `unavailable`.
 * `too_soon`: espiou há pouco.
 */
export type PinPeekRejection = 'unavailable' | 'too_soon'

/** ESPIAR, na volta e só a quem pediu: o recorte do outro lado, ou a recusa. */
export type PeekHostMessage =
  | { type: 'pin.peek.view'; pinId: string; durationMs: number; view: Espiada }
  | { type: 'pin.peek.rejected'; pinId: string; reason: PinPeekRejection }

// Mestre -> jogador
/** Laser do mestre: lote de pontos (px de mundo) desde o último envio, ou `off` ao soltar. */
export type LaserMessage = { type: 'laser'; points: RegionPoint[] } | { type: 'laser'; off: true }

/**
 * Laser de um JOGADOR repassado pelo host a quem está na mesma cena. Como o
 * sinal, a mesa lê a FICHA, nunca a jogadora (o nome de entrada e a cor fixa
 * dela denunciavam o disfarce): `from` é o nome da ficha como os outros a veem
 * ('' = ficha sem nome para eles) e `color` a cor dela (sem cor, o cinza
 * neutro). `key` separa um rastro do outro: opaca, nova a cada gesto, nem nome
 * nem id de jogador — duas fichas de mesmo nome não se misturam. Sem `key`
 * (host antigo), o rastro se separa por `from`, que aí não pode vir vazio.
 */
export type RelayedLaserMessage = LaserMessage & { from: string; color: string; key?: string }

/** Recado do mestre a quem está numa cena. `id` novo = recado novo (substitui o que estiver aberto). */
export interface SceneNoteMessage {
  type: 'scene.note'
  id: string
  text: string
  /** Hora em que o mestre mandou (ms desde 1970, relógio do mestre). Ausente em mestre antigo. */
  at?: number
  /** Recado só para este jogador (ninguém mais na sala recebeu). Ausente = recado da cena. */
  onlyYou?: true
  /** CORREIO: bilhete de um colega (nome na sala). Vem sempre junto de `via`; os dois ausentes = recado do mestre. */
  from?: string
  via?: LetterVia
}

/**
 * O MUNDO QUE MUDA (volta 2): o mestre desfez a mudança e os recados dela (`scene.note` com estes ids) saem da tela e
 * do caderno da jogadora. Id que ela não tem não faz nada.
 */
export interface NotesRecolherMessage {
  type: 'notes.recolher'
  ids: string[]
}

/**
 * ABALO: o texto da faixa DESTE jogador. `forte` = ele está na cena da origem
 * (vibra); `seta` só vem junto de `forte`, e só quando o mestre marcou um ponto
 * e a ficha dele está no mapa. Entra no caderno como um recado.
 */
export interface AbaloMessage {
  type: 'abalo'
  id: string
  text: string
  at: number
  forte: boolean
  seta?: AbaloSeta
}

/** "Mostrar agora a…": o cartão de um ponto de interesse, aberto sozinho na tela de quem recebe. */
export interface PinShowMessage {
  type: 'pin.show'
  pin: PinCard
}

/** Um recado guardado no caderno do jogador. Nada da cena: só o que ele leu e quando. */
export interface NoteEntry {
  id: string
  text: string
  at: number
  /** CORREIO: quem escreveu o bilhete e por onde veio. Ausentes = recado do mestre. */
  from?: string
  via?: LetterVia
}

/** O caderno inteiro do jogador, do mais antigo ao mais novo, mandado quando ele entra ou volta. */
export interface NotebookMessage {
  type: 'notes.book'
  notes: NoteEntry[]
  /**
   * CORREIO: ids (entre os de `notes`) do que chegou sem o jogador ver —
   * bilhete entregue com ele fora do ar ou aguardando sem ficha. O cliente
   * acende o não lido deles. Ausente = o caderno é só história.
   */
  unread?: string[]
}

/** Recados que chegaram à cena do jogador enquanto ele estava fora do ar, do mais antigo ao mais novo. */
export interface NotesAwayMessage {
  type: 'notes.away'
  notes: NoteEntry[]
}

/** Texto da Sala na primeira entrada: `id` é o da `Region` (já vai no snapshot), `title` o nome que o jogador pode ver. */
export interface RoomTextMessage {
  type: 'room.text'
  id: string
  title: string
  text: string
}

/**
 * Uma pista no caderno do jogador. `id` é do HOST (não é o do pino nem o da
 * Sala). `from`: o colega que mostrou; ausente = o próprio jogador leu.
 */
export interface ClueEntry {
  id: string
  title: string
  /** Pode vir vazio: cartão só com foto. */
  text: string
  /** Só `data:image/...`; `null` = sem foto. */
  image: string | null
  at: number
  from?: string
  /**
   * LUGARES: o lugar (o `snapshot.place` DESTE jogador) onde a pista entrou
   * no caderno — é por ele que a aba Lugares agrupa as pistas por mapa. Nunca
   * o id nem o nome da cena. Ausente = mestre antigo, ou lugar desconhecido.
   */
  place?: string
  /**
   * "!" CENÁRIO (P4): a pista é o texto de um lugar lido ("Ler de novo" abre
   * a revelação outra vez). "?" FALAS (P5): `fala` = uma entrada que o mestre
   * disse ou que o jogador leu livre, com o texto COMO FOI DITO (mudar depois
   * no Prelúdio não reescreve o caderno). Ausente = a pista de sempre.
   */
  tipo?: 'cenario' | 'fala'
  /** Só na `fala`: quem disse ("Bento"). */
  quem?: string
}

/**
 * "LER AGORA" (P4): o mestre lê o cenário do pino `pinId` para este jogador.
 * A tela dele abre a revelação datilografada com o nome e o texto, já tirados
 * do recorte (`pinCardForPlayer`). Nada da cena além disso.
 */
export interface CenarioLerMessage {
  type: 'cenario.ler'
  pinId: string
  nome: string
  texto: string
}

/** O jogador fechou a revelação do cenário `pinId` (leu ou pulou até o fim). Só o id: o host confere. */
export interface CenarioLidoMessage {
  type: 'cenario.lido'
  pinId: string
}

/** Valida o `cenario.ler` que o jogador recebe: forma errada recusa a mensagem inteira. */
export function parseCenarioLer(value: unknown): CenarioLerMessage | null {
  if (!isRecord(value) || value.type !== 'cenario.ler') return null
  const { pinId, nome, texto } = value
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH) || !isBoundedString(nome, 0, CLUE_TITLE_MAX_LENGTH) || !isBoundedString(texto, 0, CLUE_TEXT_MAX_LENGTH)) return null
  return { type: 'cenario.ler', pinId, nome, texto }
}

/** A pista que o host acabou de guardar para este jogador (nova, ou lida de novo). */
export interface ClueAddedMessage {
  type: 'clue.added'
  clue: ClueEntry
}

/** O caderno de pistas inteiro, da mais antiga à mais nova, mandado quando o jogador entra ou volta. */
export interface CluebookMessage {
  type: 'clues.book'
  clues: ClueEntry[]
}

/** Um colega da mesma cena mostrou uma pista. Ela já está no caderno de quem recebe. */
export interface ClueShownMessage {
  type: 'clue.shown'
  from: string
  clue: ClueEntry
}

/**
 * Por que o host recusou o movimento: as recusas da validação do mapa, mais
 * `paused` — a cena do jogador está pausada (o mestre está com outro grupo) —
 * e as do trecho de caminhada (`MotivoDaCaminhada`: chave da cena desligada,
 * trecho fora do que ele conhece). `no_trem`: ela vai num trem que anda, ou parado no túnel. `trem_portas`: há uma porta de metrô
 * fechada no caminho. Jogador antigo desfaz sem frase.
 */
export type TokenMoveRejectionReason = TokenMoveRejection | 'paused' | 'no_trem' | 'trem_portas' | MotivoDaCaminhada

/** A cena do jogador está (ou deixou de estar) pausada pelo mestre. */
export interface ScenePausedMessage {
  type: 'scene.paused'
  paused: boolean
}

/** Onde um companheiro está, visto por quem recebe: mesma cena, outra cena, ou desconectado. */
export type PartyWhere = 'aqui' | 'longe' | 'fora'

export interface PartyMember {
  playerId: string
  name: string
  where: PartyWhere
  /**
   * As fichas DESTE colega que quem recebe já vê no recorte dele agora (as
   * mesmas do `partyTokens` do snapshot). É por elas que o chat mostra a foto
   * de quem falou sem levar imagem na mensagem. Ausente = nenhuma à vista.
   * Nunca leva ficha que ele não vê: a lista não conta quem está no escuro.
   */
  tokenIds?: string[]
}

/** Teto de fichas de um colega na lista: acima disto é lixo, não mesa. */
export const PARTY_TOKEN_IDS_MAX = 16

/** Os OUTROS jogadores da mesa, na ordem de chegada. Quem recebe nunca está na lista. */
export interface PartyUpdateMessage {
  type: 'party.update'
  members: PartyMember[]
}

/** Teto da lista: a mesa tem de 4 a 7 jogadores; acima disto a mensagem é lixo, não mesa. */
export const PARTY_MAX_MEMBERS = 32
/** Folga para o " (n)" que o `uniqueName` do host soma a nome repetido. */
export const PARTY_NAME_SUFFIX_MAX = 8

/**
 * Onde está a mão do jogador, do lado do mestre: `waiting` (na fila, com o
 * motivo que vale), `seen` (o mestre marcou Visto) ou `too_soon` (baixou e
 * levantou antes do intervalo: nada entrou na fila).
 */
export type CallStateMessage = { type: 'call.state'; state: 'waiting'; reason: CallReason } | { type: 'call.state'; state: 'seen' } | { type: 'call.state'; state: 'too_soon' }

/** Resposta do mestre ao chamado: um recado SÓ para quem chamou. */
export interface CallReplyMessage {
  type: 'call.reply'
  id: string
  text: string
}

/** Os colegas que jogam na mesma cena agora, pelo nome na sala. */
export interface CluePeersMessage {
  type: 'clue.peers'
  names: string[]
}

/**
 * Por que a pista não saiu, quando o motivo não conta nada sobre onde o colega
 * está: `too_soon` = outra pista saiu há menos de 1 s (o colega está na cena;
 * é só tocar de novo). Ausente = "não chegou", sem dizer por quê.
 */
export type ClueShowRefusal = 'too_soon'

/** A pista chegou (`ok`) ou não ao colega `to` — ele saiu da cena, da sala, ou a pista não era de quem pediu. */
export interface ClueShowResultMessage {
  type: 'clue.show.result'
  to: string
  ok: boolean
  /** Só em `ok: false`, e só com motivo que não revela a cena. Mestre antigo não manda. */
  reason?: ClueShowRefusal
}

export type ClueHostMessage = ClueAddedMessage | CluebookMessage | ClueShownMessage | CluePeersMessage | ClueShowResultMessage

/**
 * ALARME PARA VÁRIAS CENAS: aviso urgente que fica na tela até o mestre
 * encerrar. `id` novo = alarme novo (substitui o aberto). Nunca leva as cenas
 * escolhidas: quem recebe já está numa delas, e a lista diria que as outras existem.
 */
export interface SceneAlarmMessage {
  type: 'scene.alarm'
  id: string
  text: string
}

/**
 * Um colega da mesma cena mostrou um caminho: pode passar pelo que quem recebe
 * ainda não viu (a névoa dele cobre a planta), mas nunca por zona oculta ativa
 * nem sala secreta. `from`/`color` como no laser.
 */
export interface RouteShownMessage {
  type: 'route.shown'
  from: string
  color: string
  points: RegionPoint[]
}

/** O caminho chegou (`ok`) ou não ao colega `to`. Mesma regra de `clue.show.result`: motivo só quando não revela a cena. */
export interface RouteShowResultMessage {
  type: 'route.show.result'
  to: string
  ok: boolean
  reason?: ClueShowRefusal
}

export type RouteHostMessage = RouteShownMessage | RouteShowResultMessage

/** Fim do alarme `id`: o jogador tira o aviso SÓ se ainda for este (um fim atrasado não apaga o novo). */
export interface SceneAlarmEndMessage {
  type: 'scene.alarm.end'
  id: string
}

/** Uma ficha que quem está sem personagem pode pedir: só o id e o nome — nem cena, nem posição. */
export interface SeatOption {
  tokenId: string
  name: string
}

/** As fichas livres, para quem está sem personagem. Lista vazia = nenhuma a escolher. */
export interface SeatOptionsMessage {
  type: 'seat.options'
  tokens: SeatOption[]
}

/** Teto da lista de fichas livres: acima disto a mensagem é lixo, não mesa. */
export const SEAT_OPTIONS_MAX = 64
/** Teto do nome de ficha na lista, em unidades UTF-16 (o host corta antes de mandar). */
export const SEAT_OPTION_NAME_MAX_LENGTH = 64

/**
 * Onde está o pedido de ficha: `pending` (o mestre vai responder), `denied`
 * (o mestre disse não), `unavailable` (a ficha já não está livre, ou quem
 * pediu já joga) e `too_soon` (pediu de novo logo depois de um não).
 */
export type SeatClaimState = 'pending' | 'denied' | 'unavailable' | 'too_soon'

const SEAT_CLAIM_STATES: readonly SeatClaimState[] = ['pending', 'denied', 'unavailable', 'too_soon']

export function isSeatClaimState(value: unknown): value is SeatClaimState {
  return SEAT_CLAIM_STATES.some((state) => state === value)
}

/**
 * Ruído que o jogador ouviu: de que lado veio, visto da ficha dele. Sem
 * posição, distância nem fonte — o host já decidiu tudo isso (`fogFilter.ts`).
 */
export interface NoiseMessage {
  type: 'noise'
  id: string
  dir: NoiseDirection
  /** O ECO DO MECANISMO (27/12/2026): a frase do mestre no lugar de "Um ruído", até `O_QUE_MAX`; com ela, o aviso tem som. */
  oQue?: string
  /** O volume do som do eco, de 0 a 1; ausente = 1. */
  som?: number
}

/** Pedido de teste secreto a este jogador. `label` é o nome que o mestre deu ("Percepção"). */
export interface SecretCheckMessage {
  type: 'secret.check'
  id: string
  label: string
}

/** O mestre encerrou o teste `id`: o cartão de quem não respondeu fecha. */
export interface SecretCheckClosedMessage {
  type: 'secret.check.closed'
  id: string
}

/**
 * `table_full`: já há `MAX_TABLE_SCREENS` telas da mesa na sala (`hostSession.ts`).
 * `bad_table_key`: tela da mesa sem a chave do link da TV, ou com outra.
 */
/** CORREIO: os colegas da sala, pelo nome. Nada de cena nem de status: só o nome. */
export interface LetterPeersMessage {
  type: 'letter.peers'
  names: string[]
}

/**
 * Por que o bilhete não saiu, quando o motivo não conta nada de ninguém:
 * `too_soon` = outro bilhete saiu há pouco; `full` = o mestre ainda não
 * respondeu aos bilhetes que esperam. Ausente = "não saiu", sem dizer por quê.
 */
export type LetterSendRefusal = 'too_soon' | 'full'

/** O bilhete chegou ao MESTRE (`ok`) ou não. Se ele entrega ou intercepta, o remetente não fica sabendo. */
export interface LetterSendResultMessage {
  type: 'letter.send.result'
  to: string
  ok: boolean
  reason?: LetterSendRefusal
}

export type LetterHostMessage = LetterPeersMessage | LetterSendResultMessage

/**
 * CHAT: uma mensagem como todos a leem. `from` é o nome do jogador na sala;
 * `mentions` são os nomes (ou `mestre`) que o host confirmou, e a cópia que
 * vai a cada jogador leva só o nome dele, se foi marcado. Nunca leva a cena
 * nem o id de quem falou. `fromMaster` = quem falou foi o mestre (só no
 * Global): a marca vem do host, nunca do nome, para um jogador chamado
 * "Mestre" não se passar por ele.
 */
export interface ChatEntry {
  id: string
  at: number
  from: string
  text: string
  mentions: string[]
  fromMaster?: true
  /** FALA DE NPC (22/12/2026, item 41): o mestre fala como este nome. Só vale com `fromMaster`: a marca vem do host, nunca do nome. */
  npc?: string
  /** A FALA DO NARRADOR (26/12/2026). Só vale com `fromMaster` e sem `npc`; a página antiga a mostra como do Mestre. */
  narrador?: true
  /** IMAGEM (23/12/2026): a miniatura e a grande, por referência da mídia. O `text` nunca vem vazio: a página antiga mostra ele. */
  imagem?: ImagemDoChat
}

/** CHAT: as últimas mensagens do canal, a quem entra na sala ou troca de cena. Troca a lista inteira. */
export interface ChatHistoryMessage {
  type: 'chat.history'
  channel: ChatChannel
  messages: ChatEntry[]
}

/** CHAT: uma mensagem nova no canal, para todos que o ouvem (quem falou inclusive). */
export interface ChatMsgMessage {
  type: 'chat.msg'
  channel: ChatChannel
  msg: ChatEntry
  /** A NARRAÇÃO NA TELA (`protocoloDaNarracao.ts`): esta frase sobe agora. Nunca vai na história nem na linha guardada. */
  tela?: AjustesDaNarracao
  /** "Mostrar esta imagem" (`lerAbrir`): a imagem desta linha sobe grande agora. Como o `tela`, só ao vivo. */
  abrir?: true
}

/**
 * Por que a mensagem não saiu: `too_soon` = rápido demais; `no_scene` = a
 * ficha não está em cena nenhuma (só o Global vale); `not_seated` = sem
 * ficha: quem aguarda o mestre não tem chat. Ausente = "não saiu" (é o que
 * volta ao `chat.send` torto de quem entrou, se o `reqId` dá para ler).
 */
export type ChatSendRefusal = 'too_soon' | 'no_scene' | 'not_seated'

/** A mensagem de `reqId` saiu (`ok`) ou não. */
export interface ChatSendResultMessage {
  type: 'chat.send.result'
  reqId: string
  ok: boolean
  reason?: ChatSendRefusal
}

/** CHAT: o mestre apagou a linha `id` do canal: ela some da tela. */
export interface ChatDeleteMessage {
  type: 'chat.delete'
  channel: ChatChannel
  id: string
}

export type ChatHostMessage = ChatHistoryMessage | ChatMsgMessage | ChatSendResultMessage | ChatDeleteMessage

/**
 * `table_full`: já há `MAX_TABLE_SCREENS` telas da mesa na sala (`hostSession.ts`).
 * `bad_table_key`: tela da mesa sem a chave do link da TV, ou com outra.
 */
export type HostErrorReason = 'bad_code' | 'invalid_message' | 'not_joined' | 'already_joined' | 'table_full' | 'bad_table_key' | 'account_required'

/**
 * CONTAS DOS JOGADORES: por que a entrada com conta foi recusada. Nome que não
 * tem conta e PIN errado são o MESMO `invalid` — um motivo por caso ensinaria
 * quais nomes têm conta. `locked`: tentativas demais (`retryInS` diz quanto
 * esperar). `device`: o aparelho não está mais lembrado (o mestre o esqueceu).
 * `unavailable`: esta sala não confere conta (a Visão de jogador do mestre).
 */
export type AccountRefusedReason = 'invalid' | 'locked' | 'device' | 'unavailable'

export type AccountHostMessage =
  // Vai UMA vez, logo depois do `welcome` da entrada com PIN: o mestre só guarda o hash.
  | { type: 'account.device'; token: string }
  | { type: 'account.refused'; reason: AccountRefusedReason; retryInS?: number }

const ACCOUNT_REFUSED_REASONS: readonly AccountRefusedReason[] = ['invalid', 'locked', 'device', 'unavailable']
/** Teto do `retryInS`: o bloqueio mais longo é de minutos (`net/entradaComConta.ts`). */
const ACCOUNT_RETRY_MAX_S = 24 * 60 * 60

/** O lado do jogador: `account.device` e `account.refused`, ou `null` se torto. */
export function parseAccountHostMessage(value: unknown): AccountHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'account.device') {
    return typeof value.token === 'string' && APARELHO_TOKEN_PADRAO.test(value.token) ? { type: 'account.device', token: value.token } : null
  }
  if (value.type !== 'account.refused') return null
  const reason = ACCOUNT_REFUSED_REASONS.find((known) => known === value.reason)
  if (reason === undefined) return null
  const { retryInS } = value
  const retry = typeof retryInS === 'number' && Number.isInteger(retryInS) && retryInS > 0 && retryInS <= ACCOUNT_RETRY_MAX_S ? { retryInS } : {}
  return { type: 'account.refused', reason, ...retry }
}

/**
 * COLEÇÃO DE PISTAS: todas as coleções deste jogador, mandadas na entrada e a
 * cada peça nova. Substitui a lista inteira (é pequena e idempotente).
 */
export interface ColecoesMessage {
  type: 'colecoes'
  colecoes: ColecaoProgresso[]
}

/**
 * LINHA 6 DA FILA DO LABORATÓRIO (a (g) da LC-3c fora da batalha, bloco 19):
 * as condições criadas pelo mestre que as fichas DELE nomeiam (o pente, a
 * mochila, os cartões; `lib/condicoes/criadasNasFichas.ts`), no recorte do
 * jogador: sem o "Confira" e sem a origem. A da ficha de outro jogador e a do
 * NPC não vão. Mandada na entrada (se houver), quando a lista do mestre muda e
 * quando a ficha dele muda; substitui a lista inteira. A mochila lê daqui o que
 * a criada faz ("perde 7 de vida"), não "o mestre narra".
 */
export interface CondicoesCriadasMessage {
  type: 'condicoes.criadas'
  condicoes: CondicaoPropria[]
}

/**
 * Um colega (ou o mestre por ele) passou o mapa: o trecho que `from` explorou
 * já está na memória de quem recebe e vem no snapshot seguinte. Só o nome de
 * quem passou — nem cena, nem posição.
 */
export interface MapSharedMessage {
  type: 'map.shared'
  from: string
}

/** O mapa chegou (`ok`) ou não ao colega `to`. `too_soon`: outro mapa saiu há pouco; o colega segue na cena. */
export interface MapShareResultMessage {
  type: 'map.share.result'
  to: string
  ok: boolean
  reason?: 'too_soon'
}

/**
 * MAPA DE PAPEL: o mestre gravou Salas na memória deste jogador. Só o tipo —
 * nem cena, nem Sala, nem título: as Salas chegam no `explored` do snapshot
 * quando ele estiver na cena delas.
 */
export interface MapGivenMessage {
  type: 'map.given'
}

export type MapShareHostMessage = MapSharedMessage | MapShareResultMessage | MapGivenMessage

/**
 * AGIR SOBRE UMA FICHA, na volta. Só `reqId`, o veredito e, no `answer`, o
 * texto que o mestre escreveu para ESTE jogador (`reply`, até
 * `TOKEN_ACTION_REPLY_MAX_LENGTH`; ausente = sem texto): nem o nome da ficha
 * (o jogador já sabe qual tocou, pelo nome que ELE vê), nem a cena, nem o que o
 * mestre chama aquela ficha. Vai só a quem pediu.
 */
export type TokenActionHostMessage =
  | { type: 'token.action.rejected'; reqId: string; reason: TokenActionRejection }
  | { type: 'token.action.answer'; reqId: string; accepted: boolean; reply?: string }
  | TokenActionNoticeMessage

/**
 * AGIR SOBRE UMA FICHA, do outro lado: o mestre deixou ("Deixar") o pedido de
 * um colega sobre a ficha DESTE jogador. Vai só ao dono da ficha-alvo, e só
 * depois do "Deixar" — pedido recusado não aconteceu. `from` é o nome do
 * colega na sala (o mesmo do chat); `tokenId` é a ficha DELE que foi o alvo;
 * `text` é o que o colega escreveu. Nunca a resposta do mestre, a cena ou a
 * distância.
 */
export interface TokenActionNoticeMessage {
  type: 'token.action.notice'
  from: string
  action: TokenAction
  tokenId: string
  text: string
}

/** ENCONTRO MARCADO: a espera de quem recebe (`null` = não espera). Só vai ao próprio jogador. */
export interface WaitStateMessage {
  type: 'wait.state'
  wait: MinhaEspera | null
}

/** ENCONTRO MARCADO: a espera acabou, e por quê. Só vai a quem esperava. */
export type WaitEndedMessage = { type: 'wait.ended' } & FimDaEspera

export type WaitHostMessage = WaitStateMessage | WaitEndedMessage
