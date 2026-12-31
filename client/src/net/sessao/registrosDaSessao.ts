import type { Pin, Token } from '../../types/map'
import { type MovimentoDeCabine } from '../../lib/cabine'
import { type LadoDaPorta } from '../../lib/ferrolho'
import { type CallReason } from '../protocol'
import { type TradeAsk, type TradeProposal } from '../../lib/troca'
import { type TokenAction } from '../../lib/tokenActions'
import { type HostScene } from './mundoDaSessao'
import { type TravelRequest, type LetterRequest } from './tiposDosPedidos'
import type { ContaNaSala } from '../../lib/contasDosJogadores'

// OS REGISTROS DA SESSÃO: o que o host guarda de cada pedido em aberto e de cada
// jogador. Só o host lê; saíram de hostSession.ts (Fase 3).

/** Chamado aberto. Um por jogador. */
export interface OpenCall {
  callId: string
  playerId: string
  reason: CallReason
  text?: string
  /** Ordem de chegada: um contador, não o relógio (dois no mesmo milissegundo ficam na ordem certa). */
  seq: number
}

/** Um teste secreto no host: quem foi pedido, o que cada um respondeu e se ainda aceita resposta. */
export interface SecretCheckRecord {
  label: string
  asked: Set<string>
  answers: Map<string, number>
  open: boolean
}

/** Não espera mais ninguém: encerrado, ou todo pedido já respondeu. Apagar não deixa cartão órfão. */
export function isSecretCheckSettled(check: SecretCheckRecord): boolean {
  return !check.open || [...check.asked].every((playerId) => check.answers.has(playerId))
}

/**
 * ENCONTRO MARCADO: a espera de um jogador. `mapId` é a cena onde ele combinou
 * (saiu dela, a espera acaba). `present`: os colegas que o recorte dele
 * mostrava no último snapshot — só conta como CHEGADA quem não estava lá
 * antes; `null` = ainda não houve snapshot desde que ele começou a esperar.
 */
export interface PlayerWait {
  who?: string
  where?: string
  until: number
  mapId: string
  present: Set<string> | null
}

/** CORREIO: bilhete à espera do mestre, com os ids dos dois jogadores (o nome pode repetir depois de sair). */
export interface PendingLetter extends LetterRequest {
  fromPlayerId: string
  toPlayerId: string
}

/** Pedido de passagem à espera do mestre. Um por jogador. */
export interface PendingTravel {
  requestId: string
  playerId: string
  pinId: string
  /** A saída que o jogador escolheu (a principal quando o pedido não disse). */
  exitId: string
  /** O destino do aviso que o mestre leu. Religou a saída depois? A aprovação não vale. */
  toSceneId: string
  partnerId: string
  /**
   * CABINE DE TRANSPORTE: o pedido saiu de uma parada com a cabine ali — a
   * cabine e a parada onde ele embarcou. Enquanto a cabine continuar nessa
   * parada, ele é o OCUPANTE e ninguém mais passa por ela.
   */
  embarque?: MovimentoDeCabine
  /** Veio de um pino trancado que aceita tentativas: a aprovação do mestre passa pelo cadeado. */
  trancada?: true
  /** A cena onde o jogador pediu: é o pino DELA que a Caixa de Pedidos e o "desistir" medem. */
  fromSceneId: string
  /** Quando o pedido chegou (`now`), para a idade na Caixa de Pedidos. */
  requestedAt: number
  /** O aviso que o mestre leu: é ele que volta à tela do mestre quando o "Deixar ir" esperou o Volto já. */
  request: TravelRequest
  /** VOLTO JÁ: o mestre disse "Deixar ir" com o jogador fora. A pergunta volta a ele na volta. */
  heldApproval?: true
  /** ESCOLHER FICHAS NO PINO: as fichas que o jogador escolheu. O "Deixar ir" confere todas de novo. */
  tokenIds?: string[]
  /**
   * Com `tokenIds`: até quantos px do pino as escolhidas valem no "Deixar ir"
   * (`pinTravelChosenReach`, medido no pedido). É por ela, e não pelo grupo
   * de agora, que o "Deixar ir" confere as escolhidas.
   */
  chosenReach?: number
  /**
   * Quem barrava o par do outro lado no aviso que o mestre LEU (ausente = o
   * aviso não falava de barra). Barra de outra pessoa na hora do "Deixar ir"
   * é disputa que o mestre não viu: o consentimento não cobre quebrá-la.
   */
  barradaPorId?: string
}

/** Pedido da porta trancada à espera do mestre. Um por jogador. `mapId`: a `sceneKey` da cena da porta. */
export interface PendingDoor {
  requestId: string
  playerId: string
  wallId: string
  mapId: string
}

