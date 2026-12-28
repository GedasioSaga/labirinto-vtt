import { useRef, type JSX, type PointerEvent } from 'react'
import { FORCA_MAXIMA } from '../../../regras/cassino/pachinko/maquina'
import { emPorCento, LUGAR_DA_MANOPLA } from './CorpoDoPachinko'

/**
 * A MANOPLA: segurar lança as bolas, e arrastar para a direita ou para cima puxa mais a mola. Soltar para de lançar. As setas e a
 * barra de espaço são da tela inteira (`PachinkoNaMesa.tsx`), e valem com o foco aqui também.
 */

/** Quantos pixels de arrasto valem um ponto de força: dá para acertar um só. */
const PIXELS_POR_PONTO = 2.4
/** Da mola solta à mola toda, em graus. */
const VOLTA = { de: -130, ate: 130 } as const
const RISCOS = Array.from({ length: 11 }, (_, i) => VOLTA.de + ((VOLTA.ate - VOLTA.de) * i) / 10)
const { x, y, r } = LUGAR_DA_MANOPLA
const NO_CORPO = emPorCento(x - r, y - r, 2 * r, 2 * r)

export const limitarForca = (forca: number): number => Math.min(FORCA_MAXIMA, Math.max(0, Math.round(forca)))

interface ManoplaProps {
  forca: number
  lancando: boolean
  desligada: boolean
  aoMudar: (forca: number) => void
  aoSegurar: (segurando: boolean) => void
}

export function Manopla({ forca, lancando, desligada, aoMudar, aoSegurar }: ManoplaProps): JSX.Element {
  const dedo = useRef<{ id: number; x: number; y: number; forca: number } | null>(null)

  const pegar = (e: PointerEvent<HTMLDivElement>): void => {
    // Outro dedo no meio do arrasto não toma a manopla.
    if (desligada || e.button !== 0 || dedo.current !== null) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY, forca }
    aoSegurar(true)
  }
  const arrastar = (e: PointerEvent<HTMLDivElement>): void => {
    const pegou = dedo.current
    if (pegou?.id !== e.pointerId) return
    const puxou = pegou.forca + (e.clientX - pegou.x - (e.clientY - pegou.y)) / PIXELS_POR_PONTO
    const nova = limitarForca(puxou)
    // Passou do fim: a volta começa daqui, e não de onde o dedo foi parar.
    if (puxou < 0 || puxou > FORCA_MAXIMA) dedo.current = { ...pegou, x: e.clientX, y: e.clientY, forca: nova }
    if (nova !== forca) aoMudar(nova)
  }
  const soltar = (e: PointerEvent<HTMLDivElement>): void => {
    if (dedo.current?.id !== e.pointerId) return
    dedo.current = null
    aoSegurar(false)
  }

  const giro = VOLTA.de + ((VOLTA.ate - VOLTA.de) * forca) / FORCA_MAXIMA
  return (
    <div
      className="pk-manopla" style={NO_CORPO} data-lancando={lancando || undefined} tabIndex={0} role="slider" aria-label="Força da manopla" aria-disabled={desligada || undefined}
      aria-valuemin={0} aria-valuemax={FORCA_MAXIMA} aria-valuenow={forca} aria-valuetext={lancando ? `${forca}, lançando` : String(forca)}
      onPointerDown={pegar} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        {RISCOS.map((graus, i) => <path key={graus} d={i % 5 === 0 ? 'M0-48V-40' : 'M0-47V-42'} transform={`rotate(${graus})`} stroke={(i / 10) * FORCA_MAXIMA <= forca ? '#fff1c0' : '#4a5157'} strokeWidth="2.6" strokeLinecap="round" />)}
        <g className="pk-manopla__roda" transform={`rotate(${giro})`}>
          <circle r="37" fill="#23282d" />
          {[0, 120, 240].map((graus) => <path key={graus} d="M-9-31C-7-40 7-40 9-31L6-18H-6Z" transform={`rotate(${graus})`} fill="#3d454c" />)}
          <path d="M0-37V-26" stroke="#ff8fbd" strokeWidth="4.5" strokeLinecap="round" />
        </g>
        <circle r="22" fill="#d3d6d8" />
        <circle r="22" fill="none" stroke="#84898d" strokeWidth="2" />
        <text y="8" textAnchor="middle" fontSize="23" fontWeight="800" fill="#23282d">{forca}</text>
      </svg>
    </div>
  )
}
