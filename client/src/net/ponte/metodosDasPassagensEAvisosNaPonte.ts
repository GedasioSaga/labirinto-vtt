/**
 * Os métodos do mestre que mexem em quem está onde e nos avisos da cena: mandar e trazer o
 * jogador, desfazer a viagem do diário, a volta, a caravana, a resposta ao pedido de
 * passagem, a nota da cena, o alarme, a cena da mesa, a cena pausada e a nota ao jogador.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { linhasDaIda, outrasDaMesmaIda, undoableTravelIds, voltaDaLinha, type TravelLogEntry } from '../../lib/travelLog'
import type { AppliedTransfer, HostResult, HostSession, HostWorld, PartesDoBroadcast, VoltaDaViagem } from '../hostSession'
import type { HostBridge, HostBridgeDeps } from './tiposDaPonte'

/**
 * O que as passagens e os avisos do mestre leem da ponte. A sessão e o diário de viagens
 * (`let` do `createHostBridge`) entram como `lerSessao` e `lerTravelLog`.
 */
export interface ContextoDasPassagensEAvisos {
  deps: HostBridgeDeps
  lerSessao: () => HostSession | null
  lerTravelLog: () => TravelLogEntry[]
  world: () => HostWorld
  moveAndLog: (transfer: AppliedTransfer) => boolean
  returnAlong: (playerId: string, tokenId: string, back: VoltaDaViagem, linhas: readonly TravelLogEntry[]) => boolean
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  disembark: (sceneId: string) => boolean
  broadcastNow: (partes?: PartesDoBroadcast) => void
  pruneTravelToasts: () => void
  answerTravel: (requestId: string, allow: boolean | "pede", motivo?: string) => void
}

export function criarMetodosDasPassagensEAvisosNaPonte(ctx: ContextoDasPassagensEAvisos): Pick<HostBridge, 'sendPlayer' | 'chaoDaDona' | 'bringToken' | 'undoTravel' | 'returnPlayer' | 'disembarkCaravan' | 'answerTravel' | 'sceneNote' | 'sceneAlarm' | 'endAlarm' | 'activeAlarm' | 'setTableScene' | 'tableKey' | 'setScenePaused' | 'playerNote' | 'cairRaio'> {
  const {
    deps,
    lerSessao,
    lerTravelLog,
    world,
    moveAndLog,
    returnAlong,
    notifyPlayersIfChanged,
    dispatch,
    disembark,
    broadcastNow,
    pruneTravelToasts,
    answerTravel,
  } = ctx
  return {
    chaoDaDona(...args) {
      return lerSessao()?.chaoDaDona(...args) ?? null
    },

    sendPlayer(playerId, toSceneId, pinId, gatherAt, tokenId) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.sendPlayer(playerId, toSceneId, pinId, world(), gatherAt, tokenId)
      const transfer = result.applyTransfer
      // Mesmo caminho do "Deixar ir" (`answerTravel`): a ficha muda de cena
      // antes do `scene.changed` sair, e o snapshot da cena nova vem atrás.
      const moved = transfer !== undefined && moveAndLog(transfer)
      // O pedido de passagem que ele tinha morreu na sessão: o aviso do mestre sai junto.
      pruneTravelToasts()
      if (!moved) {
        // Quem seria levado junto e perdeu o pedido que esperava o mestre lê a recusa dele.
        if (result.lostTravels !== undefined) void dispatch({ outbound: result.lostTravels })
        // Mesmo sem mover, o pedido que ele tinha pode ter morrido: o selo acompanha.
        notifyPlayersIfChanged()
        return false
      }
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    bringToken(playerId, tokenId) {
      const session = lerSessao()
      if (session === null) return false
      const transfer = session.bringToken(playerId, tokenId, world()).applyTransfer
      // Não é viagem: nem diário nem "Você chegou". A ficha muda de cena pela
      // store, e o próximo snapshot a mostra ao dono.
      const moved = transfer !== undefined && (deps.applyTransfer?.(transfer) ?? false)
      if (!moved) return false
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    undoTravel(entryId) {
      const session = lerSessao()
      const travelLog = lerTravelLog()
      if (session === null) return false
      const entry = travelLog.find((e) => e.id === entryId)
      if (entry === undefined || !undoableTravelIds(travelLog).has(entryId)) return false
      const outras = outrasDaMesmaIda(travelLog, entry)
      return returnAlong(entry.playerId, entry.tokenId, voltaDaLinha(entry, outras), [entry, ...outras])
    },

    returnPlayer(playerId, tokenId, back) {
      // As últimas viagens dele, se foram ESTA ida: a volta as tira do diário, como o "Desfazer" de lá.
      const linhas = linhasDaIda(lerTravelLog(), playerId, [tokenId, ...(back.juntas ?? []).map((junta) => junta.tokenId)], back.sceneId)
      // Quem foi de carona (o séquito) o envio não anotou: o lugar de antes está na linha.
      const juntas = [...linhas.flatMap((linha) => linha.juntas ?? []), ...(back.juntas ?? [])]
      return returnAlong(playerId, tokenId, { ...back, juntas }, linhas)
    },

    disembarkCaravan(sceneId) {
      return disembark(sceneId)
    },

    answerTravel(requestId, allow) {
      answerTravel(requestId, allow)
    },

    sceneNote(sceneId, text, playerIds) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.sceneNote(sceneId, text, world(), playerIds)
      void dispatch(result)
      return result.outbound.length
    },

    sceneAlarm(sceneIds, text) {
      const session = lerSessao()
      if (session === null) return null
      const before = session.activeAlarm()?.id
      const result = session.sceneAlarm(sceneIds, text, world())
      // Recusado (texto vazio, nenhuma cena que exista): o alarme não mudou.
      if (session.activeAlarm()?.id === before) return null
      void dispatch(result)
      // O resultado também leva o fim do alarme antigo a quem ficou fora: conta só quem recebeu o novo.
      return result.outbound.filter((out) => out.msg.type === 'scene.alarm').length
    },

    endAlarm() {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.endAlarm(world()))
    },

    activeAlarm() {
      const session = lerSessao()
      return session?.activeAlarm() ?? null
    },

    setTableScene(key) {
      const session = lerSessao()
      if (session === null) return
      session.setTableScene(key)
      broadcastNow()
    },

    tableKey() {
      const session = lerSessao()
      return session?.tableKey() ?? null
    },

    setScenePaused(sceneId, paused) {
      const session = lerSessao()
      if (session === null) return false
      void dispatch(session.setScenePaused(sceneId, paused, world()))
      return true
    },

    playerNote(playerId, text) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.playerNote(playerId, text, world())
      void dispatch(result)
      return result.delivery
    },

    cairRaio(mapId, raio) {
      const result = lerSessao()?.cairRaio(mapId, raio, world())
      if (result === undefined) return []
      if (result.outbound.length > 0) void dispatch(result)
      return result.viram
    },
  }
}
