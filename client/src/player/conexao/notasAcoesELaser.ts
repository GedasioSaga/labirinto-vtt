/** Os prazos do cadeado e da marca, as notas pessoais, a resposta à ação na ficha, a espera marcada e o laser. Saiu da closure de `createPlayerConnection`. */
import type { RegionPoint } from '../../types/map'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { isRecord } from '../../lib/fio/validar'
import { lerNumeroDoPing } from '../../net/protocoloDoPing'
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
import { juntarNotas, MY_NOTES_SEND_INTERVAL_MS, type PersonalNote } from '../../lib/minhasNotas'
import type { TokenAction } from '../../lib/tokenActions'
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
  readonly numeroDoPing: number
  myNotesDirty: boolean
  myNotesSentAt: number
  notasNoAr: { lista: readonly PersonalNote[]; ping: number } | null
  notasDaEntradaPorLer: boolean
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
  /** Os ids das notas que o mestre tinha na última vez que falou, e os de todas as que já passaram por esta tela (`juntarNotas`). */
  let tinhaOMestre: ReadonlySet<string> = new Set<string>()
  const jaVistas = new Set<string>()

  /** Agenda o envio: nunca antes do intervalo desde o último, nem antes de `atLeastMs`. */
  function scheduleMyNotes(atLeastMs: number): void {
    if (myNotesTimer !== null) return
    myNotesTimer = setTimeout(sendMyNotes, Math.max(atLeastMs, ctx.myNotesSentAt + MY_NOTES_SEND_INTERVAL_MS - Date.now()))
  }

  /** Outra pessoa nesta tela ("É ela", sessão nova): a lista da anterior sai da tela e nada dela vai ao host. */
  function forgetMyNotes(): void {
    clearMyNotesTimer()
    ctx.myNotesDirty = false
    ctx.notasNoAr = null
    ctx.notasDaEntradaPorLer = false
    tinhaOMestre = new Set<string>()
    jaVistas.clear()
    ctx.setState({ myNotes: undefined })
  }

  /** Sala fechada: nada mais sai. A lista suja fica suja (a tela ainda a mostra). */
  function clearMyNotesTimer(): void {
    if (myNotesTimer !== null) clearTimeout(myNotesTimer)
    myNotesTimer = null
  }

  /** Manda a lista de AGORA. Ela segue suja até o `pong` do ping seguinte; socket fechado, ou a do mestre por chegar: sai na volta (`receberNotasDoMestre`). */
  function sendMyNotes(): void {
    myNotesTimer = null
    if (!ctx.myNotesDirty || ctx.notasDaEntradaPorLer) return
    const lista = ctx.state.myNotes ?? []
    if (!ctx.send({ type: 'mynotes.set', notes: [...lista] })) return
    ctx.notasNoAr = { lista, ping: ctx.numeroDoPing + 1 }
    ctx.myNotesSentAt = Date.now()
    for (const note of lista) jaVistas.add(note.id)
  }

  /** A lista que o mestre guarda. Ela vale inteira, menos quando a tela tem mudança que ele ainda não leu: aí as duas se juntam e a soma vai a ele. */
  function receberNotasDoMestre(doMestre: PersonalNote[]): void {
    ctx.notasDaEntradaPorLer = false
    const lista = ctx.myNotesDirty ? juntarNotas(ctx.state.myNotes ?? [], doMestre, { tinhaOMestre, jaVistas }) : doMestre
    tinhaOMestre = new Set(doMestre.map((note) => note.id))
    for (const note of doMestre) jaVistas.add(note.id)
    if (lista.length > 0 || ctx.state.myNotes !== undefined) ctx.setState({ myNotes: lista })
    if (ctx.myNotesDirty) scheduleMyNotes(0)
  }

  /**
   * O `pong`: o mestre leu tudo o que saiu antes daquele ping. Na volta, a entrada já chegou inteira; sem lista no
   * meio dela, ele não guarda nota nenhuma. E a lista mandada antes do ping está guardada.
   */
  function confirmarNotas(ping: number | undefined): void {
    if (ctx.notasDaEntradaPorLer) receberNotasDoMestre([])
    const noAr = ctx.notasNoAr
    if (noAr === null || ping === undefined || ping < noAr.ping) return
    ctx.notasNoAr = null
    tinhaOMestre = new Set(noAr.lista.map((note) => note.id))
    if (noAr.lista === ctx.state.myNotes) ctx.myNotesDirty = false
  }

  /**
   * `mynotes.book` e `mynotes.rejected` (`too_soon`: o host não guardou; a lista de agora vai de novo depois do
   * intervalo), e o `pong` que o `socketEVoltaDeQueda.ts` repassa enquanto há lista por ler ou por confirmar.
   */
  function handleMyNotesMessage(data: unknown): void {
    if (isRecord(data) && data.type === 'pong') {
      confirmarNotas(lerNumeroDoPing(data.n))
      return
    }
    const msg = parseMyNotesHostMessage(data)
    if (msg === null) return
    if (msg.type === 'mynotes.rejected') {
      ctx.myNotesDirty = true
      ctx.notasNoAr = null
      scheduleMyNotes(MY_NOTES_SEND_INTERVAL_MS)
      return
    }
    receberNotasDoMestre(msg.notes)
  }

  let tokenActionTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * O pedido que saiu da tela ainda sem resposta (a queda o largou). O mestre costuma esquecê-lo com ela; mas, se a página
   * voltou antes de ele notar, o pedido segue na Caixa dele, e a resposta que ele escrever ainda é para ela.
   */
  let acaoForaDaTela: { reqId: string; action: TokenAction; targetName: string } | null = null

  function soltarAcaoDaTela(): void {
    if (tokenActionTimer !== null) clearTimeout(tokenActionTimer)
    tokenActionTimer = null
    ctx.pendingActionReqId = null
  }

  /** A tela larga o pedido. O que ainda esperava o mestre fica anotado. */
  function clearTokenAction(): void {
    const daTela = ctx.state.tokenAction
    if (daTela?.phase === 'waiting' && ctx.pendingActionReqId !== null) acaoForaDaTela = { reqId: ctx.pendingActionReqId, action: daTela.action, targetName: daTela.targetName }
    soltarAcaoDaTela()
  }

  /**
   * A volta do pedido de ação. Só a de um pedido ainda sem resposta (o da tela,
   * ou o `acaoForaDaTela`): a de outro `reqId` não mexe na tela.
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
    const daTela = ctx.state.tokenAction
    const foraDaTela = acaoForaDaTela?.reqId === msg.reqId ? acaoForaDaTela : null
    const pedido = daTela?.phase === 'waiting' && msg.reqId === ctx.pendingActionReqId ? daTela : foraDaTela
    if (pedido === null) return
    if (msg.type === 'token.action.rejected' && msg.reason === 'pending' && acaoForaDaTela !== null) {
      // "Já tem um pedido esperando": é o que a queda tirou da tela. Ele volta a ela, com a espera que é verdade.
      const { reqId, action, targetName } = acaoForaDaTela
      acaoForaDaTela = null
      soltarAcaoDaTela()
      ctx.pendingActionReqId = reqId
      ctx.setState({ tokenAction: { id: ctx.nextNoticeId++, phase: 'waiting', action, targetName } })
      return
    }
    if (pedido === foraDaTela) {
      // A resposta do pedido antigo entra no lugar do que a tela mostra; se ele ainda espera, é a vez dele de ficar anotado.
      acaoForaDaTela = null
      clearTokenAction()
    } else soltarAcaoDaTela()
    const base = { id: ctx.nextNoticeId++, action: pedido.action, targetName: pedido.targetName }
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
