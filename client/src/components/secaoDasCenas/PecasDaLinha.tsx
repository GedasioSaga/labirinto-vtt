import type { CSSProperties } from 'react'
import { TokenIcon } from '../icons'
import { esperaLonga, rotuloDeEspera } from '../../lib/cenaQueEspera'
import type { SceneListItem } from '../../stores/adventureStore'
import { unavailableTitle, tokenLabel, esperaTitle } from './textos'

/** O nível da linha para o CSS: o recuo e os fios da pasta saem de `--lb-cena-nivel`. */
/**
 * `layer`: a camada da linha, maior nas de cima (main.css). A faixa de botões
 * de uma linha sobe uns 6 px sobre o pé do cartão de cima; com o cartão de
 * cima por cima dela, o clique no fim dele nunca cai num botão invisível de baixo.
 */
export function levelStyle(depth: number, layer: number): CSSProperties {
  return { '--lb-cena-nivel': String(depth), '--lb-cena-camada': String(layer) } as CSSProperties
}

/** Folga entre a faixa de botões e a borda de cima da área que rola. */
const STRIP_SCROLL_GAP_PX = 2

/**
 * A faixa de botões pousa ACIMA do cartão. Na primeira linha da lista, e na
 * primeira visível de uma lista rolada, não há onde pousar: acima da lista mora
 * o interruptor "Miniaturas" (ou o cabeçalho "Cenas", no mapa solto), cujo pé
 * ela tapava, e a borda da área que rola a cortaria. Aí ela desce para o pé do
 * cartão (sobre o respiro de baixo e o vão até o de baixo, onde não há texto).
 * Na tela de toque a faixa já mora dentro da linha.
 */
export function placeRowStrip(row: HTMLElement): void {
  const strip = row.querySelector<HTMLElement>(':scope > .lb-cenas__linha > .lb-cenas__controles')
  const line = strip?.parentElement
  if (strip === null || strip === undefined || line === null || line === undefined) return
  delete row.dataset.faixa
  if (getComputedStyle(strip).position !== 'absolute') return
  // O teto: o topo da própria lista e a borda de cima da área que rola.
  let ceiling = Math.max(row.parentElement?.getBoundingClientRect().top ?? 0, STRIP_SCROLL_GAP_PX)
  for (let node = row.parentElement; node !== null; node = node.parentElement) {
    if (/(auto|scroll|hidden)/.test(getComputedStyle(node).overflowY)) {
      ceiling = Math.max(ceiling, node.getBoundingClientRect().top + STRIP_SCROLL_GAP_PX)
      break
    }
  }
  if (strip.getBoundingClientRect().top >= ceiling) return
  // O topo da faixa no fim do conteúdo do cartão: ela cobre o respiro, a borda e o vão.
  const style = getComputedStyle(row)
  const contentBottom = row.getBoundingClientRect().bottom - parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom)
  row.style.setProperty('--lb-faixa-topo', `${contentBottom - line.getBoundingClientRect().top}px`)
  row.dataset.faixa = 'embaixo'
}

/** Some o mouse e o foco da linha: a faixa volta ao lugar de sempre (escondida, não pega clique no cartão de baixo). */
export function resetRowStrip(row: HTMLElement): void {
  if (row.matches(':hover') || row.contains(document.activeElement)) return
  delete row.dataset.faixa
}

/**
 * 'há 11 min' na linha da cena que espera o mestre; âmbar a partir de
 * `ESPERA_LONGA_MIN`. O título diz o que é e ensina o Ctrl+J (atalho
 * invisível é atalho inexistente).
 */
export function SceneEspera({ minutes }: { minutes: number }) {
  const label = rotuloDeEspera(minutes)
  return (
    <span className={`lb-cenas__espera${esperaLonga(minutes) ? ' lb-cenas__espera--longa' : ''}`} title={esperaTitle(minutes)}>
      {label}
    </span>
  )
}

/**
 * A contagem de tokens, discreta: ícone + número, como o contador de um
 * explorador de arquivos. O "tokens" continua lá para o leitor de tela e no
 * título; a cena que não abre mostra o motivo por extenso.
 */
export function SceneTokens({ scene }: { scene: SceneListItem }) {
  if (scene.loading === true || scene.tokenCount === null) {
    return (
      <span className="lb-cenas__conta" title={unavailableTitle(scene)}>
        {scene.loading === true ? 'carregando…' : tokenLabel(scene.tokenCount)}
      </span>
    )
  }
  const count = scene.tokenCount
  return (
    <span className="lb-cenas__conta" title={tokenLabel(count)}>
      <TokenIcon size={12} />
      {count}
      <span className="lb-sr-only">{count === 1 ? ' token' : ' tokens'}</span>
    </span>
  )
}
