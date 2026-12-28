// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { definirMovimento } from './movimento'
import { aplicarMovimentoNoCss, ligarMovimentoNoCss } from './movimentoNoCss'

/** O CSS obedece à escolha da pessoa sem nenhum arquivo de estilo mudar: a condição das regras já carregadas é trocada. */

const VALE = '(min-width: 0px)'
const NAO_VALE = '(min-width: 999999px)'

function porFolha(css: string): HTMLStyleElement {
  const folha = document.createElement('style')
  folha.textContent = css
  document.head.append(folha)
  return folha
}

const ehMedia = (regra: CSSRule): regra is CSSMediaRule => 'media' in regra
const temRegras = (regra: CSSRule): regra is CSSGroupingRule => 'cssRules' in regra

/** A condição de cada @media da página, na ordem, as de dentro de outro bloco também. */
function condicoes(): string[] {
  const achadas: string[] = []
  const andar = (regras: CSSRuleList): void => {
    for (const regra of Array.from(regras)) {
      if (ehMedia(regra)) achadas.push(regra.media.mediaText)
      if (temRegras(regra)) andar(regra.cssRules)
    }
  }
  for (const folha of Array.from(document.styleSheets)) andar(folha.cssRules)
  return achadas
}

afterEach(() => {
  definirMovimento('sistema')
  document.head.replaceChildren()
})

describe('a escolha de animações no CSS', () => {
  it('troca só o pedaço do movimento, devolve o original em "seguir o sistema" e alcança a folha que chega depois', async () => {
    porFolha(`
      .porta { transition: transform 200ms; }
      @media (prefers-reduced-motion: reduce) { .porta { transition: none; } }
      @media (max-width: 600px) and (prefers-reduced-motion: no-preference) { .porta { animation: anda 1s; } }
      @media (max-width: 600px) { .porta { width: 10px; } }
      @supports (display: grid) { @media (prefers-reduced-motion) { .porta { opacity: 1; } } }
    `)
    const deAntes = condicoes()
    expect(deAntes).toHaveLength(4)

    aplicarMovimentoNoCss(document, 'ligadas')
    expect(condicoes()).toEqual([NAO_VALE, `(max-width: 600px) and ${VALE}`, '(max-width: 600px)', NAO_VALE])
    aplicarMovimentoNoCss(document, 'reduzidas')
    expect(condicoes()).toEqual([VALE, `(max-width: 600px) and ${NAO_VALE}`, '(max-width: 600px)', VALE])
    aplicarMovimentoNoCss(document, 'sistema')
    expect(condicoes()).toEqual(deAntes)

    // A folha de uma tela que só carrega quando a pessoa a abre obedece igual.
    const desligar = ligarMovimentoNoCss(document)
    expect(condicoes()).toEqual(deAntes)
    definirMovimento('reduzidas')
    porFolha('@media (prefers-reduced-motion: reduce) { .outra { animation: none; } }')
    await vi.waitFor(() => expect(condicoes().at(-1)).toBe(VALE))
    definirMovimento('sistema')
    expect(condicoes()).toEqual([...deAntes, '(prefers-reduced-motion: reduce)'])
    desligar()
  })
})
