import { escolhaDeMovimento, ouvirMovimento, type EscolhaDeMovimento } from './movimento'

/**
 * O CSS OBEDECE À ESCOLHA DE ANIMAÇÕES. São umas 300 regras
 * `@media (prefers-reduced-motion: ...)` em quase 200 arquivos, e o navegador só
 * as liga pelo sistema. Em vez de reescrever os arquivos, a CONDIÇÃO de cada
 * regra já carregada é trocada na página: vale sempre, não vale nunca, ou a de
 * antes. A regra fica no lugar dela, com a mesma força; folha nova escreve o
 * `@media` de sempre e já obedece.
 */

/** Condições que não dependem de nada: toda tela tem 0 px, nenhuma tem 999999. */
const VALE = '(min-width: 0px)'
const NAO_VALE = '(min-width: 999999px)'
/** `reduce`, `no-preference` ou sem valor (que é o mesmo que `reduce`). O resto da condição (`and`, vírgula, largura) fica. */
const PEDACO = /\(\s*prefers-reduced-motion\s*(?::\s*(reduce|no-preference)\s*)?\)/gi

/** O texto de cada condição como veio no arquivo, para "seguir o sistema" devolver igual. */
const originais = new WeakMap<MediaList, string>()
/** A escolha que cada folha já tem: chegou uma folha nova, só ela é percorrida. Fora daqui = como veio. */
const aplicadas = new WeakMap<CSSStyleSheet, EscolhaDeMovimento>()

/** `@media`, `@supports`, `@layer` e regra com outra dentro. O `@import` tem `media`, mas não tem regras. */
const temRegras = (regra: CSSRule): regra is CSSGroupingRule => 'cssRules' in regra
const ehMedia = (regra: CSSGroupingRule): regra is CSSMediaRule => 'media' in regra

function acertarRegra(regra: CSSMediaRule, escolha: EscolhaDeMovimento): void {
  const original = originais.get(regra.media) ?? regra.media.mediaText
  // `search` não guarda posição, como o `test` guardaria com o `g`.
  if (original.search(PEDACO) === -1) return
  originais.set(regra.media, original)
  const nova = escolha === 'sistema' ? original : original.replace(PEDACO, (_tudo, valor?: string) => ((valor?.toLowerCase() === 'no-preference') === (escolha === 'ligadas') ? VALE : NAO_VALE))
  if (regra.media.mediaText !== nova) regra.media.mediaText = nova
}

function acertarRegras(regras: CSSRuleList, escolha: EscolhaDeMovimento): void {
  for (const regra of Array.from(regras)) {
    if (!temRegras(regra)) continue
    if (ehMedia(regra)) acertarRegra(regra, escolha)
    acertarRegras(regra.cssRules, escolha)
  }
}

export function aplicarMovimentoNoCss(documento: Document, escolha: EscolhaDeMovimento): void {
  for (const folha of Array.from(documento.styleSheets)) {
    if ((aplicadas.get(folha) ?? 'sistema') === escolha) continue
    try {
      acertarRegras(folha.cssRules, escolha)
      aplicadas.set(folha, escolha)
    } catch {
      // Folha de outra origem não deixa ler as regras: ela segue o sistema.
    }
  }
}

/**
 * Aplica a escolha guardada e segue as trocas. Quem nunca escolheu não paga
 * nada: só com uma escolha feita a página vigia a folha que chega depois (o CSS
 * de uma tela que só carrega quando a pessoa a abre). Devolve o desligar.
 */
export function ligarMovimentoNoCss(documento: Document): () => void {
  const aplicar = (): void => aplicarMovimentoNoCss(documento, escolhaDeMovimento())
  const aoCarregar = (evento: Event): void => {
    if (evento.target instanceof HTMLLinkElement) aplicar()
  }
  // O `<style>` posto na página (o Vite de desenvolvimento e o tema) não avisa que carregou.
  const vigia = new MutationObserver(aplicar)
  let vigiando = false
  const acertar = (): void => {
    const quer = escolhaDeMovimento() !== 'sistema'
    if (quer && !vigiando) {
      // Na captura: o `load` de um `<link>` não sobe até o documento.
      documento.addEventListener('load', aoCarregar, true)
      vigia.observe(documento.head, { childList: true, subtree: true })
    } else if (!quer && vigiando) {
      documento.removeEventListener('load', aoCarregar, true)
      vigia.disconnect()
    }
    if (quer || vigiando) aplicar()
    vigiando = quer
  }
  acertar()
  const pararDeOuvir = ouvirMovimento(acertar)
  return () => {
    pararDeOuvir()
    documento.removeEventListener('load', aoCarregar, true)
    vigia.disconnect()
  }
}
