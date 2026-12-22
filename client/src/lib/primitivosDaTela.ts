import type { KeyboardEvent } from 'react'

/*
 * Peças de tela sem CSS nem React, que o mestre e o jogador dividem. Moram
 * aqui, e não em `components/grimorio/comum.ts` (que as reexporta), para a
 * tela do jogador poder usá-las sem que o grafo de imports chegue ao Grimório:
 * a régua é `player/folhaSemGrimorio.test.ts`. O quadro do puzzle
 * (`puzzles/QuadroDoPuzzle.tsx`) é o primeiro que precisa disso; o
 * `andarPelosRadios` veio na F2 do laboratório (02/12/2026), porque o editor
 * de condição (`NomeEPastilha.tsx`) chega à ficha do jogador pela habilidade.
 */

/** Junta as classes que valem, na ordem: `classes('gr-bt', ativo && 'gr-bt--p')`. */
export function classes(...partes: (string | false | null | undefined)[]): string {
  return partes.filter(Boolean).join(' ')
}

/** Sem `matchMedia` (jsdom, WebView antiga) vale o movimento normal. */
export function movimentoReduzido(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** O ancestral que rola o conteúdo onde `el` está; `null` = nada rola. */
export function quemRola(el: HTMLElement): HTMLElement | null {
  for (let pai = el.parentElement; pai !== null; pai = pai.parentElement) {
    const { overflowY } = getComputedStyle(pai)
    if ((overflowY === 'auto' || overflowY === 'scroll') && pai.scrollHeight > pai.clientHeight) return pai
  }
  return null
}

const SETAS_QUE_VOLTAM = new Set(['ArrowLeft', 'ArrowUp'])
const SETAS = new Set(['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'])

/**
 * Teclado de um grupo de opções (`role="radiogroup"`): as setas levam o foco à
 * vizinha e já a escolhem, dando a volta nas pontas (o seg e as cores do
 * protótipo); Home e End vão à primeira e à última (as abas que o seg da
 * ficha do jogador substituiu já faziam isso). Vai no `onKeyDown` do grupo.
 *
 * A tecla usada aqui para no grupo: o mapa (`PixiCanvas`) ouve o teclado no
 * `window` e faria da mesma seta um empurrão da seleção — a escada trocava de
 * sentido e andava uma casa no mesmo toque. Desde a 0.6.39 o mapa lê o
 * `preventDefault` das setas; parar aqui continua valendo para os outros ouvintes.
 */
export function andarPelosRadios(evento: KeyboardEvent<HTMLElement>): void {
  const pontas = evento.key === 'Home' || evento.key === 'End'
  if (!SETAS.has(evento.key) && !pontas) return
  const radios = Array.from(evento.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'))
  const atual = radios.findIndex((radio) => radio === evento.target)
  if (atual < 0) return
  const passo = SETAS_QUE_VOLTAM.has(evento.key) ? -1 : 1
  const proximo = pontas ? radios[evento.key === 'Home' ? 0 : radios.length - 1] : radios[(atual + passo + radios.length) % radios.length]
  evento.preventDefault()
  evento.stopPropagation()
  proximo.focus()
  proximo.click()
}
