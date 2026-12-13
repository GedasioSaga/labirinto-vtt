import type { RegionPoint } from '../types/map'
import type { Box } from './nevoa/caixas'

/**
 * O CONHECIDO DO JOGADOR, COM A RECUSA POR CAIXA (0.6.39).
 *
 * O recorte pergunta "ele conhece este ponto?" para cada célula do mar e cada
 * ponto dos traços de pincel do mapa inteiro, a cada passo da ficha, e quase
 * tudo está longe do que ele viu. A pergunta leva junto `talvezNaCaixa`: quem
 * tem muitos pontos seguidos pergunta pela caixa deles primeiro.
 *
 * A caixa só RECUSA. Nada sai para o jogador por causa dela: o ponto da caixa
 * que pode ser conhecido ainda é perguntado um a um.
 */
export interface Conhecido {
  (p: RegionPoint): boolean
  /**
   * `false` = nenhum ponto da caixa (borda incluída) é conhecido. `true` = talvez: pergunte ponto a ponto. Sem este
   * campo (pergunta simples, cache desligado), é sempre talvez. Vale só para o recorte que montou a pergunta.
   */
  talvezNaCaixa?: (minX: number, minY: number, maxX: number, maxY: number) => boolean
}

/** A caixa dos pontos, com `folga` para todo lado. Coordenada torta deixa a caixa torta, e ela nunca recusa (`talvezConhecido`). */
export function caixaDosPontos(pontos: readonly RegionPoint[], folga = 0): Box {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const { x, y } of pontos) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  return { minX: minX - folga, minY: minY - folga, maxX: maxX + folga, maxY: maxY + folga }
}

/** Quantos pontos seguidos de um caminho (ou de uma margem) dividem uma caixa. */
export const PONTOS_POR_TRECHO = 16

/** Uma caixa por trecho: a do ponto i é a `Math.floor(i / PONTOS_POR_TRECHO)`. */
export function caixasDosTrechos(pontos: readonly RegionPoint[], folga = 0): Box[] {
  const caixas: Box[] = []
  for (let i = 0; i < pontos.length; i += PONTOS_POR_TRECHO) caixas.push(caixaDosPontos(pontos.slice(i, i + PONTOS_POR_TRECHO), folga))
  return caixas
}

/** Algum ponto da caixa pode ser conhecido? */
export function talvezConhecido(conhece: Conhecido, { minX, minY, maxX, maxY }: Box): boolean {
  return conhece.talvezNaCaixa === undefined || !(minX <= maxX && minY <= maxY) || conhece.talvezNaCaixa(minX, minY, maxX, maxY)
}
