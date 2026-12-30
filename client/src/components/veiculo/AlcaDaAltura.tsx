import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { meiaCaixaDoCorpo, type FichaComCorpo } from '../../regras/veiculo/corpo'
import { NOMES_DOS_NIVEIS, ROTULO_DO_NIVEL, type NivelDoVoo } from '../../regras/veiculo/noAr'
import './alcaDaAltura.css'

/** A altura de cada parada, em px: a mesma do CSS (`.lb-alca-altura__parada`). */
const PARADA = 44
const ULTIMA = NOMES_DOS_NIVEIS.length - 1
/** De cima para baixo, como no céu. */
const DE_CIMA = [...NOMES_DOS_NIVEIS].reverse()
/** Entre o casco e a alça, em px de tela. */
const FOLGA = 14

const preso = (fracao: number): number => Math.min(ULTIMA, Math.max(0, fracao))

/** A tecla que muda a altura, e para qual parada; `null` = não é daqui. */
function paradaDaTecla(tecla: string, agora: number): number | null {
  if (tecla === 'ArrowUp' || tecla === 'ArrowRight' || tecla === 'PageUp') return preso(agora + 1)
  if (tecla === 'ArrowDown' || tecla === 'ArrowLeft' || tecla === 'PageDown') return preso(agora - 1)
  if (tecla === 'Home') return 0
  return tecla === 'End' ? ULTIMA : null
}

export interface AlcaDaAlturaProps {
  /** O canvas do mapa (com `data-camera`). */
  readonly seletorDoMapa: string
  readonly veiculo: FichaComCorpo
  readonly grid: number
  readonly agora: NivelDoVoo
  readonly mudar: (nivel: NivelDoVoo) => void
  /** O que há embaixo dele e vale dizer antes de pousar; `null` = nada. */
  readonly aviso: string | null
  /** Por que ele não sai do chão, dito ao lado da alça; `null` = ele voa. */
  readonly noChao: string | null
}

/**
 * A ALÇA DA ALTURA (30/12/2026): três paradas ao lado do que voa e está escolhido, presas ao mapa pela câmera que ele publica (`data-camera`).
 * Arrasta com o pino seguindo o dedo, clica na parada, ou anda com as setas; soltar grava uma vez só, e Esc no meio do arrasto desiste.
 */
export function AlcaDaAltura({ seletorDoMapa, veiculo, grid, agora, mudar, aviso, noChao }: AlcaDaAlturaProps) {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)
  const caixaRef = useRef<HTMLDivElement>(null)
  /** Onde o pino está durante o arrasto, em paradas (0 = no chão); `null` = ninguém arrasta. */
  const [naMao, setNaMao] = useState<number | null>(null)
  const dedo = useRef<number | null>(null)
  const parada = NOMES_DOS_NIVEIS.indexOf(agora)
  const porqueId = useId()

  useEffect(() => setAlvo(document.querySelector<HTMLElement>(seletorDoMapa)), [seletorDoMapa])

  // Presa ao casco: anda quando ele anda e quando a câmera anda, sem laço de quadros.
  useLayoutEffect(() => {
    if (alvo === null) return undefined
    const meia = meiaCaixaDoCorpo(veiculo, grid)
    const seguir = () => {
      const caixa = caixaRef.current
      const cam = cameraDoCanvas(alvo)
      if (caixa === null || cam === null) return
      const [x, y] = [cam.x + veiculo.x * cam.escala, cam.y + veiculo.y * cam.escala]
      const [mx, my] = [meia.x * cam.escala, meia.y * cam.escala]
      caixa.hidden = x + mx < 0 || y + my < 0 || x - mx > alvo.clientWidth || y - my > alvo.clientHeight
      caixa.style.setProperty('--x', `${Math.round(x + mx + FOLGA)}px`)
      caixa.style.setProperty('--y', `${Math.round(y)}px`)
    }
    seguir()
    const vigia = new MutationObserver(seguir)
    vigia.observe(alvo, { attributes: true, attributeFilter: ['data-camera'] })
    return () => vigia.disconnect()
  }, [alvo, veiculo, grid])

  if (alvo === null || alvo.parentElement === null) return null

  /** Em que parada o dedo está: o meio de cada uma vale o número dela. */
  const paradaNoDedo = (event: PointerEvent<HTMLDivElement>): number => ULTIMA - (event.clientY - event.currentTarget.getBoundingClientRect().top) / PARADA + 0.5

  const largar = () => {
    dedo.current = null
    setNaMao(null)
  }
  const escolher = (qual: number) => {
    if (qual !== parada && noChao === null) mudar(NOMES_DOS_NIVEIS[qual])
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (noChao !== null || dedo.current !== null || event.button !== 0) return
    dedo.current = event.pointerId
    event.currentTarget.setPointerCapture(event.pointerId)
    setNaMao(preso(paradaNoDedo(event)))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dedo.current === event.pointerId) setNaMao(preso(paradaNoDedo(event)))
  }
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dedo.current !== event.pointerId) return
    const qual = Math.round(preso(paradaNoDedo(event)))
    largar()
    escolher(qual)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && dedo.current !== null) {
      event.stopPropagation()
      largar()
      return
    }
    const qual = paradaDaTecla(event.key, parada)
    if (qual === null) return
    // As setas soltas no editor empurram a ficha escolhida: aqui elas são da altura.
    event.preventDefault()
    event.stopPropagation()
    escolher(qual)
  }

  const mostrada = naMao === null ? parada : Math.round(naMao)
  return createPortal(
    <div ref={caixaRef} className="lb-alca-altura" data-na-mao={naMao !== null || undefined} data-no-chao={noChao !== null || undefined}>
      <div
        className="lb-panel lb-alca-altura__trilho"
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Altura do veículo"
        aria-disabled={noChao !== null || undefined}
        aria-describedby={noChao === null ? undefined : porqueId}
        aria-valuemin={0}
        aria-valuemax={ULTIMA}
        aria-valuenow={mostrada}
        aria-valuetext={ROTULO_DO_NIVEL[NOMES_DOS_NIVEIS[mostrada]]}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={largar}
        onKeyDown={onKeyDown}
      >
        <span className="lb-alca-altura__pino" aria-hidden="true" style={{ transform: `translateY(${(ULTIMA - (naMao ?? parada)) * PARADA}px)` }} />
        {DE_CIMA.map((nivel) => (
          <span key={nivel} className="lb-alca-altura__parada" aria-hidden="true" data-agora={NOMES_DOS_NIVEIS[mostrada] === nivel || undefined}>
            {ROTULO_DO_NIVEL[nivel]}
          </span>
        ))}
      </div>
      {noChao !== null && (
        <p className="lb-panel lb-alca-altura__aviso" id={porqueId}>
          {noChao}
        </p>
      )}
      {aviso !== null && naMao !== null && mostrada === 0 && parada !== 0 && (
        <p className="lb-panel lb-alca-altura__aviso" role="status">
          {aviso}
        </p>
      )}
    </div>,
    alvo.parentElement,
  )
}
