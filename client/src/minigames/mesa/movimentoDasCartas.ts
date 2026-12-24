import type { RefObject } from 'react'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { EASE_OUT } from './comum'

/**
 * O movimento das cartas, comum aos jogos de cartas da mesa: a carta que pousa
 * vinda de onde estava e a que voa de costas. Só `transform` e `opacity`, até
 * 220 ms. Com movimento reduzido, só opacidade.
 */

const POUSO_MS = 220
const VOO_MS = 200
export const ESCADA_MS = 45
/** O que vem depois da jogada só começa quando ela já está pousando: a causa antes do efeito. */
export const DEPOIS_DA_JOGADA_MS = 120
/** Cartas de costas que voam ao mesmo tempo; comprar 8 mostra 4. */
export const VOOS = 4
/** A carta no lugar dos outros é pequena: o voo começa e termina nesse tamanho. */
export const ESCALA_NO_LUGAR = 0.45

export interface PecasDoVoo {
  mesa: RefObject<HTMLDivElement | null>
  voos: RefObject<(HTMLDivElement | null)[]>
}

const meioDe = (r: DOMRect): { x: number; y: number } => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/** `el` parte de cima de `de` e vai para o próprio lugar; com `atraso`, espera em `de`. */
export function pousar(el: HTMLElement, de: DOMRect, escala: number, atraso = 0): void {
  if (typeof el.animate !== 'function') return
  const tempo: KeyframeAnimationOptions = { duration: POUSO_MS, delay: atraso, fill: 'backwards', easing: EASE_OUT }
  if (movimentoReduzido()) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], tempo)
    return
  }
  const la = meioDe(de)
  const ca = meioDe(el.getBoundingClientRect())
  // O posto da carta no leque é um transform: o caminho entra na frente dele, nos dois quadros, para ele valer até o fim.
  const quadro = (x: number, y: number, tamanho: number): Keyframe => ({ transform: `translate(${x}px, ${y}px) ${el.style.transform} scale(${tamanho})` })
  el.animate([quadro(la.x - ca.x, la.y - ca.y, escala), quadro(0, 0, 1)], tempo)
}

/** Cartas de costas que saem de `de` e somem em `para`, uma atrás da outra; `desde` = a primeira das peças a usar. */
export function voar(pecas: PecasDoVoo, de: DOMRect, para: DOMRect, quantas: number, atraso: number, desde = 0): void {
  const mesa = pecas.mesa.current
  if (mesa === null || movimentoReduzido()) return
  const base = mesa.getBoundingClientRect()
  const [a, b] = [meioDe(de), meioDe(para)]
  const ponto = (p: { x: number; y: number }, escala: number): string => `translate(${p.x - base.left}px, ${p.y - base.top}px) translate(-50%, -50%) scale(${escala})`
  for (let i = 0; i < Math.min(quantas, VOOS - desde); i += 1) {
    const el = pecas.voos.current[desde + i]
    if (!el || typeof el.animate !== 'function') continue
    el.animate(
      [
        { opacity: 1, transform: ponto(a, 1) },
        { opacity: 1, transform: ponto(b, ESCALA_NO_LUGAR), offset: 0.85 },
        { opacity: 0, transform: ponto(b, ESCALA_NO_LUGAR) },
      ],
      { duration: VOO_MS, delay: atraso + i * ESCADA_MS, easing: EASE_OUT },
    )
  }
}
