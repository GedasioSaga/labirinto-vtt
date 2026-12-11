/**
 * A ALTURA DA MIRA (D8): a mira cabe na tela: o corpo rola por dentro e o pé (Lançar, Voltar) fica sempre à vista. Saiu
 * de `MiraDoGolpe.tsx` no corte da Fase 3; a mira chama o gancho no mesmo ponto em que o efeito morava.
 */

import { useLayoutEffect, type RefObject } from 'react'

/** D8: a mira cabe na tela: a altura até o fundo da janela (ou do menu que a cerca), com esta folga. */
const FOLGA_DA_MIRA = 12
const MIRA_ALTURA_MIN = 260

/** Mede a altura da mira ao abrir e a cada `resize`, e a põe no `max-height` do formulário. */
export function useAlturaDaMira(forma: RefObject<HTMLFormElement | null>): void {
  useLayoutEffect(() => {
    const el = forma.current
    if (el === null) return
    const medir = () => {
      const topo = el.getBoundingClientRect().top
      let fundo = window.innerHeight
      // O menu que cerca a mira tem teto de altura (em px) ou é uma caixa fixa com fundo (a coluna do menu na
      // Arena): a mira não passa dele. Um teto em % ("100%") não é medida em px e fica de fora.
      for (let pai = el.parentElement; pai !== null; pai = pai.parentElement) {
        const estilo = window.getComputedStyle(pai)
        const caixa = pai.getBoundingClientRect()
        if (estilo.maxHeight.endsWith('px')) fundo = Math.min(fundo, caixa.top + Number.parseFloat(estilo.maxHeight))
        if (estilo.position === 'fixed' && estilo.bottom !== 'auto') fundo = Math.min(fundo, caixa.bottom)
      }
      el.style.maxHeight = `${Math.max(MIRA_ALTURA_MIN, Math.floor(fundo - topo - FOLGA_DA_MIRA))}px`
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
    // A ref é a mesma a vida toda da mira: o efeito roda uma vez, como quando morava lá.
  }, [forma])
}
