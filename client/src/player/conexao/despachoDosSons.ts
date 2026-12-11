/** O leitor das mensagens do mestre sobre sons, teste secreto, ruído, laser, sinal, ação no ponto, destinos, porta e esconder. Saiu do switch de `despacharMensagem` em `createPlayerConnection`. */
import { cleanItemName } from '../../lib/items'
import { SIGNAL_COLOR_PATTERN } from '../../lib/signals'
import {
  LASER_SEND_INTERVAL_MS,
  appendLaserPoints,
  applyRemoteLaser,
  pruneLaserTrail,
  pruneRemoteLasers,
  type LaserTrail,
  type RemoteLaser,
  type RemoteLaserUpdate,
} from '../../lib/laser'
import {
  DOOR_REQUEST_REJECTIONS,
  NAME_MAX_LENGTH,
  TOKEN_HIDE_REJECTIONS,
  isDoorToggleRejection,
  parseDoorRequestAnswer,
  type DoorToggleRejection,
  type TokenHideRejection,
  parseDestinationsMessage,
  parseLaserMessage,
  parsePointActionReply,
  type PointActionReply,
  parseNoiseMessage,
  parseSecretCheck,
  parseSecretCheckClosed,
  parseSomHostMessage,
  type SomHostMessage,
} from '../../net/protocol'
import type { PointNotice } from '../../lib/pointActions'
import type { NoiseDirection } from '../../lib/noise'
import { ehNumeroFinito as isFiniteNumber } from '../../lib/fio/validar'
import type { DoorRequestPhase } from './avisos'
import type { PlayerState } from './estado'
import type { SecretCheckNoticeKind } from './prazos'
import { FORMA_DA_CHAVE_DA_MIDIA } from './opcoes'

