/** Os prazos do cadeado e da marca, as notas pessoais, a resposta à ação na ficha, a espera marcada e o laser. Saiu da closure de `createPlayerConnection`. */
import type { RegionPoint } from '../../types/map'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { LASER_SEND_INTERVAL_MS, LASER_TRAIL_MS, pruneRemoteLasers, type LaserTrail, type RemoteLaser } from '../../lib/laser'
import {
  type PlayerMessage,
  parseTokenActionHostMessage,
  parseMyNotesHostMessage,
  parseWaitHostMessage,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
} from '../../net/protocol'
import { MY_NOTES_SEND_INTERVAL_MS } from '../../lib/minhasNotas'
import { tokenCardName, type TokenActionNotice } from '../tokenCard'
import type { FimDaEspera } from '../../lib/encontroMarcado'
import type { OwnWait } from './avisos'
import type { PlayerState } from './estado'
import { TOKEN_ACTION_NOTICE_TTL_MS, WAIT_ENDED_NOTICE_TTL_MS } from './prazos'

/** O que criarNotasAcoesELaser usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDasNotasAcoesELaser {
  readonly state: PlayerState
  nextNoticeId: number
  lockTimer: ReturnType<typeof setTimeout> | null
  markTimer: ReturnType<typeof setTimeout> | null
  myNotesDirty: boolean
  pendingActionReqId: string | null
  ownLaserBuffer: RegionPoint[]
  ownLaserTimer: ReturnType<typeof setTimeout> | null
  ownLaserSent: boolean
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

export function criarNotasAcoesELaser(ctx: ContextoDasNotasAcoesELaser) {
  function clearLockTimer(): void {
    if (ctx.lockTimer !== null) clearTimeout(ctx.lockTimer)
    ctx.lockTimer = null
  }

  function clearMarkTimer(): void {
    if (ctx.markTimer !== null) clearTimeout(ctx.markTimer)
    ctx.markTimer = null
  }

  let myNotesTimer: ReturnType<typeof setTimeout> | null = null

  let lastMyNotesSentAt = -Infinity

  /** Agenda o envio: nunca antes do intervalo desde o último, nem antes de `atLeastMs`. */
  function scheduleMyNotes(atLeastMs: number): void {
    if (myNotesTimer !== null) return
    myNotesTimer = setTimeout(sendMyNotes, Math.max(atLeastMs, lastMyNotesSentAt + MY_NOTES_SEND_INTERVAL_MS - Date.now()))
  }

  /** Outra pessoa nesta tela ("É ela", sessão nova): a lista da anterior sai da tela e nada dela vai ao host. */
  function forgetMyNotes(): void {
    clearMyNotesTimer()
    ctx.myNotesDirty = false
    ctx.setState({ myNotes: undefined })
  }

  /** Sala fechada: nada mais sai. A lista suja fica suja (a tela ainda a mostra). */
  function clearMyNotesTimer(): void {
    if (myNotesTimer !== null) clearTimeout(myNotesTimer)
    myNotesTimer = null
  }

  /** Manda a lista de AGORA. Socket fechado: fica suja, e a volta (`mynotes.book`) manda de novo. */
  function sendMyNotes(): void {
    myNotesTimer = null
    if (!ctx.myNotesDirty) return
    if (!ctx.send({ type: 'mynotes.set', notes: [...(ctx.state.myNotes ?? [])] })) return
    ctx.myNotesDirty = false
    lastMyNotesSentAt = Date.now()
  }

  /**
   * `mynotes.book`: a lista guardada vale — menos quando a tela mudou a dela
   * fora do ar, e aí é a da tela que vai ao host. `too_soon`: o host não
   * guardou; a lista de agora vai de novo depois do intervalo.
   */
  function handleMyNotesMessage(data: unknown): void {
    const msg = parseMyNotesHostMessage(data)
    if (msg === null) return
    if (msg.type === 'mynotes.rejected') {
      ctx.myNotesDirty = true
      scheduleMyNotes(MY_NOTES_SEND_INTERVAL_MS)
      return
    }
    if (ctx.myNotesDirty) {
      scheduleMyNotes(0)
      return
    }
    ctx.setState({ myNotes: msg.notes })
  }

  let tokenActionTimer: ReturnType<typeof setTimeout> | null = null

  function clearTokenAction(): void {
    if (tokenActionTimer !== null) clearTimeout(tokenActionTimer)
    tokenActionTimer = null
    ctx.pendingActionReqId = null
  }

  /**
   * A volta do pedido de ação. Só a do pedido que ESTÁ esperando: resposta
   * atrasada de um pedido antigo, ou de outro `reqId`, não mexe na tela.
   */
  function handleTokenActionMessage(data: unknown): void {
    const msg = parseTokenActionHostMessage(data)
    if (msg === null) return
    if (msg.type === 'token.action.notice') {
      // Só sobre ficha DELE: aviso sobre outra ficha (host antigo, mensagem trocada) não tem o que dizer.
      if (!(ctx.state.ownTokens ?? []).includes(msg.tokenId)) return
      const token = ctx.state.map?.tokens.find((t) => t.id === msg.tokenId)
      ctx.setState({ actedOn: { id: ctx.nextNoticeId++, from: msg.from, action: msg.action, tokenName: token === undefined ? 'você' : tokenCardName(token), text: msg.text } })
      return
    }
    const waiting = ctx.state.tokenAction
    if (waiting === undefined || waiting.phase !== 'waiting' || msg.reqId !== ctx.pendingActionReqId) return
    clearTokenAction()
    const base = { id: ctx.nextNoticeId++, action: waiting.action, targetName: waiting.targetName }
    if (msg.type === 'token.action.answer' && msg.reply !== undefined) {
      // Com o texto do mestre, a resposta se lê no tempo de quem lê: fica até ele fechar (`dismissTokenAction`).
      ctx.setState({ tokenAction: { ...base, phase: msg.accepted ? 'accepted' : 'refused', reply: msg.reply } })
      return
    }
    const notice: TokenActionNotice =
      msg.type === 'token.action.answer' ? { ...base, phase: msg.accepted ? 'accepted' : 'refused' } : { ...base, phase: 'rejected', reason: msg.reason }
    ctx.setState({ tokenAction: notice })
    tokenActionTimer = setTimeout(() => {
      tokenActionTimer = null
      ctx.setState({ tokenAction: undefined })
    }, TOKEN_ACTION_NOTICE_TTL_MS)
  }

  let waitEndedTimer: ReturnType<typeof setTimeout> | null = null

  function clearWaitEndedTimer(): void {
    if (waitEndedTimer !== null) clearTimeout(waitEndedTimer)
    waitEndedTimer = null
  }

  /**
   * ENCONTRO MARCADO, na volta. `wait.state` troca a espera (o prazo passa
   * para o relógio desta tela); `wait.ended` tira a espera e mostra o aviso,
   * que some sozinho. Mensagem malformada não mexe em nada.
   */
  function handleWaitMessage(data: unknown): void {
    const msg = parseWaitHostMessage(data)
    if (msg === null) return
    if (msg.type === 'wait.state') {
      if (msg.wait === null) {
        ctx.setState({ wait: undefined })
        return
      }
      const own: OwnWait = { until: Date.now() + msg.wait.remainingMs }
      if (msg.wait.who !== undefined) own.who = msg.wait.who
      if (msg.wait.where !== undefined) own.where = msg.wait.where
      ctx.setState({ wait: own })
      return
    }
    const end: FimDaEspera =
      msg.reason === 'met' ? { reason: 'met', who: msg.who } : msg.who === undefined ? { reason: msg.reason } : { reason: msg.reason, who: msg.who }
    clearWaitEndedTimer()
    ctx.setState({ wait: undefined, waitEnded: { id: ctx.nextNoticeId++, end } })
    waitEndedTimer = setTimeout(() => {
      waitEndedTimer = null
      ctx.setState({ waitEnded: undefined })
    }, WAIT_ENDED_NOTICE_TTL_MS)
  }

  let laserTimer: ReturnType<typeof setTimeout> | null = null

  function clearLaserTimer(): void {
    if (laserTimer !== null) clearTimeout(laserTimer)
    laserTimer = null
  }

  /**
   * Atualiza o rastro e agenda a limpeza. Ligado, a limpeza guarda só a ponta
   * (o mestre pode estar parado apontando); desligado, some tudo.
   */
  function updateLaser(next: LaserTrail): void {
    ctx.setState({ laser: next })
    clearLaserTimer()
    laserTimer = setTimeout(() => {
      laserTimer = null
      const current = ctx.state.laser
      if (current === undefined) return
      const last = current.points.at(-1)
      ctx.setState({ laser: current.on && last !== undefined ? { points: [last], on: true } : undefined })
    }, LASER_TRAIL_MS)
  }

  let playerLasersTimer: ReturnType<typeof setTimeout> | null = null

  function clearPlayerLasers(): void {
    if (playerLasersTimer !== null) clearTimeout(playerLasersTimer)
    playerLasersTimer = null
  }

  /**
   * Lasers dos outros jogadores: guarda e agenda a faxina. A cada
   * `LASER_TRAIL_MS` tira quem já sumiu (soltou, ou calou por
   * `REMOTE_LASER_IDLE_MS`), até não sobrar ninguém.
   */
  function updatePlayerLasers(next: RemoteLaser[]): void {
    ctx.setState({ playerLasers: next.length === 0 ? undefined : next })
    if (playerLasersTimer !== null || next.length === 0) return
    const sweep = () => {
      playerLasersTimer = null
      const current = ctx.state.playerLasers
      if (current === undefined) return
      const kept = pruneRemoteLasers(current, Date.now())
      if (kept.length !== current.length) ctx.setState({ playerLasers: kept.length === 0 ? undefined : kept })
      if (kept.length > 0) playerLasersTimer = setTimeout(sweep, LASER_TRAIL_MS)
    }
    playerLasersTimer = setTimeout(sweep, LASER_TRAIL_MS)
  }

  function armOwnLaserTimer(): void {
    ctx.ownLaserTimer = setTimeout(() => {
      ctx.ownLaserTimer = null
      if (ctx.ownLaserBuffer.length === 0) return
      const points = ctx.ownLaserBuffer
      ctx.ownLaserBuffer = []
      ctx.send({ type: 'laser', points })
      armOwnLaserTimer()
    }, LASER_SEND_INTERVAL_MS)
  }

  function resetOwnLaser(): void {
    if (ctx.ownLaserTimer !== null) clearTimeout(ctx.ownLaserTimer)
    ctx.ownLaserTimer = null
    ctx.ownLaserBuffer = []
    ctx.ownLaserSent = false
  }

  return {
    clearLockTimer,
    clearMarkTimer,
    scheduleMyNotes,
    forgetMyNotes,
    clearMyNotesTimer,
    handleMyNotesMessage,
    clearTokenAction,
    handleTokenActionMessage,
    clearWaitEndedTimer,
    handleWaitMessage,
    clearLaserTimer,
    updateLaser,
    clearPlayerLasers,
    updatePlayerLasers,
    armOwnLaserTimer,
    resetOwnLaser,
  }
}
