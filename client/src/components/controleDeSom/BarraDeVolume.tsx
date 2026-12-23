import { useEffect, useRef, type RefObject } from 'react'

/** Teclas que a barra de volume trata sozinha: passo, passo grande e as pontas. */
export const TECLAS_DA_BARRA: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])

export interface BarraDeVolumeProps {
  /** O `id` da barra: o rótulo de quem monta aponta para ele. */
  id: string
  /** De 0 a 100. */
  percentual: number
  /** O valor para o leitor de tela; ausente = "35%". */
  valorFalado?: string
  aoMudar: (percentual: number) => void
  /** O fim do gesto: soltou a alça, ou deu um passo no teclado. Quem monta toca a amostra. */
  aoSoltar: () => void
  /** Para quem põe o foco na barra ao abrir. */
  barraRef?: RefObject<HTMLInputElement | null>
}

/** A barra de volume do "Som da mesa": a geral e a de cada canal do jogador são a mesma peça. */
export function BarraDeVolume({ id, percentual, valorFalado = `${percentual}%`, aoMudar, aoSoltar, barraRef }: BarraDeVolumeProps) {
  const propria = useRef<HTMLInputElement>(null)
  const ref = barraRef ?? propria
  // A função muda a cada desenho; os ouvintes ficam, senão a seta segurada perderia a conta no meio.
  const aoSoltarRef = useRef(aoSoltar)
  aoSoltarRef.current = aoSoltar

  // Soltar a alça toca a amostra. É o `change` nativo: o `onChange` do React
  // é o `input`, que dispara a cada passo do arrasto e tocaria em rajada. Pelo
  // teclado cada passo também é um `change`, e cada toque na seta toca. A seta
  // SEGURADA é o arrasto do teclado: a repetição (uns 30 passos por segundo,
  // cada sino soando 1 s) não toca a cada passo; toca ao soltar a tecla, no
  // volume final.
  useEffect(() => {
    const barra = ref.current
    if (barra === null) return
    let segurando = false
    let devendo = false
    const aoApertarTecla = (evento: HTMLElementEventMap['keydown']): void => {
      if (TECLAS_DA_BARRA.has(evento.key)) segurando = evento.repeat
    }
    const aoFimDoGesto = (): void => {
      if (segurando) devendo = true
      else aoSoltarRef.current()
    }
    const aoSoltarTecla = (evento: HTMLElementEventMap['keyup']): void => {
      if (!TECLAS_DA_BARRA.has(evento.key)) return
      segurando = false
      if (!devendo) return
      devendo = false
      aoSoltarRef.current()
    }
    barra.addEventListener('keydown', aoApertarTecla)
    barra.addEventListener('change', aoFimDoGesto)
    barra.addEventListener('keyup', aoSoltarTecla)
    return () => {
      barra.removeEventListener('keydown', aoApertarTecla)
      barra.removeEventListener('change', aoFimDoGesto)
      barra.removeEventListener('keyup', aoSoltarTecla)
    }
  }, [ref])

  return (
    <input
      ref={ref}
      id={id}
      className="lb-som__barra"
      type="range"
      min={0}
      max={100}
      step={1}
      value={percentual}
      aria-valuetext={valorFalado}
      // A parte cheia do trilho vai até a alça (o primeiro fundo do `.lb-som__barra`).
      style={{ backgroundSize: `${percentual}% 4px, 100% 4px` }}
      onChange={(evento) => aoMudar(Number(evento.currentTarget.value))}
    />
  )
}
