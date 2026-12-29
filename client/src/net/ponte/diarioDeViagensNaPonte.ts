/**
 * O diário de viagens da sala na ponte: cada ficha que a store moveu por uma
 * passagem vira uma linha (`moveAndLog`), e a volta de um engano devolve a
 * ficha e tira a linha (`returnAlong`). O diário vive só no mestre: nunca sai
 * pelo `net_send`. Saiu do `createHostBridge` (Fase 3).
 */
import { addTravel, travelLogEntry, withoutTravel, type TravelLogEntry } from '../../lib/travelLog'
import type { AppliedTransfer, HostResult, HostSession, HostWorld, PartesDoBroadcast, VoltaDaViagem } from '../hostSession'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O que o diário lê da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`; o que nasce depois (a passagem, a faxina, os painéis, o
 * envio e o broadcast) entra por uma seta. O diário e o contador moram aqui.
 */
export interface ContextoDoDiarioDeViagens {
  deps: HostBridgeDeps
  now: () => number
  lerSessao: () => HostSession | null
  world: () => HostWorld
  applyTransferAlong: (transfer: AppliedTransfer) => boolean
  pruneTravelToasts: () => void
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
}

export function criarDiarioDeViagensNaPonte(ctx: ContextoDoDiarioDeViagens) {
  const { deps, now, lerSessao, world, applyTransferAlong, pruneTravelToasts, notifyPlayersIfChanged, dispatch, broadcastNow } = ctx
  /** Diário de viagens desta sala, a mais nova em cima. Nunca sai pelo `net_send`. */
  let travelLog: TravelLogEntry[] = []
  let travelSeq = 0

  const setTravelLog = (next: TravelLogEntry[]) => {
    if (next === travelLog || (next.length === 0 && travelLog.length === 0)) return
    travelLog = next
    deps.onTravelLogChange?.(travelLog)
  }

  /**
   * Move a ficha pela store e, se moveu, anota a viagem. A linha é lida do
   * mundo ANTES de mover: depois, a casa de partida já não está lá.
   */
  const moveAndLog = (transfer: AppliedTransfer): boolean => {
    travelSeq += 1
    const entry = travelLogEntry(transfer, world(), now(), `viagem-${travelSeq}`)
    const moved = applyTransferAlong(transfer)
    if (moved && entry !== null) setTravelLog(addTravel(travelLog, entry))
    return moved
  }

  /**
   * Devolve a ficha `tokenId` do jogador à casa `back` (`hostSession.returnPlayer`)
   * e tira do diário as `linhas` das fichas que voltaram. A volta é a
   * correção de um engano, não viagem nova: não entra no diário.
   */
  const returnAlong = (playerId: string, tokenId: string, back: VoltaDaViagem, linhas: readonly TravelLogEntry[]): boolean => {
    const session = lerSessao()
    if (session === null) return false
    const result = session.returnPlayer(playerId, tokenId, back, world())
    const transfer = result.applyTransfer
    const moved = transfer !== undefined && applyTransferAlong(transfer)
    // O pedido de passagem que ele tinha morreu na sessão: o aviso do mestre sai junto.
    pruneTravelToasts()
    if (!moved) {
      // A dona da ficha que ela levava perdeu o pedido que esperava o mestre: lê a recusa dele.
      if (result.lostTravels !== undefined) void dispatch({ outbound: result.lostTravels })
      notifyPlayersIfChanged()
      return false
    }
    const voltaram = new Set([tokenId, ...(transfer.entourage ?? []).map((junta) => junta.tokenId)])
    const desfeitas = linhas.filter((linha) => voltaram.has(linha.tokenId))
    if (desfeitas.length > 0) setTravelLog(withoutTravel(travelLog, ...desfeitas.map((linha) => linha.id)))
    // Mesma ordem do "Mandar para…": ficha movida, `scene.changed`, e o snapshot da cena de volta.
    void dispatch(result)
    broadcastNow()
    notifyPlayersIfChanged()
    return true
  }

  /** O diário de agora (o "Desfazer" do mestre lê a linha dele daqui). */
  const lerTravelLog = () => travelLog

  return { setTravelLog, moveAndLog, returnAlong, lerTravelLog }
}
