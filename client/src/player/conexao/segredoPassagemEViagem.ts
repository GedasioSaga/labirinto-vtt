/** O teste secreto na tela, a passagem vigiada, o caminho compartilhado, o espiar e a viagem (o ritmo, a transição e a resposta). Saiu da closure de `createPlayerConnection`. */
import type { MapData } from '../../types/map'
import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { passageOf } from '../../lib/pins'
import {
  TRAVEL_REQUEST_MIN_INTERVAL_MS,
  TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS,
  type PinTravelRequestMessage,
  type PlayerMessage,
  parsePeekHostMessage,
  parseRouteMessage,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import type { TravelNotice, PeekState } from './avisos'
import type { PlayerState } from './estado'
import { AVISO_SOBRE_O_MAPA_MS, folhaNaTela } from './despachoDoMundo'
import {
  SECRET_CHECK_NOTICE_TTL_MS,
  type SecretCheckNoticeKind,
  TRAVEL_NOTICE_TTL_MS,
  TRAVEL_DENIED_WITH_REASON_TTL_MS,
  PASSAGE_OPENED_NOTICE_TTL_MS,
  ARRIVAL_NOTICE_TTL_MS,
  TRAVEL_PACE_MARGIN_MS,
  MOVED_NOTICE_TTL_MS,
  GATHERED_NOTICE_TTL_MS,
  SHARED_ROUTE_TTL_MS,
  PEEK_NOTICE_TTL_MS,
} from './prazos'
import { ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS } from './ajudantesDoEstado'

/** O que criarSegredoPassagemEViagem usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoSegredoPassagemEViagem {
  readonly state: PlayerState
  nextNoticeId: number
  queuedSecretChecks: Array<{ id: string; label: string }>
  peekTimer: ReturnType<typeof setTimeout> | null
  travelTimer: ReturnType<typeof setTimeout> | null
  soltarMapaDaTransicao: ((mapaChegou: boolean) => void) | null
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

export function criarSegredoPassagemEViagem(ctx: ContextoDoSegredoPassagemEViagem) {
  let secretCheckNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearSecretCheckNotice(): void {
    if (secretCheckNoticeTimer !== null) clearTimeout(secretCheckNoticeTimer)
    secretCheckNoticeTimer = null
  }

  /** Sem mapa na tela os pedidos em espera saem; o host reenvia o que falta depois do próximo mapa. */
  function dropQueuedSecretChecks(): void {
    ctx.queuedSecretChecks = []
  }

  function receiveSecretCheck(check: { id: string; label: string }): void {
    const current = ctx.state.secretCheck
    // Reenvio de um pedido que ele já tem (na tela ou na fila) não duplica.
    if (current?.id === check.id || ctx.queuedSecretChecks.some((queued) => queued.id === check.id)) return
    if (current === undefined) {
      ctx.setState({ secretCheck: check })
      return
    }
    ctx.queuedSecretChecks.push(check)
  }

  /** Fecha o cartão do teste secreto e diz por quê; o aviso some sozinho. O próximo da fila, se houver, abre no lugar. */
  function closeSecretCheckCard(kind: SecretCheckNoticeKind): void {
    clearSecretCheckNotice()
    ctx.setState({ secretCheck: ctx.queuedSecretChecks.shift(), secretCheckNotice: { id: ctx.nextNoticeId++, kind } })
    secretCheckNoticeTimer = setTimeout(() => {
      secretCheckNoticeTimer = null
      ctx.setState({ secretCheckNotice: undefined })
    }, SECRET_CHECK_NOTICE_TTL_MS)
  }

  let passageOpenedTimer: ReturnType<typeof setTimeout> | null = null

  function clearPassageOpenedTimer(): void {
    if (passageOpenedTimer !== null) clearTimeout(passageOpenedTimer)
    passageOpenedTimer = null
  }

  /** O que era da cena de antes: as marcas de "me avise" e o aviso na tela. */
  const NO_PASSAGE_WATCH: Pick<PlayerState, 'passageWatch' | 'passageOpened'> = { passageWatch: undefined, passageOpened: undefined }

  /**
   * Das passagens marcadas, as que o mapa novo traz ABERTAS: essas viram
   * aviso e saem da lista. Pino que não veio (névoa, o mestre escondeu) fica
   * marcado — ausência no recorte não diz que a porta abriu.
   */
  function passageWatchAfter(map: MapData): Partial<PlayerState> {
    const watched = ctx.state.passageWatch ?? []
    if (watched.length === 0) return {}
    const opened = watched.filter((pinId) => {
      const pin = map.pins.find((p) => p.id === pinId)
      return pin !== undefined && passageOf(pin) !== 'trancada'
    })
    if (opened.length === 0) return {}
    clearPassageOpenedTimer()
    passageOpenedTimer = setTimeout(() => {
      passageOpenedTimer = null
      ctx.setState({ passageOpened: undefined })
    }, PASSAGE_OPENED_NOTICE_TTL_MS)
    const still = watched.filter((pinId) => !opened.includes(pinId))
    return { passageWatch: still.length === 0 ? undefined : still, passageOpened: { id: ctx.nextNoticeId++ } }
  }

  let sharedRouteTimer: ReturnType<typeof setTimeout> | null = null

  function clearSharedRouteTimer(): void {
    if (sharedRouteTimer !== null) clearTimeout(sharedRouteTimer)
    sharedRouteTimer = null
  }

  /**
   * CAMINHO DA RÉGUA. O traço de um colega só aparece com o mapa na tela, e
   * some sozinho depois de `SHARED_ROUTE_TTL_MS`; o resultado do envio só vale
   * para o envio que ainda espera, ao mesmo colega.
   */
  function handleRouteMessage(data: unknown): void {
    if (ctx.state.status !== 'playing') return
    const msg = parseRouteMessage(data)
    if (msg === null) return
    if (msg.type === 'route.shown') {
      clearSharedRouteTimer()
      const id = ctx.nextNoticeId++
      ctx.setState({ sharedRoute: { id, from: msg.from, color: msg.color, points: msg.points } })
      sharedRouteTimer = setTimeout(() => {
        sharedRouteTimer = null
        if (ctx.state.sharedRoute?.id === id) ctx.setState({ sharedRoute: undefined })
      }, SHARED_ROUTE_TTL_MS)
      return
    }
    if (ctx.state.routeShow?.phase !== 'sending' || ctx.state.routeShow.to !== msg.to) return
    ctx.setState({ routeShow: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
  }

  function clearPeekTimer(): void {
    if (ctx.peekTimer !== null) clearTimeout(ctx.peekTimer)
    ctx.peekTimer = null
  }

  /** Põe `next` na tela e agenda a saída dele em `ms`. */
  function showPeek(next: PeekState, ms: number): void {
    clearPeekTimer()
    ctx.setState({ pinPeek: next })
    ctx.peekTimer = setTimeout(() => {
      ctx.peekTimer = null
      if (ctx.state.pinPeek?.id === next.id) ctx.setState({ pinPeek: undefined })
    }, ms)
  }

  /** O "Olhando…" não termina bem: aviso curto e o botão de volta. */
  function failPeek(pinId: string): void {
    showPeek({ id: ctx.nextNoticeId++, phase: 'rejected', pinId, reason: 'failed' }, PEEK_NOTICE_TTL_MS)
  }

  /** Mostra o recorte ou a recusa e agenda a saída. Só a espiada que ESTE jogador pediu, pelo mesmo pino. */
  function handlePeekMessage(data: Record<string, unknown>): void {
    const waiting = ctx.state.pinPeek
    if (ctx.state.status !== 'playing' || waiting?.phase !== 'waiting') return
    const msg = parsePeekHostMessage(data)
    if (msg === null) {
      // Resposta ao pedido em curso, mas ilegível (recorte acima dos tetos,
      // forma errada): não fica "Olhando…" para sempre.
      if (data.pinId === waiting.pinId) failPeek(waiting.pinId)
      return
    }
    if (waiting.pinId !== msg.pinId) return
    const id = ctx.nextNoticeId++
    if (msg.type === 'pin.peek.view') {
      showPeek({ id, phase: 'showing', pinId: msg.pinId, view: msg.view, durationMs: msg.durationMs }, msg.durationMs)
      return
    }
    showPeek({ id, phase: 'rejected', pinId: msg.pinId, reason: msg.reason }, PEEK_NOTICE_TTL_MS)
  }

  /**
   * A promessa que a cena da travessia espera antes de tocar: o snapshot do
   * mapa novo (ou do piso novo) aplicado, para ele montar por baixo da cortina
   * preta e não em cima da cena. O teto solta a cena se o snapshot não vier.
   * Resolve `true` quando o mapa chegou; `false` no teto ou quando outra
   * travessia passou por cima.
   */
  function esperarMapaDaTransicao(): Promise<boolean> {
    // Outra travessia por cima: a cena de antes já saiu da tela, e a espera dela acaba aqui.
    ctx.soltarMapaDaTransicao?.(false)
    return new Promise<boolean>((chegou) => {
      const soltar = (mapaChegou: boolean): void => {
        clearTimeout(teto)
        if (ctx.soltarMapaDaTransicao === soltar) ctx.soltarMapaDaTransicao = null
        chegou(mapaChegou)
      }
      const teto = setTimeout(() => soltar(false), ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS)
      ctx.soltarMapaDaTransicao = soltar
    })
  }

  /**
   * A TRANSIÇÃO ESPECIAL a tocar, com o nome do destino que a cena mostra no
   * fim: o do selo "Onde estou" (`sceneName`, só o nome público da cena), lido
   * quando o mapa da travessia chega. Sem mapa no teto, sem nome: o `sceneName`
   * ainda seria o do lugar de onde ele saiu.
   */
  function transicaoATocar(escolha: TransicaoEscolhida): NonNullable<PlayerState['transicao']> {
    const mapaNovo = esperarMapaDaTransicao()
    const nome = mapaNovo.then((chegou) => (chegou ? ctx.state.sceneName : undefined))
    return { nonce: ctx.nextNoticeId++, escolha, mapaNovo, nome }
  }

  /** Quando saiu o último pedido de passagem (qualquer pino) e o de cada pino: o espelho dos limites do host. */
  let lastTravelSentAt: number | null = null

  const lastTravelSentAtByPin = new Map<string, number>()

  function clearTravelTimer(): void {
    if (ctx.travelTimer !== null) clearTimeout(ctx.travelTimer)
    ctx.travelTimer = null
  }

  /**
   * Quanto falta para o host aceitar um pedido por `pinId` (0 = já aceita).
   * O host mede na chegada; a folga cobre o primeiro pedido ter chegado mais
   * atrasado que o próximo.
   */
  function travelPaceDelay(pinId: string): number {
    const now = Date.now()
    const byPlayer = lastTravelSentAt === null ? 0 : lastTravelSentAt + TRAVEL_REQUEST_PLAYER_MIN_INTERVAL_MS - now
    const pinAt = lastTravelSentAtByPin.get(pinId)
    const byPin = pinAt === undefined ? 0 : pinAt + TRAVEL_REQUEST_MIN_INTERVAL_MS - now
    const remaining = Math.max(byPlayer, byPin)
    return remaining > 0 ? remaining + TRAVEL_PACE_MARGIN_MS : 0
  }

  /** Envia o pedido de passagem e anota a hora (o que já passou do intervalo sai da conta). */
  function sendTravel(pedido: PinTravelRequestMessage): boolean {
    if (!ctx.send(pedido)) return false
    const now = Date.now()
    for (const [id, at] of lastTravelSentAtByPin) if (now - at >= TRAVEL_REQUEST_MIN_INTERVAL_MS) lastTravelSentAtByPin.delete(id)
    lastTravelSentAt = now
    lastTravelSentAtByPin.set(pedido.pinId, now)
    return true
  }

  /** Resposta do mestre (ou do host): aparece e some sozinha. */
  function showTravelAnswer(notice: TravelNotice): void {
    clearTravelTimer()
    ctx.setState({ travel: notice })
    ctx.travelTimer = setTimeout(
      () => {
        ctx.travelTimer = null
        ctx.setState({ travel: undefined })
      },
      travelNoticeTtl(notice),
    )
  }

  function travelNoticeTtl(notice: TravelNotice): number {
    // Por cima do mapa do mundo o aviso tapa a folha que ela foi olhar: diz e sai.
    if ((notice.phase === 'gathered' || notice.phase === 'moved') && folhaNaTela(ctx.state)) return AVISO_SOBRE_O_MAPA_MS
    if (notice.phase === 'gathered') return GATHERED_NOTICE_TTL_MS
    if (notice.phase === 'moved' || notice.phase === 'rode') return MOVED_NOTICE_TTL_MS
    if (notice.phase === 'denied' && notice.text !== undefined) return TRAVEL_DENIED_WITH_REASON_TTL_MS
    return notice.phase === 'arrived' ? ARRIVAL_NOTICE_TTL_MS : TRAVEL_NOTICE_TTL_MS
  }

  return {
    clearSecretCheckNotice,
    dropQueuedSecretChecks,
    receiveSecretCheck,
    closeSecretCheckCard,
    clearPassageOpenedTimer,
    NO_PASSAGE_WATCH,
    passageWatchAfter,
    clearSharedRouteTimer,
    handleRouteMessage,
    clearPeekTimer,
    failPeek,
    handlePeekMessage,
    transicaoATocar,
    clearTravelTimer,
    travelPaceDelay,
    sendTravel,
    showTravelAnswer,
  }
}
