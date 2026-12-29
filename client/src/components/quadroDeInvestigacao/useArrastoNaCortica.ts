import { useRef, useState, type PointerEvent, type RefObject } from 'react'
import { alfineteNaCortica } from '../../regras/quadro/estado'
import { LADO_DA_CORTICA } from '../../regras/quadro/leitura'

/** Menos que isto é um clique com a mão tremendo, e não um arrasto. */
const COMECA_PX = 4

export interface CoisaArrastada {
  readonly id: string
  readonly x: number
  readonly y: number
}

interface Gesto extends CoisaArrastada {
  readonly ponteiro: number
  readonly deX: number
  readonly deY: number
  andou: boolean
}

/**
 * ARRASTAR UM PAPEL NA CORTIÇA DO MESTRE (29/12/2026). O lugar do meio do caminho é só da tela: o mapa muda uma vez, ao soltar, e o
 * Ctrl+Z desfaz o arrasto inteiro. Esc no meio devolve o papel.
 */
export function useArrastoNaCortica(cortica: RefObject<HTMLDivElement | null>, aoMover: ((id: string, x: number, y: number) => void) | undefined) {
  const gesto = useRef<Gesto | null>(null)
  const soltouAgora = useRef(false)
  const [arrastada, setArrastada] = useState<CoisaArrastada | null>(null)

  const onde = (evento: PointerEvent<HTMLElement>, { id, x, y, deX, deY }: Gesto): CoisaArrastada | null => {
    const caixa = cortica.current?.getBoundingClientRect()
    if (caixa === undefined || caixa.width === 0 || caixa.height === 0) return null
    const lugar = alfineteNaCortica({ x: x + ((evento.clientX - deX) / caixa.width) * LADO_DA_CORTICA, y: y + ((evento.clientY - deY) / caixa.height) * LADO_DA_CORTICA })
    return { id, ...lugar }
  }
  const largar = (): void => {
    gesto.current = null
    setArrastada(null)
  }

  return {
    arrastada,
    /** O clique que o navegador manda ao soltar um arrasto não é um toque na coisa. */
    foiArrasto: (): boolean => {
      const foi = soltouAgora.current
      soltouAgora.current = false
      return foi
    },
    /** `true` = havia um arrasto a desfazer. */
    desistir: (): boolean => {
      const havia = gesto.current?.andou === true
      if (havia) largar()
      return havia
    },
    apertar: (evento: PointerEvent<HTMLElement>, coisa: { id: string; x: number; y: number }): void => {
      soltouAgora.current = false
      if (aoMover === undefined || evento.button !== 0 || gesto.current !== null) return
      evento.currentTarget.setPointerCapture(evento.pointerId)
      gesto.current = { id: coisa.id, ...alfineteNaCortica(coisa), ponteiro: evento.pointerId, deX: evento.clientX, deY: evento.clientY, andou: false }
    },
    mover: (evento: PointerEvent<HTMLElement>): void => {
      const atual = gesto.current
      if (atual === null || atual.ponteiro !== evento.pointerId) return
      if (!atual.andou && Math.hypot(evento.clientX - atual.deX, evento.clientY - atual.deY) < COMECA_PX) return
      atual.andou = true
      setArrastada(onde(evento, atual))
    },
    soltar: (evento: PointerEvent<HTMLElement>): void => {
      const atual = gesto.current
      if (atual === null || atual.ponteiro !== evento.pointerId) return
      const fim = atual.andou ? onde(evento, atual) : null
      soltouAgora.current = atual.andou
      largar()
      if (fim !== null) aoMover?.(fim.id, fim.x, fim.y)
    },
    largar,
  }
}
