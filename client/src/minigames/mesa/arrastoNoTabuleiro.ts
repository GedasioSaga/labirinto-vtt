import { useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import { assentar, casaDoPonto, menos, passouDoLimiar, podeArrastar, pontoDe, VOLTA_MS, type Ponto } from './arrastoDaPeca'

/**
 * Puxar uma peça do tabuleiro 8x8 com o mouse. A peça segue o ponteiro direto
 * no elemento, sem redesenhar o tabuleiro a cada movimento; o tabuleiro só
 * fica sabendo quando ela sai do lugar, muda de casa e é solta. Quem diz se o
 * lance vale é o jogo (`onArrastar`).
 */

/** Uma peça solta na casa `para` que ainda espera a resposta do mestre (ou a da pergunta aberta). */
export interface PecaPousada {
  de: number
  para: number
}

/** Onde o ponteiro a deixou, contado do meio da casa `para`, e quando: o resto do caminho ela desliza. */
interface Soltura extends PecaPousada {
  desvio: Ponto
  desde: number
}

interface Arrasto {
  ponteiro: number
  casa: number
  inicio: Ponto
  desvio: Ponto
  andou: boolean
  /** A caixa do tabuleiro no aperto: ele não anda no meio do gesto. */
  caixa: DOMRect
  peca: HTMLElement | null
  sobre: number | null
}

export interface AcoesDoArrasto {
  /** A peça desta casa pode ser puxada agora. */
  pegavel: (indice: number) => boolean
  /** A peça saiu do lugar com o ponteiro. */
  onPegar: (indice: number) => void
  /** Soltou; `para` = `null` fora do tabuleiro. `true` = ela fica lá (o jogo passa a dar `pousada`); `false` = volta. */
  onArrastar: (de: number, para: number | null) => boolean
  /** A casa sob o ponteiro (`null` = nenhuma). */
  onPassar?: (indice: number | null) => void
}

interface Tela {
  tabuleiro: RefObject<HTMLDivElement | null>
  invertido: boolean
  casaNaTela: (indice: number) => HTMLElement | null
  pecaNaTela: (indice: number) => HTMLElement | null
  /** Quanto o lugar da casa `a` está longe do da `b`, em px. */
  entreCasas: (a: number, b: number) => Ponto
}

export function useArrastoNoTabuleiro({ tabuleiro, invertido, casaNaTela, pecaNaTela, entreCasas }: Tela, { pegavel, onPegar, onArrastar, onPassar }: AcoesDoArrasto) {
  const arrasto = useRef<Arrasto | null>(null)
  /** O navegador manda um clique depois de soltar: ele não é outro toque na casa. */
  const cliqueDoArrasto = useRef(false)
  const soltura = useRef<Soltura | null>(null)

  const passarPor = (a: Arrasto, casa: number | null): void => {
    if (a.sobre === casa) return
    if (a.sobre !== null) casaNaTela(a.sobre)?.removeAttribute('data-sobre')
    if (casa !== null) casaNaTela(casa)?.setAttribute('data-sobre', '')
    a.sobre = casa
    onPassar?.(casa)
  }

  /** Tira da tela as marcas do gesto, sem decidir nada. */
  const largar = (a: Arrasto): void => {
    arrasto.current = null
    if (!a.andou) return
    cliqueDoArrasto.current = true
    passarPor(a, null)
    tabuleiro.current?.removeAttribute('data-arrastando')
    a.peca?.removeAttribute('data-na-mao')
    a.peca?.style.removeProperty('transform')
  }

  return {
    /** A última peça solta numa casa que valeu, até o lance chegar ou ela voltar. */
    soltura,

    aoApertar(ev: PointerEvent<HTMLElement>, casa: number): void {
      if (arrasto.current !== null) return
      cliqueDoArrasto.current = false
      const caixa = tabuleiro.current?.getBoundingClientRect()
      if (caixa === undefined || !podeArrastar(ev) || !pegavel(casa)) return
      ev.currentTarget.setPointerCapture(ev.pointerId)
      arrasto.current = { ponteiro: ev.pointerId, casa, inicio: pontoDe(ev), desvio: { x: 0, y: 0 }, andou: false, caixa, peca: pecaNaTela(casa), sobre: null }
    },

    aoMover(ev: PointerEvent<HTMLElement>): void {
      const a = arrasto.current
      if (a === null || a.ponteiro !== ev.pointerId) return
      a.desvio = menos(pontoDe(ev), a.inicio)
      if (!a.andou) {
        if (!passouDoLimiar(a.desvio)) return
        a.andou = true
        tabuleiro.current?.setAttribute('data-arrastando', '')
        a.peca?.setAttribute('data-na-mao', '')
        onPegar(a.casa)
      }
      if (a.peca !== null) a.peca.style.transform = `translate(${a.desvio.x}px, ${a.desvio.y}px)`
      passarPor(a, casaDoPonto(a.caixa, pontoDe(ev), invertido))
    },

    aoSoltar(ev: PointerEvent<HTMLElement>): void {
      const a = arrasto.current
      if (a === null || a.ponteiro !== ev.pointerId) return
      largar(a)
      // Não saiu do lugar: é o clique, que vem logo atrás.
      if (!a.andou) return
      const de = a.casa
      const para = casaDoPonto(a.caixa, pontoDe(ev), invertido)
      // Antes de avisar o jogo: no mestre o lance já volta feito na mesma hora.
      soltura.current = para === null ? null : { de, para, desvio: menos(a.desvio, entreCasas(para, de)), desde: performance.now() }
      if (onArrastar(de, para)) return
      soltura.current = null
      assentar(a.peca, a.desvio, VOLTA_MS)
    },

    /** Esc, ponteiro perdido ou lance novo no meio: a peça volta. `true` = havia uma no ar. */
    cancelar(): boolean {
      const a = arrasto.current
      if (a === null) return false
      largar(a)
      if (!a.andou) return false
      assentar(a.peca, a.desvio, VOLTA_MS)
      onArrastar(a.casa, null)
      return true
    },

    /** Este clique é o fim de um arrasto? O do teclado (`detail` 0) nunca é. */
    veioDoArrasto(ev: MouseEvent): boolean {
      const veio = cliqueDoArrasto.current && ev.detail !== 0
      cliqueDoArrasto.current = false
      return veio
    },
  }
}
