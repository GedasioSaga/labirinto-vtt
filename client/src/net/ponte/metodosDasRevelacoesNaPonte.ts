/**
 * Os métodos do mestre que revelam: o raio e o fator da visão, quem vê cada pino, o cenário
 * lido e a fala dita, o pino mostrado, o segredo revelado, a planta (mostrar, esconder, de
 * uma cena), a memória esquecida, a semente dos assentos, a vista do grupo e os mapas
 * dados. Saiu do `createHostBridge` (Fase 3).
 */
import type { HeldTokens, HostResult, HostSession, HostWorld, PartesDoBroadcast } from '../hostSession'
import { sementeDosAssentos } from '../visaoDeTeste/semente'
import type { HostBridge } from './tiposDaPonte'

/**
 * O que as revelações leem da ponte. A sessão e o broadcast pendente (`let` do
 * `createHostBridge`) entram como `lerSessao` e `lerPendingBroadcast`.
 */
export interface ContextoDasRevelacoes {
  lerSessao: () => HostSession | null
  lerPendingBroadcast: () => number | null
  heldTokenIds: () => HeldTokens
  world: () => HostWorld
  notifyPlayersIfChanged: () => void
  notifyPinAudiencesIfChanged: () => void
  notifyPinCluesIfChanged: () => void
  notifySecretRevealsIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  scheduleBroadcast: () => void
}

