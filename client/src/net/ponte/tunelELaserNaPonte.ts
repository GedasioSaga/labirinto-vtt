/**
 * O link público (túnel) e o laser do mestre: o estado do túnel (ocioso,
 * conectando, pronto, erro), a tentativa em curso e o evento do Rust, e o
 * laser que sai em lotes na janela de envio. Os métodos `startTunnel`,
 * `stopTunnel`, `tunnel`, `laserMove` e `laserOff` saem prontos em
 * `metodosDoTunelEDoLaser`. Saiu do `createHostBridge` (Fase 3).
 */
import type { RegionPoint } from '../../types/map'
import { LASER_MAX_POINTS_PER_MESSAGE, LASER_SEND_INTERVAL_MS } from '../../lib/laser'
import type { ToastSink } from '../avisosDaPonte'
import type { HostResult, HostSession, HostWorld } from '../hostSession'
import type { LaserMessage } from '../protocol'
import type { HostBridge, HostBridgeDeps, RoomInfo, TunnelState } from './tiposDaPonte'
import { parseTunnelEvent, parseTunnelLink } from './leitoresDaPonte'
import { errorText } from './textosDaPonte'

const TUNNEL_IDLE: TunnelState = { kind: 'idle' }

/**
 * O que o túnel e o laser leem da ponte. A sessão e a sala de agora (`let` do
 * `createHostBridge`) entram como `lerSessao` e `lerSalaAtual`; o estado do
 * túnel e do laser mora aqui.
 */
export interface ContextoDoTunelEDoLaser {
  deps: HostBridgeDeps
  toastSink: ToastSink
  reportError: (context: string, error: unknown) => void
  lerSessao: () => HostSession | null
  lerSalaAtual: () => RoomInfo | null
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
}

