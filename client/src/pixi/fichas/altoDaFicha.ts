import { Text, type Graphics } from 'pixi.js'
import { FOLGA_DOS_SELOS_PX, folgaDosSelos } from '../tokenPhotoSprite'

/*
 * O ALTO DA FICHA (23/12/2026, item 33): um topo só para tudo o que mora em cima dela, igual no mestre (`tokensRenderer.ts`)
 * e na jogadora (`player/vista/fichas.ts`). De baixo para cima: o disco ou a cabeça que sai da moldura (`VistaDaMoldura.cabeca`),
 * as marcas de condição, os selos com a altura ("▲ 2"), o balão da fala e o número do arrasto. Cada um pergunta aqui onde
 * o de baixo acaba; quem partia do raio do disco escrevia em cima do rosto.
 */

/** Do casco ao número da altura: a folga de sempre é uma parte do raio, e o raio de uma nave o deixaria a casas dela. */
const FOLGA_NO_CORPO_PX = 8

/** O y do que a ficha tem mais alto: o disco, a `cabeca` que passa dele e, por cima, as marcas e os selos à vista. */
export function topoDaFicha(raio: number, porCima: readonly (Graphics | Text | null)[], cabeca: number | null): number {
  let topo = Math.min(-raio, cabeca ?? -raio)
  for (const peca of porCima) {
    if (peca === null || !peca.visible) continue
    if (peca instanceof Text) {
      if (peca.text !== '') topo = Math.min(topo, peca.position.y - peca.height)
      continue
    }
    const caixa = peca.getLocalBounds()
    if (caixa.height > 0) topo = Math.min(topo, caixa.y)
  }
  return topo
}

/** O y do pé dos selos. Sem personagem que sai da moldura, o de sempre, contado do disco. `noCorpo`: a arte do veículo, e a folga não cresce com ele. */
export function peDosSelos(raio: number, marcas: Graphics, cabeca: number | null, noCorpo = false): number {
  const deSempre = -raio - (noCorpo ? FOLGA_NO_CORPO_PX : folgaDosSelos(raio))
  return cabeca === null ? deSempre : Math.min(deSempre, topoDaFicha(raio, [marcas], cabeca) - FOLGA_DOS_SELOS_PX)
}
