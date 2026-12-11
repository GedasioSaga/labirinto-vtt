/** Os avisos de pedido que a tela do jogador mostra (porta, esconder, viagem, cadeado, marca, espiar, espera, caminho, bilhete). Saiu do `playerConnection.ts`, que reexporta tudo. */
import type { MarcaRumo, RegionPoint } from '../../types/map'
import type {
  DoorRequestAnswer,
  DoorRequestRejection,
  DoorToggleRejection,
  PinTravelCancelReason,
  PinTravelRejection,
  TokenHideRejection,
  MarkPlaceRefusal,
  PinPeekRejection,
} from '../../net/protocol'
import type { AbaloSeta } from '../../lib/abalo'
import type { Espiada } from '../../lib/espiar'
import type { LetterVia } from '../../lib/correio'

/** Como vai a volta automática depois de uma queda. */
export interface ReconnectInfo {
  /** Quando a conexão caiu (relógio do aparelho, ms). */
  since: number
  /** Tentativas feitas desde a queda. */
  attempt: number
  /** Já passou `MANUAL_RECONNECT_AFTER_MS`: a tela oferece "Reconectar". */
  manual: boolean
}

/** O aviso da recusa do toque na porta; `wallId` é a porta tocada. */
export interface DoorNotice {
  id: number
  reason: DoorToggleRejection
  wallId: string
  /** CHAVE ABRE PORTA: nome do item da mochila que abre esta porta trancada. Só no `locked`, só de quem o carrega. */
  key?: string
}

/** `sent`: saiu para o mestre; `opened`/`denied`: a resposta dele; o resto: o host nem levou ao mestre. */
export type DoorRequestPhase = 'sent' | DoorRequestAnswer | DoorRequestRejection

/** A resposta do mestre ao pedido da porta com o que ele escreveu só para este jogador. `id` novo remonta o cartão. */
export interface DoorReplyNotice {
  id: number
  answer: DoorRequestAnswer
  reply: string
}

/** Onde está o pedido de esconder-se. `id` novo repete o aviso; `tokenId` é a ficha pedida — só ela encerra a espera. */
export type HideNotice = { id: number; phase: 'waiting'; tokenId: string } | { id: number; phase: 'rejected'; reason: TokenHideRejection }

/**
 * Onde está o pedido de passagem pelo pino de viagem. `waiting` fica até o
 * mestre responder; os outros três somem sozinhos. `id` novo repete o aviso.
 * Nenhum deles sabe para onde o pino leva: o host nunca conta.
 */
export type TravelNotice =
  /**
   * `direct`: o pino é livre, ninguém decide — só falta a resposta do host.
   * Vira `false` com `pin.travel.pending`: a passagem estava barrada e o pedido espera o mestre.
   * `passe`: pino no modo passe; o host confere se a ficha tem o passe. O
   * cliente não sabe (o que abre a catraca nunca chega ao recorte).
   * `cancelling`: o jogador tocou "Desistir" e a confirmação do host ainda
   * não chegou (o mestre pode ter respondido antes: vale o que chegar).
   */
  | { id: number; phase: 'waiting'; direct: boolean; passe: boolean; cancelling?: true }
  /** O pedido saiu da espera sem o mestre responder: o jogador desistiu, ou a ficha se afastou do pino. */
  | { id: number; phase: 'cancelled'; reason: PinTravelCancelReason }
  | { id: number; phase: 'arrived' }
  /** O mestre levou o jogador para outra cena sem ele pedir. */
  | { id: number; phase: 'moved' }
  /** VEÍCULO: a ficha dele foi a bordo do veículo que outro jogador dirigiu pelo pino. */
  | { id: number; phase: 'rode' }
  /** O mestre reuniu o grupo num pino e trouxe o jogador de outra cena. */
  | { id: number; phase: 'gathered' }
  /** `text`: o motivo do "Não, porque…" do mestre. Ausente = o "não deixou" sem motivo. */
  | { id: number; phase: 'denied'; text?: string }
  | { id: number; phase: 'rejected'; reason: PinTravelRejection }

/**
 * Onde está a tentativa na fechadura: conferindo no host, `wrong` ("Não
 * abre"), `too_soon` (tentou rápido demais; nem foi conferida) ou `open`.
 */
export type LockAnswerPhase = 'sending' | 'wrong' | 'too_soon' | 'open'

/**
 * Quanto a tentativa espera a resposta do host. Mestre antigo não conhece
 * `pin.answer` e nunca responde: sem o teto, o "Conferindo…" ficaria para sempre.
 */
export const LOCK_ANSWER_TIMEOUT_MS = 5000

/**
 * BILHETE NO LUGAR: onde está a última marca. `sending` espera o host;
 * `refused` traz o motivo que ele deu (`MarkPlaceRefusal`).
 */
export type MarkPlace = { phase: 'sending' } | { phase: 'ok' } | { phase: 'refused'; reason: MarkPlaceRefusal }

/** O que o jogador quer cravar: um bilhete com texto ou uma seta com rumo. */
export type MarkPlaceIntent = { tipo: 'bilhete'; texto: string } | { tipo: 'seta'; rumo: MarcaRumo }

/** Quanto a marca espera a resposta do host. Mestre antigo nunca responde: sem o teto, o "Deixando…" ficaria para sempre. */
export const MARK_PLACE_TIMEOUT_MS = 5000
/** Onde está a espiada. `id` novo = outra espiada (a tela reinicia a contagem). */
export type PeekState =
  | { id: number; phase: 'waiting'; pinId: string }
  | { id: number; phase: 'showing'; pinId: string; view: Espiada; durationMs: number }
  | { id: number; phase: 'rejected'; pinId: string; reason: PeekFailure }

/**
 * Por que a espiada não apareceu: a recusa do host, ou `failed` — a resposta
 * chegou ilegível ou não chegou a tempo (`PEEK_WAIT_TIMEOUT_MS`).
 */
export type PeekFailure = PinPeekRejection | 'failed'

export type CluePeers = { phase: 'loading' } | { phase: 'ready'; names: string[] }

/** A espera do próprio jogador: quem ele espera, onde, e o prazo no relógio desta tela (ms). */
export interface OwnWait {
  who?: string
  where?: string
  until: number
}

/** Caminho de um colega: `points` em px de mundo, já sem zona oculta e sala secreta (o host tira). `id` novo = outro caminho. */
export interface SharedRoute {
  id: number
  from: string
  color: string
  points: RegionPoint[]
}

/**
 * Recado aberto no cartão. `from` e `via` só no bilhete de um colega (CORREIO):
 * o cartão diz de quem é. Ausentes = recado do mestre. `onlyYou`: o mestre
 * mandou só para este jogador (a tela diz "Só para você").
 *
 * ABALO: o mesmo cartão. `seta` = de que lado veio (só na cena da origem);
 * `forte` = o jogador está na cena da origem, e o aparelho vibra ao abrir.
 */
export interface OpenNote {
  id: string
  text: string
  from?: string
  via?: LetterVia
  onlyYou?: true
  seta?: AbaloSeta
  forte?: true
}
