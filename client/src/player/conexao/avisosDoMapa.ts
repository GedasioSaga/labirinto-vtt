/** Os avisos do mapa na tela do jogador: porta, passo recusado, esbarrão, caminhos zerados, medida, perigo e esconder. Saiu da closure de `createPlayerConnection`. */
import type { HazardKind } from '../../types/map'
import { HAZARD_NOTICE_TTL_MS } from '../../lib/hazards'
import type {
  DoorToggleRejection,
  PlayerMessage,
  TokenHideRejection,
  SomFalhouMessage,
  CutsceneCarregandoMessage,
  CutsceneProntaMessage,
  CutsceneVideoDoJogador,
} from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import type { CaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import { MEDIDA_ENVIO_INTERVALO_MS } from '../../net/protocoloDaMedida'
import type { DoorNotice, DoorRequestPhase } from './avisos'
import type { PlayerState } from './estado'
import {
  DOOR_NOTICE_TTL_MS,
  MOVE_NOTICE_TTL_MS,
  ESBARROU_TTL_MS,
  CAMINHOS_ZERADOS_TTL_MS,
  textoDoEsbarrao,
  type MoveNoticeReason,
  DOOR_REQUEST_NOTICE_TTL_MS,
  HIDE_NOTICE_TTL_MS,
} from './prazos'

/** O que criarAvisosDoMapa usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosAvisosDoMapa {
  readonly state: PlayerState
  doorNoticeTimer: ReturnType<typeof setTimeout> | null
  nextNoticeId: number
  medidaEnviada: string | null
  medidaEsperando: { medida: MedidaCompartilhada | null } | null
  medidaTimer: ReturnType<typeof setTimeout> | null
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

export function criarAvisosDoMapa(ctx: ContextoDosAvisosDoMapa) {
  function clearDoorNotice(): void {
    if (ctx.doorNoticeTimer !== null) clearTimeout(ctx.doorNoticeTimer)
    ctx.doorNoticeTimer = null
  }

  /** Recusa do toque. Um aviso de porta por vez (o do pedido sai): os dois ocupam o mesmo lugar da tela. */
  function showDoorNotice(reason: DoorToggleRejection, wallId: string, key?: string): void {
    clearDoorNotice()
    const notice: DoorNotice = { id: ctx.nextNoticeId++, reason, wallId }
    if (key !== undefined) notice.key = key
    ctx.setState({ doorNotice: notice, doorRequest: undefined })
    // O prazo do "Trancada" mora na tela (`PlayerDoorNotice.tsx`): dele saem os botões do pedido, e ele para enquanto ela escolhe.
    if (reason === 'locked') return
    ctx.doorNoticeTimer = setTimeout(() => {
      ctx.doorNoticeTimer = null
      ctx.setState({ doorNotice: undefined, moveNotice: undefined })
    }, DOOR_NOTICE_TTL_MS)
  }

  let moveNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearMoveNotice(): void {
    if (moveNoticeTimer !== null) clearTimeout(moveNoticeTimer)
    moveNoticeTimer = null
  }

  /** Recusa do movimento (`TokenMoveRejection`) ou pouso em outro lugar após aceite (`TokenMoveLanding`). */
  let esbarrouTimer: ReturnType<typeof setTimeout> | null = null

  let caminhosZeradosTimer: ReturnType<typeof setTimeout> | null = null

  /** O `zerados` do snapshot subiu na mesma batalha: o mestre zerou os caminhos (decisão 3: só ele zera). */
  function avisoDosCaminhosZerados(antes: CaminhosDaBatalha | undefined, agora: CaminhosDaBatalha | undefined): { id: number } | undefined {
    if (antes === undefined || agora === undefined || agora.zerados <= antes.zerados) return ctx.state.caminhosZerados
    if (caminhosZeradosTimer !== null) clearTimeout(caminhosZeradosTimer)
    caminhosZeradosTimer = setTimeout(() => {
      caminhosZeradosTimer = null
      ctx.setState({ caminhosZerados: undefined })
    }, CAMINHOS_ZERADOS_TTL_MS)
    return { id: ctx.nextNoticeId++ }
  }

  function showEsbarrao(andou: number, pediu: number): void {
    if (esbarrouTimer !== null) clearTimeout(esbarrouTimer)
    ctx.setState({ esbarrou: { id: ctx.nextNoticeId++, texto: textoDoEsbarrao(andou, pediu) } })
    esbarrouTimer = setTimeout(() => {
      esbarrouTimer = null
      ctx.setState({ esbarrou: undefined })
    }, ESBARROU_TTL_MS)
  }

  function enviarMedida(medida: MedidaCompartilhada | null): void {
    const json = JSON.stringify(medida)
    if (json === ctx.medidaEnviada) return
    if (ctx.send({ type: 'medida.compartilhar', medida })) ctx.medidaEnviada = json
  }

  function armarMedidaTimer(): void {
    ctx.medidaTimer = setTimeout(() => {
      ctx.medidaTimer = null
      const proxima = ctx.medidaEsperando
      ctx.medidaEsperando = null
      if (proxima === null) return
      enviarMedida(proxima.medida)
      armarMedidaTimer()
    }, MEDIDA_ENVIO_INTERVALO_MS)
  }

  function showMoveNotice(reason: MoveNoticeReason, texto?: string, prazoMs = MOVE_NOTICE_TTL_MS): void {
    clearMoveNotice()
    ctx.setState({ moveNotice: { id: ctx.nextNoticeId++, reason, ...(texto === undefined ? {} : { texto }) } })
    moveNoticeTimer = setTimeout(() => {
      moveNoticeTimer = null
      ctx.setState({ moveNotice: undefined })
    }, prazoMs)
  }

  let hazardNoticeTimer: ReturnType<typeof setTimeout> | null = null

  function clearHazardNotice(): void {
    if (hazardNoticeTimer !== null) clearTimeout(hazardNoticeTimer)
    hazardNoticeTimer = null
  }

  /** ZONA DE PERIGO: "Você entrou no fogo!" — some sozinho; outro perigo toma o lugar. */
  function showHazardNotice(kind: HazardKind): void {
    clearHazardNotice()
    ctx.setState({ hazardNotice: { id: ctx.nextNoticeId++, kind } })
    hazardNoticeTimer = setTimeout(() => {
      hazardNoticeTimer = null
      ctx.setState({ hazardNotice: undefined })
    }, HAZARD_NOTICE_TTL_MS)
  }

  let hideTimer: ReturnType<typeof setTimeout> | null = null

  function clearHideTimer(): void {
    if (hideTimer !== null) clearTimeout(hideTimer)
    hideTimer = null
  }

  /** Recusa do pedido de esconder-se: aparece e some sozinha. */
  function showHideRejection(reason: TokenHideRejection): void {
    clearHideTimer()
    ctx.setState({ hide: { id: ctx.nextNoticeId++, phase: 'rejected', reason } })
    hideTimer = setTimeout(() => {
      hideTimer = null
      ctx.setState({ hide: undefined })
    }, HIDE_NOTICE_TTL_MS)
  }

  /** O host esqueceu o pedido (caiu, virou outro jogador, sala fechou): "Aguardando o mestre…" mentiria. */
  function forgetHideWaiting(): Partial<PlayerState> {
    if (ctx.state.hide?.phase !== 'waiting') return {}
    clearHideTimer()
    return { hide: undefined }
  }

  function showDoorRequest(phase: DoorRequestPhase): void {
    clearDoorNotice()
    ctx.setState({ doorRequest: { id: ctx.nextNoticeId++, phase }, doorNotice: undefined })
    ctx.doorNoticeTimer = setTimeout(() => {
      ctx.doorNoticeTimer = null
      ctx.setState({ doorRequest: undefined })
    }, DOOR_REQUEST_NOTICE_TTL_MS)
  }

  return {
    clearDoorNotice,
    showDoorNotice,
    clearMoveNotice,
    avisoDosCaminhosZerados,
    showEsbarrao,
    enviarMedida,
    armarMedidaTimer,
    showMoveNotice,
    clearHazardNotice,
    showHazardNotice,
    clearHideTimer,
    showHideRejection,
    forgetHideWaiting,
    showDoorRequest,
  }
}
