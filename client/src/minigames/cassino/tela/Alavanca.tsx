import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, type JSX, type PointerEvent, type Ref } from 'react'
import { alavancaVoltando, CURSO_DA_ALAVANCA_PX, PUXOU, puxadaDoDedo } from '../movimento'

/**
 * A ALAVANCA DO ANTIGO: segura a bola e puxa. O braço segue a mão, a catraca estala, e os rolos arrancam quando ele chega ao
 * fundo; soltou antes, volta sem gastar. Um toque sem arrastar puxa sozinho, e o teclado também.
 */

export interface MaoNaAlavanca {
  /** Puxa sozinha (tecla). A puxada já vale na hora: o braço só acompanha. */
  puxar(): void
}

interface AlavancaProps {
  ref?: Ref<MaoNaAlavanca>
  rotulo: string
  calmo: boolean
  /** O braço chegou ao fundo. */
  aoPuxar(): void
  aoDente(): void
  aoTocar(): void
}

/** Do braço em pé ao braço embaixo, em radianos: passa pela frente, na direção de quem puxa. */
const VOLTA_DO_BRACO = 2.35
const COMPRIDO = 158
const PIVO = { x: 34, y: 206 }
const DENTES = 8
/** Menos que isto é toque, não arrasto. */
const FOLGA_PX = 6
const DESCE_SOZINHA_MS = 190
const VOLTA_MS = 700

export function Alavanca({ ref, rotulo, calmo, aoPuxar, aoDente, aoTocar }: AlavancaProps): JSX.Element {
  const haste = useRef<SVGLineElement>(null)
  const brilho = useRef<SVGLineElement>(null)
  const bola = useRef<SVGGElement>(null)
  const quadro = useRef(0)
  const estado = useRef({ puxada: 0, dente: 0, disparou: false, y0: 0, desde: 0, segurando: false })
  const avisos = useRef({ aoPuxar, aoDente })
  useLayoutEffect(() => {
    avisos.current = { aoPuxar, aoDente }
  })

  const pintar = useCallback((puxada: number) => {
    const s = estado.current
    s.puxada = puxada
    const angulo = puxada * VOLTA_DO_BRACO
    const x = PIVO.x + 34
    const y = PIVO.y - COMPRIDO * Math.cos(angulo)
    // Chegando perto de quem olha, a bola cresce.
    const perto = 1 + 0.3 * Math.max(0, Math.sin(angulo))
    for (const linha of [haste.current, brilho.current]) {
      linha?.setAttribute('x2', x.toFixed(1))
      linha?.setAttribute('y2', y.toFixed(1))
    }
    bola.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${perto.toFixed(3)})`)
    const dente = Math.floor(Math.max(0, puxada) * DENTES)
    if (dente > s.dente && s.segurando) avisos.current.aoDente()
    s.dente = dente
  }, [])

  const animar = useCallback(
    (dura: number, em: (s: number) => number, depois?: () => void) => {
      cancelAnimationFrame(quadro.current)
      let comeco = 0
      const passo = (agora: number) => {
        if (comeco === 0) comeco = agora
        const s = agora - comeco
        pintar(em(Math.min(s, dura)))
        if (s < dura) quadro.current = requestAnimationFrame(passo)
        else depois?.()
      }
      quadro.current = requestAnimationFrame(passo)
    },
    [pintar],
  )

  const voltar = useCallback(() => {
    const de = estado.current.puxada
    if (calmo) pintar(0)
    else animar(VOLTA_MS, (ms) => (ms >= VOLTA_MS ? 0 : alavancaVoltando(de, ms / 1000)))
  }, [animar, calmo, pintar])

  const sozinha = useCallback(
    (jaValeu: boolean) => {
      if (jaValeu) avisos.current.aoPuxar()
      const bateu = () => {
        if (!jaValeu) avisos.current.aoPuxar()
        voltar()
      }
      if (calmo) bateu()
      else animar(DESCE_SOZINHA_MS, (ms) => 1 - Math.pow(1 - ms / DESCE_SOZINHA_MS, 2), bateu)
    },
    [animar, calmo, voltar],
  )
  useImperativeHandle(ref, () => ({ puxar: () => sozinha(true) }), [sozinha])
  useEffect(() => () => cancelAnimationFrame(quadro.current), [])
  useLayoutEffect(() => pintar(0), [pintar])

  const disparar = () => {
    if (estado.current.disparou) return
    estado.current.disparou = true
    avisos.current.aoPuxar()
  }
  const segurar = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || estado.current.segurando) return
    aoTocar()
    cancelAnimationFrame(quadro.current)
    e.currentTarget.setPointerCapture(e.pointerId)
    // Pega onde ela está: agarrada no meio da volta, segue dali, sem pular para cima.
    const noDedo = Math.min(1, Math.max(0, estado.current.puxada)) * CURSO_DA_ALAVANCA_PX
    estado.current = { ...estado.current, y0: e.clientY - noDedo, desde: e.clientY, segurando: true, disparou: false }
  }
  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    if (!estado.current.segurando) return
    const puxada = puxadaDoDedo(e.clientY - estado.current.y0)
    pintar(puxada)
    if (puxada >= 0.96) disparar()
  }
  const soltar = (e: PointerEvent<HTMLButtonElement>) => {
    const s = estado.current
    if (!s.segurando) return
    s.segurando = false
    if (Math.abs(e.clientY - s.desde) < FOLGA_PX && !s.disparou) {
      sozinha(false)
      return
    }
    if (s.puxada >= PUXOU) disparar()
    voltar()
  }
  const largar = () => {
    estado.current.segurando = false
    voltar()
  }

  return (
    <button
      type="button"
      className="cas-alavanca"
      aria-label={rotulo}
      onPointerDown={segurar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={largar}
      onClick={(e) => {
        // O mouse já puxou pelo arrasto; aqui só chega o clique sem ponteiro (Enter, Espaço, leitor de tela).
        if (e.detail === 0) sozinha(true)
      }}
    >
      <svg viewBox="0 0 120 420" aria-hidden="true">
        <line ref={haste} x1={PIVO.x} y1={PIVO.y} stroke="#565b5f" strokeWidth="19" strokeLinecap="round" />
        <line ref={brilho} x1={PIVO.x} y1={PIVO.y} stroke="#c3c8cb" strokeWidth="10" strokeLinecap="round" />
        <circle cx={PIVO.x} cy={PIVO.y} r="21" fill="#cf972c" stroke="#6b4a10" strokeWidth="4" />
        <circle cx={PIVO.x} cy={PIVO.y} r="8" fill="#7c5412" />
        <g ref={bola}>
          <circle r="29" fill="#c3272f" stroke="#6f121a" strokeWidth="4" />
          <path d="M-17-8A20 20 0 0 1-3-20" fill="none" stroke="#ffb0a8" strokeWidth="6" strokeLinecap="round" />
        </g>
      </svg>
    </button>
  )
}
