/**
 * Os métodos do mestre sobre as fichas e os jogadores: dar e tirar a ficha, o empréstimo, o
 * `kick`, guardar as fichas, dispensar e passar o jogador, a lista de jogadores, o raio de
 * cada ficha, quantos estão conectados, a tela de cada um e quem vê cada ficha. Saiu do
 * `createHostBridge` (Fase 3).
 */
import { NO_OWNER_RADII } from '../../lib/imposedOccupancy'
import type { StoredToken } from '../../lib/storedTokens'
import type { ToastSink } from '../avisosDaPonte'
import type { DancaDesfechoSinal } from '../dancaNoHost'
import { ownTokenIdsOf, type HostResult, type HostSession, type HostWorld, type PartesDoBroadcast, type PlayerInfo } from '../hostSession'
import type { PlayerScreens } from '../playerScreens'
import type { HostBridge, HostBridgeDeps } from './tiposDaPonte'

/**
 * O que os métodos das fichas leem da ponte. A sessão (`let` do `createHostBridge`) entra
 * como `lerSessao`.
 */
export interface ContextoDasFichas {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  screens: PlayerScreens
  screenWatchers: Set<() => void>
  storedTokens: Map<string, StoredToken[]>
  world: () => HostWorld
  playerList: () => PlayerInfo[]
  notifyPlayersIfChanged: () => void
  notifyPinAudiencesIfChanged: () => void
  notifyPinCluesIfChanged: () => void
  notifySecretRevealsIfChanged: () => void
  notifyDancaIfChanged: () => void
  notifyPuzzlesIfChanged: () => void
  notifyPescaIfChanged: () => void
  notifyFogoIfChanged: () => void
  notifyBolhaIfChanged: () => void
  notifyTiroIfChanged: () => void
  notifyJogosDeMesaIfChanged: () => void
  entregarPremioDaDanca: (result: HostResult) => HostResult
  aplicarDesfechoDaDanca: (sinal: DancaDesfechoSinal) => void
  notifyAlavancaIfChanged: () => void
  notifySecretChecksIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  forgetScreen: (clientId: string) => void
  sendThenKick: (result: HostResult, clientId: string) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  armLoanTimer: () => void
  pruneTravelToasts: () => void
  pruneCallToasts: () => void
  pruneActionToasts: () => void
  restoreStoredOf: (playerId: string, newOwner: string | null) => string[]
  pruneReturnToasts: () => void
}

