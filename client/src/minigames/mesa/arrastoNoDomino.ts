import { useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import type { PecaDomino } from '../../lib/jogosDeMesa/index'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { menos, passouDoLimiar, podeArrastar, pontoDe, useVoltaSemResposta, VOLTA_MS, type Ponto } from './arrastoDaPeca'
import { animar } from './comum'

/**
 * Puxar uma peça da mão até a ponta da mesa do dominó. A mão corta o que sai
 * dela (ela rola de lado), então quem anda é uma cópia por cima da mesa
 * inteira, e o lugar da peça na mão fica vazio até ela pousar ou voltar.
 */

export interface PecaNoAr {
  peca: PecaDomino
  /** Onde ela estava na mão, contado do canto da mesa do dominó. */
  caixa: { left: number; top: number; width: number; height: number }
  /** Solta num lugar que valeu: espera o lance chegar. */
  solta: boolean
}

interface Arrasto {
  ponteiro: number
  peca: PecaDomino
  inicio: Ponto
  /** Onde estava o meio da peça no aperto. */
  meio: Ponto
  botao: HTMLElement
  andou: boolean
}

interface AcoesDoArrasto {
  pegavel: (peca: PecaDomino) => boolean
  onPegar: (peca: PecaDomino) => void
  /** Soltou; `onde` = o ponteiro e o meio da peça (`null` = desistiu). `true` = valeu, e ela espera ali. */
  onSoltar: (peca: PecaDomino, onde: readonly Ponto[] | null) => boolean
  /** O mestre não respondeu, e ela voltou. */
  onSemResposta: () => void
}

const translado = ({ x, y }: Ponto): string => `translate(${x}px, ${y}px)`

export function useArrastoNoDomino(mesa: RefObject<HTMLDivElement | null>, { pegavel, onPegar, onSoltar, onSemResposta }: AcoesDoArrasto) {
  const arrasto = useRef<Arrasto | null>(null)
  const desvio = useRef<Ponto>({ x: 0, y: 0 })
  const cliqueDoArrasto = useRef(false)
  const volta = useRef<Animation | null>(null)
  const copia = useRef<HTMLDivElement>(null)
  const [noAr, setNoAr] = useState<PecaNoAr | null>(null)

  // A cópia nasce já sob o ponteiro, e não no lugar da mão.
  useLayoutEffect(() => {
    if (noAr !== null && copia.current !== null) copia.current.style.transform = translado(desvio.current)
  }, [noAr])

  const voltar = (): void => {
    const el = copia.current
    const viagem = movimentoReduzido() ? null : animar(el, [{ transform: translado(desvio.current) }, { transform: 'translate(0, 0)' }], VOLTA_MS)
    desvio.current = { x: 0, y: 0 }
    if (el === null || viagem === null) {
      setNoAr(null)
      return
    }
    el.style.transform = translado(desvio.current)
    volta.current = viagem
    viagem.onfinish = () => setNoAr(null)
  }

  /** Larga a peça que estava com o ponteiro; `null` = ela não tinha saído do lugar. */
  const largar = (): Arrasto | null => {
    const a = arrasto.current
    arrasto.current = null
    if (a === null || !a.andou) return null
    cliqueDoArrasto.current = true
    return a
  }

  useVoltaSemResposta(noAr?.solta === true, () => {
    onSemResposta()
    voltar()
  })

  return {
    noAr,
    copia,

    aoApertar(ev: PointerEvent<HTMLElement>, peca: PecaDomino): void {
      if (arrasto.current !== null) return
      cliqueDoArrasto.current = false
      if (noAr?.solta === true || !podeArrastar(ev) || !pegavel(peca)) return
      const caixa = ev.currentTarget.getBoundingClientRect()
      ev.currentTarget.setPointerCapture(ev.pointerId)
      arrasto.current = { ponteiro: ev.pointerId, peca, inicio: pontoDe(ev), meio: { x: caixa.left + caixa.width / 2, y: caixa.top + caixa.height / 2 }, botao: ev.currentTarget, andou: false }
    },

    aoMover(ev: PointerEvent<HTMLElement>): void {
      const a = arrasto.current
      if (a === null || a.ponteiro !== ev.pointerId) return
      const andado = menos(pontoDe(ev), a.inicio)
      if (!a.andou) {
        const base = mesa.current?.getBoundingClientRect()
        if (base === undefined || !passouDoLimiar(andado)) return
        a.andou = true
        // A que ainda voltava dá lugar a esta.
        volta.current?.cancel()
        const { left, top, width, height } = a.botao.getBoundingClientRect()
        setNoAr({ peca: a.peca, caixa: { left: left - base.left, top: top - base.top, width, height }, solta: false })
        onPegar(a.peca)
      }
      desvio.current = andado
      if (copia.current !== null) copia.current.style.transform = translado(andado)
    },

    aoSoltar(ev: PointerEvent<HTMLElement>): void {
      if (arrasto.current?.ponteiro !== ev.pointerId) return
      const a = largar()
      // Não saiu do lugar: é o clique, que vem logo atrás.
      if (a === null) return
      const ponto = pontoDe(ev)
      desvio.current = menos(ponto, a.inicio)
      const meio = { x: a.meio.x + desvio.current.x, y: a.meio.y + desvio.current.y }
      if (onSoltar(a.peca, [ponto, meio])) setNoAr((atual) => (atual === null ? null : { ...atual, solta: true }))
      else voltar()
    },

    /** Esc ou ponteiro perdido: ela volta para a mão. `true` = havia uma no ar. */
    cancelar(): boolean {
      const a = largar()
      if (a === null) return false
      onSoltar(a.peca, null)
      voltar()
      return true
    },

    /** Chegou lance novo: a cópia sai da tela, e a peça de verdade segue dali. */
    recolher(): void {
      largar()
      volta.current?.cancel()
      setNoAr(null)
    },

    /** Este clique é o fim de um arrasto? O do teclado (`detail` 0) nunca é. */
    veioDoArrasto(ev: MouseEvent): boolean {
      const veio = cliqueDoArrasto.current && ev.detail !== 0
      cliqueDoArrasto.current = false
      return veio
    },
  }
}