/** Pedido de esconder-se à espera do mestre. Um por jogador. */
export interface PendingHide {
  requestId: string
  playerId: string
  tokenId: string
}

/** Pedido de item à espera do mestre. Um por jogador. `tokenId`: a ficha que pega; `mapId`: a `sceneKey` da cena. */
export interface PendingItem {
  requestId: string
  playerId: string
  pinId: string
  tokenId: string
  mapId: string
}

/** Pedido de ação sobre ficha à espera do mestre. Um por jogador; `reqId` é o do jogador. */
export interface PendingTokenAction {
  requestId: string
  playerId: string
  reqId: string
  /** A ficha-alvo, a ação e o texto: no "Deixar", o dono da ficha-alvo (se for jogador) recebe o aviso. */
  tokenId: string
  action: TokenAction
  text: string
}

/** LOJA: o "Quero" que espera o mestre — a banca, a mercadoria, a ficha que estava nela e a cena. */
export interface PendingPurchase {
  requestId: string
  playerId: string
  pinId: string
  itemId: string
  tokenId: string
  mapId: string
}

/** Ferrolho corrido por um jogador: de que lado da porta, e quem (o nome que o mestre lê na disputa). */
export interface Ferrolho {
  playerId: string
  playerName: string
  lado: LadoDaPorta
}

/** Barra de um jogador num pino de viagem da cena dele. */
export interface Barra {
  playerId: string
  playerName: string
}

/** Disputa na porta à espera do mestre. Uma por jogador que tentou. */
export interface PendingBarDispute {
  requestId: string
  playerId: string
  /** `MapData.id` da cena da porta: a chave das trancas, como a da memória. */
  mapId: string
  wallId: string
  /**
   * Ele PEDIU ("Pedir ao mestre"), não só tocou. Na porta do mestre o
   * toque nunca vira pedido: só quem pediu lê "Pedido enviado", "ainda espera
   * o mestre" e a resposta — senão o texto contaria que não foi o mestre.
   */
  pedido: boolean
}

/**
 * MOEDAS E TROCA: a oferta do mestre que espera o jogador — a ficha e a cena
 * dela, os termos já limpos e, depois da contraproposta, o que ele ofereceu
 * no lugar do pedido (aí espera o mestre).
 */
export interface PendingTrade {
  offerId: string
  playerId: string
  tokenId: string
  mapId: string
  terms: TradeProposal
  counter?: TradeAsk
}

/** Pedido que passou em tudo: de onde, para onde, por qual pino e com qual token. */
export interface ValidTravel {
  from: HostScene & { sceneId: string }
  to: HostScene & { sceneId: string }
  pin: Pin
  partner: Pin
  token: Token
  /** CABINE DE TRANSPORTE: para onde a cabine vai com esta viagem; `null` = nenhuma anda. */
  cabine: MovimentoDeCabine | null
  /** CHAVE ABRE PORTA: o pino é trancado e `token` passa com este item da mochila. */
  key?: string
  /**
   * ESCOLHER FICHAS NO PINO: as fichas escolhidas no pedido, na ordem do grupo
   * do pino (`token` é a primeira). Ausente = pedido sem escolha: vai o séquito
   * de sempre.
   */
  chosen?: readonly Token[]
  /** METRÔ (28/12/2026): só nestas casas ela, e quem vem com ela, pode chegar: dentro dos vagões, ou fora do trem. Ausente = em qualquer uma. */
  serve?: (casa: { x: number; y: number }) => boolean
}

/**
 * Resposta de `validTravel`. `far`: o pino está no recorte do jogador, mas
 * nenhuma ficha dele encosta; `unavailable`: qualquer outra falha, com o
 * mesmo motivo genérico de sempre. `a_bordo` (VEÍCULO): a ficha que passaria
 * vai a bordo sem dirigir — desce primeiro.
 */
export type TravelCheck = { ok: true; travel: ValidTravel } | { ok: false; reason: 'far' | 'unavailable' | 'congelado' | 'a_bordo' }

/** Os pinos do último recorte dela, e o que só a sessão usa: quais estão à vista agora e os escondidos que só faltam ela achar. */
export interface PinosQueElaTem {
  mapId: string
  pins: Pin[]
  caladas: ReadonlySet<string>
  aVista: ReadonlySet<string>
  porAchar: ReadonlyMap<string, boolean>
}

export interface PlayerRecord {
  playerId: string
  name: string
  resumeToken: string
  clientId: string | null
  joinedAt: number
  /** Quando caiu; `null` enquanto conectado. */
  disconnectedAt: number | null
  /** CONTAS: entrou com a conta. É por ela (e não pelo nome) que volta a ser ele, de outro aparelho. */
  conta?: ContaNaSala
}
