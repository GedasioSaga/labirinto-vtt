/**
 * A conexão que cai no mapa do mestre: o `close` do Rust (`net:peer`), a
 * varredura de quem ficou mudo (`HOST_STALE_AFTER_MS`; a aba de lado tem
 * `HOST_AWAY_STALE_AFTER_MS`, a que liga o motor de um minigame tem
 * `HOST_MOTOR_STALE_AFTER_MS`, e a trava do próprio mestre é descontada) e o que
 * a queda leva junto (os minijogos, a tela no espelho, os pedidos na Caixa).
 * Os relógios da varredura e do repasse do fogo moram aqui.
 * Saiu do `createHostBridge` (Fase 3).
 */
import { isRecord } from '../../lib/fio/validar'
import type { DancaDesfechoSinal } from '../dancaNoHost'
import type { HostResult, HostSession } from '../hostSession'
import { FOGO_REPASSE_MS } from '../protocoloDoFogo'
import { parseClientId } from './leitoresDaPonte'
import { HOST_AWAY_STALE_AFTER_MS, HOST_MOTOR_MUDA_MS, HOST_MOTOR_STALE_AFTER_MS, HOST_STALE_AFTER_MS, HOST_STALL_MS, LIVENESS_SWEEP_MS } from './limitesDaPonte'
import type { ToastSink } from '../avisosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/**
 * O que a vigia das conexões lê da ponte. A sessão (`let` do
 * `createHostBridge`) entra como `lerSessao`; o que a queda leva junto entra
 * pronto, de cada módulo dono.
 */
export interface ContextoDaVigiaDasConexoes {
  deps: HostBridgeDeps
  now: () => number
  lerSessao: () => HostSession | null
  accountJoinsInFlight: Set<string>
  lastHeard: Map<string, number>
  awayClients: Set<string>
  motorLigando: Set<string>
  toastSink: ToastSink
  gzipClients: Set<string>
  esquecerConexaoDosSons: (clientId: string) => void
  tirarDasLargadas: (clientId: string) => void
  dispatch: (result: HostResult) => Promise<void>
  entregarPremioDaDanca: (result: HostResult) => HostResult
  aplicarDesfechoDaDanca: (sinal: DancaDesfechoSinal) => void
  notifyDancaIfChanged: () => void
  notifyFogoIfChanged: () => void
  notifyBolhaIfChanged: () => void
  notifyAlavancaIfChanged: () => void
  notifyPescaIfChanged: () => void
  notifyTiroIfChanged: () => void
  notifyJogosDeMesaIfChanged: () => void
  notifyPuzzlesIfChanged: () => void
  forgetScreen: (clientId: string) => void
  scheduleDropAnnounce: (playerId: string, name: string) => void
  pruneTravelToasts: () => void
  pruneCallToasts: () => void
  pruneReturnToasts: () => void
  pruneActionToasts: () => void
  notifyPlayersIfChanged: () => void
  repassarFogo: () => void
  pararRepasseDaAlavanca: () => void
}