export function criarMetodosDasFichasNaPonte(ctx: ContextoDasFichas): Pick<HostBridge, 'assignToken' | 'unassignToken' | 'lendToken' | 'kick' | 'storeTokens' | 'lendTokens' | 'endLoans' | 'storedTokens' | 'dismissPlayer' | 'handOverPlayer' | 'players' | 'tokenVisionRadii' | 'vistoPelosJogadores' | 'connectedPlayerCount' | 'playerScreen' | 'watchPlayerScreens' | 'tokenSeenBy'> {
  const {
    deps,
    toastSink,
    lerSessao,
    screens,
    screenWatchers,
    storedTokens,
    world,
    playerList,
    notifyPlayersIfChanged,
    notifyPinAudiencesIfChanged,
    notifyPinCluesIfChanged,
    notifySecretRevealsIfChanged,
    notifyDancaIfChanged,
    notifyPuzzlesIfChanged,
    notifyPescaIfChanged,
    notifyFogoIfChanged,
    notifyBolhaIfChanged,
    notifyTiroIfChanged,
    notifyJogosDeMesaIfChanged,
    entregarPremioDaDanca,
    aplicarDesfechoDaDanca,
    notifyAlavancaIfChanged,
    notifySecretChecksIfChanged,
    dispatch,
    forgetScreen,
    sendThenKick,
    broadcastNow,
    armLoanTimer,
    pruneTravelToasts,
    pruneCallToasts,
    pruneActionToasts,
    restoreStoredOf,
    pruneReturnToasts,
  } = ctx
  return {
    assignToken(playerId, tokenId) {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.assignToken(playerId, tokenId))
      broadcastNow()
      notifyPlayersIfChanged()
      // Atribuir por cima de um empréstimo desfaz o acordo: o despertador muda junto.
      armLoanTimer()
      // Ficha dada pelo painel: o pedido de ficha de quem a ganhou (ou de quem pedia esta) sai da caixa.
      pruneTravelToasts()
    },

    unassignToken(playerId, tokenId) {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.unassignToken(playerId, tokenId))
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    },

    lendToken(playerId, tokenId, terms) {
      const session = lerSessao()
      if (session === null) return
      void dispatch(session.lendToken(playerId, tokenId, terms))
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    },

    async kick(clientId) {
      const session = lerSessao()
      if (session === null) return
      const result = entregarPremioDaDanca(session.kick(clientId))
      if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
      if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
      notifyDancaIfChanged()
      notifyFogoIfChanged()
      notifyBolhaIfChanged()
      notifyAlavancaIfChanged()
      notifyPescaIfChanged()
      notifyTiroIfChanged()
      notifyJogosDeMesaIfChanged()
      notifyPuzzlesIfChanged()
      // O expulso devolve o ajudante: o prazo dele não acorda mais ninguém.
      armLoanTimer()
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      pruneActionToasts()
      notifyPlayersIfChanged()
      notifyPinAudiencesIfChanged()
      notifyPinCluesIfChanged()
      notifySecretRevealsIfChanged()
      notifySecretChecksIfChanged()
      await sendThenKick(result, clientId)
      // O `kicked` já apagou a tela; sem ele (jogador já fora da sessão) apaga aqui.
      forgetScreen(clientId)
    },

    storeTokens(playerId) {
      const session = lerSessao()
      if (session === null || deps.removeToken === undefined || deps.restoreToken === undefined) return false
      const player = session.listPlayers().find((p) => p.playerId === playerId)
      // Emprestada, a ficha está em jogo com outro: guardar a tiraria do mapa debaixo dele.
      if (player === undefined || player.connected || player.lentTo !== undefined) return false
      // A emprestada fica: é do dono, e guardá-la no nome de quem a joga a tiraria do dono para sempre.
      const own = ownTokenIdsOf(player)
      if (own.length === 0) return false
      const current = world()
      const stored = [...(storedTokens.get(playerId) ?? [])]
      for (const scene of [current.open, ...current.background]) {
        // Ausente = a cena aberta (convenção de `applyMove`); cena de fundo sempre tem id.
        const where = scene === current.open ? undefined : scene.sceneId
        if (where === null) continue
        for (const token of scene.map.tokens) {
          if (!own.includes(token.id)) continue
          stored.push({ token, sceneId: scene.sceneId })
          // Sem dono enquanto guardada: a ficha não está em mapa nenhum. Ele está fora: não há a quem avisar.
          session.unassignToken(playerId, token.id)
          deps.removeToken(token.id, where)
        }
      }
      if (stored.length === 0) return false
      storedTokens.set(playerId, stored)
      const names = stored.map(({ token }) => token.name).join(', ')
      toastSink.push('info', `Ficha guardada: ${names}. Volta ao mapa quando ${player.name} voltar.`)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    lendTokens(ownerId, borrowerId) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.lendTokens(ownerId, borrowerId, world())
      if (result.lent.length === 0) {
        toastSink.push('error', 'Não deu para emprestar: só a ficha de quem está fora, para quem está conectado e na mesma cena dela.')
        return false
      }
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    endLoans(ownerId) {
      const session = lerSessao()
      if (session === null) return false
      const result = session.endLoans(ownerId)
      if (result.loansReturned === undefined) return false
      void dispatch(result)
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    storedTokens() {
      return [...storedTokens.values()].flatMap((stored) => stored.map((entry) => ({ ...entry })))
    },

    dismissPlayer(playerId) {
      const session = lerSessao()
      if (session === null) return false
      const player = session.listPlayers().find((p) => p.playerId === playerId)
      if (player === undefined || player.connected) return false
      // Guardar nunca apaga ficha: quem é dispensado deixa a ficha no mapa, sem dono.
      const restored = restoreStoredOf(playerId, null)
      session.dismissPlayer(playerId)
      if (restored.length > 0) toastSink.push('info', `De volta ao mapa, sem dono: ${restored.join(', ')}.`)
      // A sessão esqueceu tudo dele, pedidos incluídos (a ação no ponto sobrevive à
      // queda): a linha que sobrasse na Caixa seria um "Nada aqui" que não chega a ninguém.
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    handOverPlayer(playerId, heirId) {
      const session = lerSessao()
      if (session === null) return false
      const list = session.listPlayers()
      const player = list.find((p) => p.playerId === playerId)
      const heir = list.find((p) => p.playerId === heirId)
      if (player === undefined || heir === undefined || player.connected) return false
      const result = session.handOverPlayer(playerId, heirId)
      if (result === null) return false
      void dispatch(result)
      // A ficha guardada volta ao mapa já de quem recebeu: guardar nunca apaga ficha.
      const restored = restoreStoredOf(playerId, heirId)
      const current = world()
      const tokensById = new Map([current.open, ...current.background].flatMap((scene) => scene.map.tokens).map((token) => [token.id, token.name]))
      const names = [...result.handedTokens.flatMap((tokenId) => tokensById.get(tokenId) ?? []), ...restored]
      const text = names.length > 0 ? `Fichas e mapa de ${player.name} passaram a ${heir.name}: ${names.join(', ')}.` : `O mapa de ${player.name} passou a ${heir.name}.`
      toastSink.push('info', text)
      // Como no Dispensar: o que sobrasse dele na Caixa não chegaria a ninguém.
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      broadcastNow()
      notifyPlayersIfChanged()
      return true
    },

    players() {
      return playerList()
    },

    tokenVisionRadii(map) {
      const session = lerSessao()
      return session === null ? NO_OWNER_RADII : session.tokenVisionRadii(map)
    },

    vistoPelosJogadores(map) {
      return lerSessao()?.vistoPelosJogadores(map) ?? null
    },

    connectedPlayerCount() {
      const session = lerSessao()
      if (session === null) return 0
      return session.listPlayers(world()).filter((player) => player.connected).length
    },

    playerScreen(playerId) {
      const session = lerSessao()
      if (session === null) return null
      // Sem mundo: só o `clientId` interessa, e isto roda a cada tela nova que sai.
      const clientId = session.listPlayers().find((player) => player.playerId === playerId)?.clientId ?? null
      return clientId === null ? null : screens.get(clientId)
    },

    watchPlayerScreens(listener) {
      screenWatchers.add(listener)
      return () => {
        screenWatchers.delete(listener)
      }
    },

    tokenSeenBy(tokenId) {
      const session = lerSessao()
      if (session === null) return null
      // Sem mundo, como `playerScreen`: roda a cada recorte novo enquanto o painel está aberto.
      const players = session.listPlayers()
      if (players.some((player) => player.tokenIds.includes(tokenId))) return null
      // A tela precisa ser do MAPA ABERTO: tela de outra cena não diz nada sobre esta ficha.
      const openMapId = deps.getMap().id
      return players.flatMap((player) => {
        const screen = player.clientId === null ? null : screens.get(player.clientId)
        if (screen === null || screen.kind !== 'map' || screen.map.id !== openMapId) return []
        return screen.map.tokens.some((token) => token.id === tokenId) ? [player.name] : []
      })
    },
  }
}