/** O que criarDespachoDosSons usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoDespachoDosSons {
  readonly ouvintesDosSons: Set<(msg: SomHostMessage) => void>
  chaveDaMidia: string | null
  readonly state: PlayerState
  readonly addSignal: (x: number, y: number, from: string, color: string, unheard: boolean) => void
  nextNoticeId: number
  readonly clearDoorNotice: () => void
  readonly showDoorNotice: (reason: DoorToggleRejection, wallId: string, key?: string) => void
  readonly showHideRejection: (reason: TokenHideRejection) => void
  readonly showDoorRequest: (phase: DoorRequestPhase) => void
  queuedSecretChecks: Array<{ id: string; label: string }>
  readonly receiveSecretCheck: (check: { id: string; label: string }) => void
  readonly closeSecretCheckCard: (kind: SecretCheckNoticeKind) => void
  readonly showPointNotice: (notice: PointNotice | undefined) => void
  readonly settlePointAction: (reply: PointActionReply) => void
  readonly showNoise: (id: string, dir: NoiseDirection) => void
  readonly updateLaser: (next: LaserTrail) => void
  readonly updatePlayerLasers: (next: RemoteLaser[]) => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly guardarLoopVivo: (msg: SomHostMessage) => void
}

export function criarDespachoDosSons(ctx: ContextoDoDespachoDosSons) {
  /** As mensagens do mestre sobre sons, teste secreto, ruído, laser, sinal, ação no ponto, destinos, porta e esconder. */
  function despacharSonsEAvisos(data: Record<string, unknown>): void {
    switch (data.type) {
      case 'midia.chave':
        // SONS AO VIVO (F5): o primeiro frame do servidor da sala. Torta some calada (e a boa de antes fica).
        if (typeof data.chave === 'string' && FORMA_DA_CHAVE_DA_MIDIA.test(data.chave)) ctx.chaveDaMidia = data.chave
        return
      case 'som.tocar':
      case 'som.parar':
      case 'som.pararTudo':
      case 'som.volume':
      case 'som.precarregar': {
        // SONS AO VIVO: a TV também toca (decisão de 23/10). Malformada some calada.
        const msg = parseSomHostMessage(data)
        if (msg === null) return
        ctx.guardarLoopVivo(msg)
        for (const ouvinte of ctx.ouvintesDosSons) ouvinte(msg)
        return
      }
      case 'secret.check': {
        // Mesma regra do recado: só com o mapa na tela há onde mostrar o cartão.
        if (ctx.state.status !== 'playing') return
        const check = parseSecretCheck(data)
        if (check === null) return
        ctx.receiveSecretCheck({ id: check.id, label: check.label })
        return
      }
      case 'secret.check.closed': {
        const closed = parseSecretCheckClosed(data)
        if (closed === null) return
        // Só fecha o cartão DESTE teste: um encerramento atrasado não apaga um pedido novo.
        if (ctx.state.secretCheck?.id === closed.id) {
          ctx.closeSecretCheckCard('closed')
          return
        }
        // Encerrado enquanto esperava na fila: sai sem aviso, ele nunca viu o cartão.
        ctx.queuedSecretChecks = ctx.queuedSecretChecks.filter((queued) => queued.id !== closed.id)
        return
      }
      case 'noise': {
        // Sem mapa na tela não há de onde ouvir.
        if (ctx.state.status !== 'playing') return
        const noise = parseNoiseMessage(data)
        if (noise === null) return
        ctx.showNoise(noise.id, noise.dir)
        return
      }
      case 'laser': {
        // Laser sem mapa na tela não tem onde aparecer.
        if (ctx.state.status !== 'playing') return
        const laser = parseLaserMessage(data)
        if (laser === null) return
        const now = Date.now()
        if ('from' in laser) {
          // Laser de OUTRO jogador: rastro próprio, na cor da ficha dele — nunca se mistura ao do mestre.
          // A `key` opaca separa os rastros; host antigo, sem ela, separa pelo nome.
          const origin = { key: laser.key ?? laser.from, label: laser.from, color: laser.color }
          const update: RemoteLaserUpdate = 'off' in laser ? { off: true } : { points: laser.points }
          ctx.updatePlayerLasers(applyRemoteLaser(pruneRemoteLasers(ctx.state.playerLasers ?? [], now), origin, update, now))
          return
        }
        const points = ctx.state.laser?.points ?? []
        if ('off' in laser) {
          // Não apaga na hora: o rastro que já estava na tela termina de sumir.
          if (ctx.state.laser !== undefined) ctx.updateLaser({ points: pruneLaserTrail(points, now), on: false })
          return
        }
        ctx.updateLaser({ points: appendLaserPoints(points, laser.points, now, LASER_SEND_INTERVAL_MS), on: true })
        return
      }
      case 'signal': {
        // Sinal sem mapa na tela não tem onde aparecer.
        if (ctx.state.status !== 'playing') return
        const { x, y, from, color } = data
        if (!isFiniteNumber(x) || !isFiniteNumber(y)) return
        if (typeof from !== 'string' || from.length > NAME_MAX_LENGTH) return
        if (typeof color !== 'string' || !SIGNAL_COLOR_PATTERN.test(color)) return
        // Só o `true` literal vale: o eco do próprio sinal que nenhum colega recebeu.
        ctx.addSignal(x, y, from, color, data.unheard === true)
        return
      }
      case 'point.action.answer':
      case 'point.action.rejected': {
        if (ctx.state.status !== 'playing') return
        const reply = parsePointActionReply(data)
        if (reply === null) return
        ctx.settlePointAction(reply)
        ctx.showPointNotice(
          reply.type === 'point.action.answer'
            ? { id: ctx.nextNoticeId++, phase: 'answered', action: reply.action, answer: reply.answer }
            : { id: ctx.nextNoticeId++, phase: 'rejected', reason: reply.reason },
        )
        return
      }
      case 'destinations': {
        // Marca sem mapa na tela não tem onde aparecer; torta não entra (a cor vai direto ao desenho).
        if (ctx.state.status !== 'playing') return
        const parsed = parseDestinationsMessage(data)
        if (parsed === null) return
        ctx.setState({ destinations: parsed.marks })
        return
      }
      case 'door.toggle.rejected': {
        // Aviso sem mapa na tela não tem onde aparecer.
        if (ctx.state.status !== 'playing') return
        const { reason } = data
        // A lista do protocolo (com o `ja_trancada` do J8): motivo novo não precisa ser repetido aqui.
        if (!isDoorToggleRejection(reason)) return
        if (typeof data.wallId !== 'string' || data.wallId.length === 0) return
        // A chave só vale no "Trancada" e só como texto curto: é o nome de um item da mochila.
        const key = reason === 'locked' ? cleanItemName(typeof data.key === 'string' ? data.key : '') : ''
        ctx.showDoorNotice(reason, data.wallId, key === '' ? undefined : key)
        return
      }
      case 'door.request.rejected': {
        if (ctx.state.status !== 'playing') return
        const { reason } = data
        const known = DOOR_REQUEST_REJECTIONS.find((r) => r === reason)
        if (known === undefined) return
        ctx.showDoorRequest(known)
        return
      }
      case 'token.hide.rejected': {
        if (ctx.state.status !== 'playing') return
        const { reason } = data
        const known = TOKEN_HIDE_REJECTIONS.find((r) => r === reason)
        if (known === undefined) return
        ctx.showHideRejection(known)
        return
      }
      case 'door.request.answer': {
        if (ctx.state.status !== 'playing') return
        const msg = parseDoorRequestAnswer(data)
        if (msg === null) return
        if (msg.reply === undefined) {
          ctx.showDoorRequest(msg.answer)
          return
        }
        // Com o texto do mestre (caça J3), a resposta vira cartão e fica até ele fechar (`dismissDoorReply`).
        // Sai a linha curta do pedido ("Pedido enviado"); um aviso de outro toque na porta, se houver, fica com o prazo dele.
        if (ctx.state.doorRequest !== undefined) ctx.clearDoorNotice()
        ctx.setState({ doorRequest: undefined, doorReply: { id: ctx.nextNoticeId++, answer: msg.answer, reply: msg.reply } })
        return
      }
    }
  }

  return { despacharSonsEAvisos }
}
