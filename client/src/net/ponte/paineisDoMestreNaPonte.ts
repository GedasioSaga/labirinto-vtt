/**
 * O que o mestre vê nos painéis, avisado só quando mudou: a lista de
 * jogadores (com as fichas guardadas) e os companheiros de cada um, quem vê
 * cada pino, as pistas lidas e as falas ditas, os segredos revelados e os
 * testes secretos. Cada aviso guarda a última chave mandada. Saiu do
 * `createHostBridge` (Fase 3).
 */
import type { StoredToken } from '../../lib/storedTokens'
import type { HostResult, HostSession, HostWorld, PlayerInfo } from '../hostSession'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O que os painéis leem da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDosPaineis {
  deps: HostBridgeDeps
  pruneWaitingJoinToasts: (players: readonly PlayerInfo[]) => void
  lerSessao: () => HostSession | null
  storedTokens: Map<string, StoredToken[]>
  world: () => HostWorld
  saveTableNow: () => void
  scheduleExplorationSave: () => void
  dispatch: (result: HostResult) => Promise<void>
  reconciliarSons: () => void
  reconciliarAquecimento: () => void
  reconciliarCutsceneDeVideo: () => void
  registrarNomesVistos: (nomes: readonly string[]) => void
  atualizarVolante: () => void
}

export function criarPaineisDoMestreNaPonte(ctx: ContextoDosPaineis) {
  const {
    deps,
    pruneWaitingJoinToasts,
    lerSessao,
    storedTokens,
    world,
    saveTableNow,
    scheduleExplorationSave,
    dispatch,
    reconciliarSons,
    reconciliarAquecimento,
    reconciliarCutsceneDeVideo,
    registrarNomesVistos,
    atualizarVolante,
  } = ctx

  let lastPlayersKey = '[]'
  let lastPinAudiencesKey = '{}'
  let lastTableScreens = 0
  let lastPinCluesKey = '{}'
  let lastSecretRevealsKey = '{}'
  let lastSecretChecksKey = '[]'

  /**
   * Companheiros na tela de cada jogador. Chamado a cada evento que pode mudar
   * quem está onde (entrar, cair, viajar, ser levado, ganhar ficha, mapa novo):
   * a sessão só devolve quem teve a lista mudada, então chamar a mais não
   * inunda o socket.
   */
  const sendPartyIfChanged = () => {
    const session = lerSessao()
    if (session === null) return
    void dispatch(session.partyUpdates(world()))
    // Os mesmos eventos mudam as fichas livres de quem está sem personagem
    // (alguém ganhou ficha, o mestre marcou "Ficha de jogador"): mesma regra do "só se mudou".
    void dispatch(session.seatOptionsUpdates(world()))
  }

  /** A lista da sessão com o que só a ponte sabe: as fichas guardadas de cada um. */
  const playerList = (): PlayerInfo[] => {
    const session = lerSessao()
    if (session === null) return []
    return session.listPlayers(world()).map((player) => {
      const stored = storedTokens.get(player.playerId)
      return stored === undefined ? player : { ...player, storedTokenNames: stored.map(({ token }) => token.name) }
    })
  }

  const notifyPlayersIfChanged = () => {
    const session = lerSessao()
    const screens = session?.tableScreens() ?? 0
    if (screens !== lastTableScreens) {
      lastTableScreens = screens
      deps.onTableScreensChange?.(screens)
    }
    sendPartyIfChanged()
    // SONS AO VIVO: antes do "nada mudou na lista" — a TV que entra não muda a lista de jogadores.
    reconciliarSons()
    // AQUECER PELA INTENÇÃO: quem acabou de entrar (jogador ou TV) recebe a abertura a aquecer.
    reconciliarAquecimento()
    // CUTSCENE EM VÍDEO: quem acabou de entrar (jogador ou TV) recebe o vídeo da exibição aberta.
    reconciliarCutsceneDeVideo()
    const list = playerList()
    pruneWaitingJoinToasts(list)
    const key = JSON.stringify(list)
    if (key === lastPlayersKey) return
    lastPlayersKey = key
    deps.onPlayersChange?.(list)
    // O VOLANTE: quem caiu, voltou, saiu por um instante ou perdeu a ficha muda quem dirige sem mudar mapa nenhum.
    atualizarVolante()
    registrarNomesVistos(list.map((player) => player.name))
    saveTableNow()
    // Ganhar ou perder assento muda quem vai no explorado gravado.
    scheduleExplorationSave()
  }

  const notifyPinAudiencesIfChanged = () => {
    const session = lerSessao()
    const audiences = session?.pinAudiences() ?? {}
    const key = JSON.stringify(audiences)
    if (key === lastPinAudiencesKey) return
    lastPinAudiencesKey = key
    deps.onPinAudiencesChange?.(audiences)
  }

  let lastLeiturasKey = '{}'
  let lastDitasKey = '{}'
  const notifyPinCluesIfChanged = () => {
    const session = lerSessao()
    // "!" CENÁRIO (P4): lendo/leu anda junto com o painel Pistas (as mesmas portas: o que sai e o que o jogador manda).
    const leituras = session?.leiturasDosCenarios() ?? {}
    const leiturasKey = JSON.stringify(leituras)
    if (leiturasKey !== lastLeiturasKey) {
      lastLeiturasKey = leiturasKey
      deps.onLeiturasDosCenariosChange?.(leituras)
    }
    const ditas = session?.falasDitas() ?? {}
    const ditasKey = JSON.stringify(ditas)
    if (ditasKey !== lastDitasKey) {
      lastDitasKey = ditasKey
      deps.onFalasDitasChange?.(ditas)
    }
    const clues = session?.pinClues() ?? {}
    const key = JSON.stringify(clues)
    if (key === lastPinCluesKey) return
    lastPinCluesKey = key
    deps.onPinCluesChange?.(clues)
  }

  const notifySecretRevealsIfChanged = () => {
    const session = lerSessao()
    const reveals = session?.secretReveals() ?? {}
    const key = JSON.stringify(reveals)
    if (key === lastSecretRevealsKey) return
    lastSecretRevealsKey = key
    deps.onSecretRevealsChange?.(reveals)
  }

  const notifySecretChecksIfChanged = () => {
    const session = lerSessao()
    const checks = session?.secretChecks() ?? []
    const key = JSON.stringify(checks)
    if (key === lastSecretChecksKey) return
    lastSecretChecksKey = key
    deps.onSecretChecksChange?.(checks)
  }

  return {
    notifyPlayersIfChanged,
    notifyPinCluesIfChanged,
    sendPartyIfChanged,
    notifyPinAudiencesIfChanged,
    notifySecretChecksIfChanged,
    notifySecretRevealsIfChanged,
    playerList,
  }
}