export function criarTunelELaserNaPonte(ctx: ContextoDoTunelEDoLaser) {
  const { deps, toastSink, reportError, lerSessao, lerSalaAtual, world, dispatch } = ctx

  let tunnelState: TunnelState = TUNNEL_IDLE
  let lastTunnelKey = JSON.stringify(TUNNEL_IDLE)
  let pendingTunnel: Promise<void> | null = null
  let tunnelAttemptSeq = 0
  /** Tentativa de `startTunnel` em curso; `null` depois de encerrar, fechar a sala ou terminar. */
  let activeTunnelAttempt: number | null = null
  /** Pontos do laser à espera da janela de envio. */
  let laserBuffer: RegionPoint[] = []
  let laserTimer: ReturnType<typeof setTimeout> | null = null
  /** Houve envio desde o último `off`: sem isso cada tecla solta viraria um `off` à toa. */
  let laserSent = false
  const sendLaser = (message: LaserMessage) => {
    const session = lerSessao()
    if (session === null) return
    // Só quem está na cena aberta: o mestre aponta no mapa que ele está vendo.
    void dispatch(session.laser(message, world()))
  }

  /** Throttle com borda de entrada: o primeiro ponto sai na hora, os seguintes esperam a janela e vão juntos. */
  const armLaserTimer = () => {
    laserTimer = setTimeout(() => {
      laserTimer = null
      if (laserBuffer.length === 0) return
      const points = laserBuffer
      laserBuffer = []
      sendLaser({ type: 'laser', points })
      armLaserTimer()
    }, LASER_SEND_INTERVAL_MS)
  }

  const resetLaser = () => {
    if (laserTimer !== null) clearTimeout(laserTimer)
    laserTimer = null
    laserBuffer = []
    laserSent = false
  }

  const setTunnel = (next: TunnelState) => {
    tunnelState = next
    const key = JSON.stringify(next)
    if (key === lastTunnelKey) return
    lastTunnelKey = key
    deps.onTunnelChange?.(next)
  }

  const onTunnel = (event: { payload: unknown }) => {
    const session = lerSessao()
    if (session === null) return
    const parsed = parseTunnelEvent(event.payload)
    if (parsed === null) return
    const starting = activeTunnelAttempt !== null
    const wasReady = tunnelState.kind === 'ready'
    switch (parsed.state) {
      case 'downloading':
        // Progresso atrasado depois de "Encerrar" não pode ressuscitar o estado.
        if (starting) setTunnel({ kind: 'downloading', progress: parsed.progress })
        return
      case 'connecting':
        if (starting) setTunnel({ kind: 'connecting' })
        return
      case 'ready':
        if (starting || wasReady) setTunnel({ kind: 'ready', url: parsed.url, qrSvg: parsed.qrSvg })
        return
      case 'error':
        if (!starting && !wasReady) return
        setTunnel({ kind: 'error', message: parsed.message })
        // Durante o start o toast sai da rejeição do invoke; aqui só o túnel que caiu depois de pronto.
        if (!starting) reportError('O link público caiu', parsed.message)
        return
      case 'closed':
        setTunnel(TUNNEL_IDLE)
        if (parsed.reason === 'exited' && wasReady) toastSink.push('error', 'O link público caiu: o cloudflared encerrou')
        return
    }
  }

  const runTunnel = async (attempt: number): Promise<void> => {
    try {
      const link = parseTunnelLink(await deps.invoke('net_start_tunnel'))
      if (attempt !== activeTunnelAttempt) return
      if (link === null) throw new Error('resposta inválida de net_start_tunnel')
      setTunnel({ kind: 'ready', ...link })
    } catch (error) {
      // Rejeição de tentativa já encerrada (ou sala fechada) é esperada, não é falha.
      if (attempt !== activeTunnelAttempt) return
      setTunnel({ kind: 'error', message: errorText(error) })
      reportError('Não foi possível tornar a mesa online pública', error)
    } finally {
      if (attempt === activeTunnelAttempt) activeTunnelAttempt = null
    }
  }

  const resetTunnel = () => {
    activeTunnelAttempt = null
    pendingTunnel = null
    setTunnel(TUNNEL_IDLE)
  }

  const metodosDoTunelEDoLaser: Pick<HostBridge, 'startTunnel' | 'stopTunnel' | 'tunnel' | 'laserMove' | 'laserOff'> = {
    startTunnel() {
      const currentRoom = lerSalaAtual()
      // Duplo clique: mesma promise, um túnel só.
      if (pendingTunnel !== null) return pendingTunnel
      if (currentRoom === null) {
        // Pede uma ação (abrir a sala) antes do gesto poder acontecer: aviso que
        // ensina, fica até o mestre dispensar (fronteira em `lib/erroQueEnsina.ts`).
        toastSink.push('instrucao', 'Abra a mesa online antes de torná-la pública')
        return Promise.resolve()
      }
      if (tunnelState.kind === 'ready') return Promise.resolve()
      tunnelAttemptSeq += 1
      const attempt = tunnelAttemptSeq
      activeTunnelAttempt = attempt
      // Retorno imediato ao clique; o Rust troca para "downloading" se precisar baixar.
      setTunnel({ kind: 'connecting' })
      const running = runTunnel(attempt)
      pendingTunnel = running
      void running.then(() => {
        if (pendingTunnel === running) pendingTunnel = null
      })
      return running
    },

    async stopTunnel() {
      resetTunnel()
      try {
        await deps.invoke('net_stop_tunnel')
      } catch (error) {
        reportError('Não foi possível encerrar o link público', error)
      }
    },

    tunnel() {
      return tunnelState
    },

    laserMove(x, y) {
      const session = lerSessao()
      if (session === null || !Number.isFinite(x) || !Number.isFinite(y)) return
      // Inteiro basta para o rastro e encurta o payload que sai 20 vezes por segundo.
      const point = { x: Math.round(x), y: Math.round(y) }
      if (laserTimer === null) {
        laserSent = true
        sendLaser({ type: 'laser', points: [point] })
        armLaserTimer()
        return
      }
      // Acima do teto sai o ponto mais antigo: o jogador descartaria o lote inteiro.
      if (laserBuffer.length >= LASER_MAX_POINTS_PER_MESSAGE) laserBuffer.shift()
      laserBuffer.push(point)
      laserSent = true
    },

    laserOff() {
      const session = lerSessao()
      if (session === null || !laserSent) return
      // O que ainda esperava a janela fica para trás: são menos de 50 ms de rastro que sumiria em 1 s.
      resetLaser()
      sendLaser({ type: 'laser', off: true })
    },
  }

  return { onTunnel, resetLaser, resetTunnel, metodosDoTunelEDoLaser }
}