export function criarVigiaDasConexoesNaPonte(ctx: ContextoDaVigiaDasConexoes) {
  const {
    deps,
    now,
    lerSessao,
    accountJoinsInFlight,
    lastHeard,
    awayClients,
    motorLigando,
    toastSink,
    gzipClients,
    esquecerConexaoDosSons,
    tirarDasLargadas,
    dispatch,
    entregarPremioDaDanca,
    aplicarDesfechoDaDanca,
    notifyDancaIfChanged,
    notifyFogoIfChanged,
    notifyBolhaIfChanged,
    notifyAlavancaIfChanged,
    notifyPescaIfChanged,
    notifyTiroIfChanged,
    notifyJogosDeMesaIfChanged,
    notifyPuzzlesIfChanged,
    forgetScreen,
    scheduleDropAnnounce,
    pruneTravelToasts,
    pruneCallToasts,
    pruneReturnToasts,
    pruneActionToasts,
    notifyPlayersIfChanged,
    repassarFogo,
    pararRepasseDaAlavanca,
  } = ctx
  let livenessTimer: ReturnType<typeof setInterval> | null = null
  /** Hora da última `sweepSilent`; `null` = a varredura ainda não rodou desde que ligou (EU É QUE TRAVEI). */
  let lastSweepAt: number | null = null
  /** FOGO: o repasse das entradas a cada `FOGO_REPASSE_MS`, com a sala aberta. */
  let repasseDoFogo: ReturnType<typeof setInterval> | null = null
  /** O aviso "não responde" de quem ficou muda com o motor ligando, por conexão. */
  const avisosDeMuda = new Map<string, string>()

  /** Ela respondeu, caiu ou a sala fechou: o aviso sai da tela. */
  const tirarAvisoDeMuda = (clientId: string) => {
    const aviso = avisosDeMuda.get(clientId)
    if (aviso === undefined) return
    avisosDeMuda.delete(clientId)
    toastSink.dismiss(aviso)
  }

  /** Muda com o motor ligando: pode ser o jogo abrindo num computador lento, pode ser a rede. O mestre sabe, e ela segue no jogo. */
  const avisarMuda = (clientId: string, nome: string) => {
    if (avisosDeMuda.has(clientId)) return
    avisosDeMuda.set(clientId, toastSink.push('info', `${nome} não responde há ${Math.round(HOST_MOTOR_MUDA_MS / 1000)} s. O jogo ainda pode estar abrindo por lá.`, HOST_MOTOR_STALE_AFTER_MS))
  }

  /**
   * A conexão `clientId` caiu — pelo `close` do Rust ou pela varredura de quem
   * ficou mudo. `at`: quando se ouviu dela por último (ausente = agora).
   */
  const dropClient = (clientId: string, at?: number) => {
    const session = lerSessao()
    if (session === null) return
    // CONTAS: a conferência que ainda estava no ar não responde a ninguém (`entrarComConta`).
    accountJoinsInFlight.delete(clientId)
    lastHeard.delete(clientId)
    awayClients.delete(clientId)
    motorLigando.delete(clientId)
    tirarAvisoDeMuda(clientId)
    gzipClients.delete(clientId)
    esquecerConexaoDosSons(clientId)
    tirarDasLargadas(clientId)
    // Conexão que nunca entrou (código errado) — ou que a varredura já deu
    // como caída — não acha jogador: não há quem avisar de novo.
    const dropped = session.listPlayers().find((p) => p.clientId === clientId)
    // DANÇA: quem dançava saiu; os colegas leem o estado novo e, se era o último, sai o desfecho.
    const result = entregarPremioDaDanca(session.disconnect(clientId, at))
    void dispatch(result)
    // COMPARTILHAR COM O MESTRE: a medida de quem caiu some da tela do mestre.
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
    forgetScreen(clientId)
    if (dropped !== undefined) scheduleDropAnnounce(dropped.playerId, dropped.name)
    // CONEXÃO: o número de quem caiu some da tela do mestre.
    if (dropped !== undefined) deps.onConexaoDoJogador?.(dropped.playerId, null)
    pruneTravelToasts()
    pruneCallToasts()
    pruneReturnToasts()
    pruneActionToasts()
    notifyPlayersIfChanged()
  }

  const onPeer = (event: { payload: unknown }) => {
    if (lerSessao() === null || !isRecord(event.payload)) return
    const clientId = parseClientId(event.payload.clientId)
    if (clientId === null || event.payload.event !== 'disconnected') return
    dropClient(clientId)
  }

  /**
   * Quem está na sala e passou de `HOST_STALE_AFTER_MS` sem mandar nada caiu,
   * mesmo sem o `close` chegar (Wi-Fi que some sem FIN); a aba em segundo
   * plano tem `HOST_AWAY_STALE_AFTER_MS`, e a que liga o motor de um minigame,
   * `HOST_MOTOR_STALE_AFTER_MS`, com um aviso ao mestre antes. O socket zumbi é
   * derrubado no Rust: se ele ressuscitar, o cliente vê o `close` e volta pelo
   * resume, em vez de falar com uma sala que já não o conhece.
   */
  const sweepSilent = () => {
    const session = lerSessao()
    if (session === null) return
    const at = now()
    const gap = lastSweepAt === null ? 0 : at - lastSweepAt
    lastSweepAt = at
    // EU É QUE TRAVEI: o que os jogadores mandaram enquanto o mestre estava parado ainda está na fila do evento,
    // sem passar por `onMessage`; o silêncio é daqui, não deles. Os prazos andam o tempo parado e ninguém cai
    // nesta volta (antes, 5 s de trava derrubavam a sala inteira e os pedidos pendentes sumiam).
    if (gap > HOST_STALL_MS) {
      const parado = gap - LIVENESS_SWEEP_MS
      for (const [clientId, heard] of lastHeard) lastHeard.set(clientId, heard + parado)
      return
    }
    for (const player of session.listPlayers()) {
      const clientId = player.clientId
      if (clientId === null) continue
      const heard = lastHeard.get(clientId)
      if (heard === undefined) {
        // Entrou por um caminho que não passou por `onMessage`: o prazo começa agora.
        lastHeard.set(clientId, at)
        continue
      }
      const ligandoOMotor = motorLigando.has(clientId)
      if (ligandoOMotor && at - heard >= HOST_MOTOR_MUDA_MS) avisarMuda(clientId, player.name)
      else tirarAvisoDeMuda(clientId)
      const deadline = ligandoOMotor ? HOST_MOTOR_STALE_AFTER_MS : awayClients.has(clientId) ? HOST_AWAY_STALE_AFTER_MS : HOST_STALE_AFTER_MS
      if (at - heard < deadline) continue
      dropClient(clientId, heard)
      deps.invoke('net_kick', { clientId }).catch(() => {
        // Já fechada no Rust (o `close` chegou junto): era o que se queria.
      })
    }
  }

  const stopLivenessSweep = () => {
    if (livenessTimer !== null) clearInterval(livenessTimer)
    livenessTimer = null
    if (repasseDoFogo !== null) clearInterval(repasseDoFogo)
    repasseDoFogo = null
    pararRepasseDaAlavanca()
    lastHeard.clear()
    awayClients.clear()
    motorLigando.clear()
    for (const clientId of [...avisosDeMuda.keys()]) tirarAvisoDeMuda(clientId)
    lastSweepAt = null
  }

  /** A sala abriu: a varredura dos mudos e o repasse do fogo recomeçam do zero. */
  const ligarVarredura = () => {
    stopLivenessSweep()
    livenessTimer = setInterval(sweepSilent, LIVENESS_SWEEP_MS)
    repasseDoFogo = setInterval(repassarFogo, FOGO_REPASSE_MS)
  }

  return { onPeer, stopLivenessSweep, ligarVarredura }
}