export function criarMetodosDasRevelacoesNaPonte(ctx: ContextoDasRevelacoes): Pick<HostBridge, 'setVisionRadius' | 'setVisionFactor' | 'setPinAudience' | 'lerCenario' | 'dizerFala' | 'showPin' | 'setSecretReveal' | 'revealPlan' | 'hidePlan' | 'forgetPlayerMemory' | 'reiniciarNevoa' | 'entregarNevoaDoGrupo' | 'seatSeedFor' | 'revealPlanFor' | 'giveGroupView' | 'shareMap' | 'giveRoomsMap'> {
  const {
    lerSessao,
    lerPendingBroadcast,
    heldTokenIds,
    world,
    notifyPlayersIfChanged,
    notifyPinAudiencesIfChanged,
    notifyPinCluesIfChanged,
    notifySecretRevealsIfChanged,
    dispatch,
    broadcastNow,
    scheduleBroadcast,
  } = ctx
  return {
    setVisionRadius(playerId, radius) {
      const session = lerSessao()
      if (session === null) return
      session.setVisionRadius(playerId, radius)
      // Arrastar o slider dispara dezenas de onChange: um snapshot por janela basta.
      scheduleBroadcast()
      notifyPlayersIfChanged()
    },

    setVisionFactor(playerId, factor) {
      const session = lerSessao()
      if (session === null) return
      session.setVisionFactor(playerId, factor)
      scheduleBroadcast()
      notifyPlayersIfChanged()
    },

    setPinAudience(pinId, playerIds) {
      const session = lerSessao()
      if (session === null) return
      session.setPinAudience(pinId, playerIds)
      broadcastNow()
      notifyPinAudiencesIfChanged()
    },

    lerCenario(pinId, playerIds) {
      const session = lerSessao()
      const pendingBroadcast = lerPendingBroadcast()
      if (session === null) return null
      // A todos = a quem VÊ o pino no último recorte: o broadcast pendente (zona revelada, "Quem vê" mudado agora) sai antes.
      if (pendingBroadcast !== null) broadcastNow()
      const { result, para } = session.lerCenario(pinId, playerIds, world())
      if (para.length === 0) return []
      // O mapa sai antes da revelação: o "!" "só quando eu mandar" já chega com o texto.
      broadcastNow()
      void dispatch(result)
      // "Escolher" pôs no "Quem vê" quem não estava: a ficha do pino relê.
      notifyPinAudiencesIfChanged()
      return para
    },

    dizerFala(pinId, falaId, playerIds) {
      const session = lerSessao()
      const pendingBroadcast = lerPendingBroadcast()
      if (session === null) return null
      if (pendingBroadcast !== null) broadcastNow()
      const { result, para } = session.dizerFala(pinId, falaId, playerIds, world())
      if (para.length === 0) return []
      // O mapa sai antes: a entrada já está no "?" dele quando a pista chega ao caderno.
      broadcastNow()
      void dispatch(result)
      notifyPinCluesIfChanged()
      notifyPinAudiencesIfChanged()
      return para
    },

    showPin(playerId, pinId) {
      const session = lerSessao()
      if (session === null) return null
      const result = session.showPin(playerId, pinId, world())
      if (result.outbound.length === 0) return false
      // O mapa com a lista nova sai antes do cartão: o pino (se à vista) já
      // está no mapa dela quando o cartão abre.
      broadcastNow()
      void dispatch(result)
      notifyPinAudiencesIfChanged()
      return true
    },

    setSecretReveal(itemId, playerIds) {
      const session = lerSessao()
      if (session === null) return
      session.setSecretReveal(itemId, playerIds)
      broadcastNow()
      notifySecretRevealsIfChanged()
    },

    revealPlan(playerId) {
      const session = lerSessao()
      if (session === null) return
      session.revealPlan(playerId, world())
      broadcastNow()
    },

    hidePlan(playerId) {
      const session = lerSessao()
      if (session === null) return
      session.hidePlan(playerId, world())
      broadcastNow()
    },

    forgetPlayerMemory(playerId) {
      const session = lerSessao()
      if (session === null) return
      // Sem a cena: a sessão esquece todas (e as memórias das fichas dele), não só a de agora.
      session.hidePlan(playerId)
      broadcastNow()
    },

    reiniciarNevoa(alvo, escopo) {
      const session = lerSessao()
      if (session === null) return null
      const resultado = session.reiniciarNevoa(alvo, escopo, world())
      broadcastNow()
      return resultado
    },

    entregarNevoaDoGrupo() {
      const session = lerSessao()
      if (session === null) return
      session.entregarNevoaDoGrupo()
      broadcastNow()
    },

    seatSeedFor(tokenId) {
      const session = lerSessao()
      if (session === null) return null
      // Os mesmos assentos e o mesmo explorado que `saveTableNow`/`saveExplorationNow` gravariam, sem gravar.
      const held = heldTokenIds()
      // O fator não vai na mesa: só quem está na sala tem um (a lista sem mundo não mexe em nada).
      const dono = session.listPlayers().find((player) => player.tokenIds.includes(tokenId))
      return sementeDosAssentos(session.savedSeats(held), session.savedExploration(held), tokenId, dono === undefined ? null : dono.visionFactor)
    },

    revealPlanFor(sceneId, playerIds) {
      const session = lerSessao()
      if (session === null) return null
      const granted = session.revealPlanFor(sceneId, playerIds, world())
      if (granted > 0) broadcastNow()
      return granted
    },

    giveGroupView(playerId) {
      const session = lerSessao()
      if (session === null) return null
      const colleagues = session.giveGroupView(playerId, world())
      if (colleagues > 0) broadcastNow()
      return colleagues
    },

    shareMap(fromPlayerId, toPlayerId) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.shareMap(fromPlayerId, toPlayerId, world())
      if (result.mapShared === undefined) return false
      // O aviso primeiro, o trecho novo no snapshot logo atrás.
      void dispatch(result)
      broadcastNow()
      return true
    },

    giveRoomsMap(playerId, sceneId, roomIds) {
      const session = lerSessao()
      if (session === null) return 0
      const result = session.giveRoomsMap(playerId, sceneId, roomIds, world())
      if (result.mapRefused !== undefined) return result.mapRefused.reason
      if (result.mapGiven === undefined) return 0
      // O aviso primeiro, as Salas novas no snapshot logo atrás.
      void dispatch(result)
      broadcastNow()
      return result.mapGiven.roomIds.length
    },
  }
}
