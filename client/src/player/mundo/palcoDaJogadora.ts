/** O PALCO DA JOGADORA: o de quem só olha (`mundo/palcoDeOlhar.ts`), com a folha inteira cabendo ao lado do painel dela. */
import { type PalcoDeOlhar, criarPalcoDeOlhar } from '../../mundo/palcoDeOlhar'
import { PANEL_SPACE_VAR } from '../PlayerPanel'

/** Quanto a coluna aberta tapa da esquerda: a folha inteira cabe no que sobra. */
const larguraDoPainel = (): number => Number.parseFloat(document.documentElement.style.getPropertyValue(PANEL_SPACE_VAR)) || 0

export function criarPalcoDaJogadora(canvas: HTMLCanvasElement, aoPintar: () => void, aoFalhar: (texto: string | null) => void): PalcoDeOlhar {
  let painel = larguraDoPainel()
  const palco = criarPalcoDeOlhar({ canvas, aoPintar, aoFalhar, beirada: () => ({ esq: painel, dir: 0, cima: 0, baixo: 0 }) })
  const vigia = new MutationObserver(() => { const agora = larguraDoPainel(); if (agora !== painel) { painel = agora; palco.medir() } })
  vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  return { ...palco, fechar: () => { vigia.disconnect(); palco.fechar() } }
}
