import { MARCA_DESENHADA_CASAS } from '../gente/bonecoDaGente'

/*
 * O LUGAR DO BALÃO DA FALA (B32, 29/12/2026). A marca "?" ou "!" do guarda mora na camada da vida, por baixo das fichas, e o
 * balão, na ficha: a frase do guarda cobria a marca dele, e a da vizinha também. Quem sai do lugar é o balão, que sobe até
 * não tapar nenhuma. Puro, em px de mundo; quem desenha é `balaoDaFala.ts`, e quem junta as marcas da cena, `falasNaCena.ts`.
 */

/** Uma caixa em px de mundo. */
export interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** O que a marca pinta sobre a cabeça de quem está em `ponto`. */
export function caixaDaMarca(ponto: { x: number; y: number }, casa: number): Caixa {
  const { meiaLargura, topo, pe } = MARCA_DESENHADA_CASAS
  return { x1: ponto.x - meiaLargura * casa, x2: ponto.x + meiaLargura * casa, y1: ponto.y + topo * casa, y2: ponto.y + pe * casa }
}

/**
 * O y da ponta do bico: `ponta`, ou mais acima, até o balão (`largura` por `altura`, com o meio no x 0) não tapar nenhuma das
 * `marcas`. Tudo contado do centro da ficha. Cada volta passa por cima das que tapava, e elas não voltam: acaba sempre.
 */
export function pontaLivre(ponta: number, { largura, altura }: { largura: number; altura: number }, marcas: readonly Caixa[], folga: number): number {
  let y = ponta
  for (;;) {
    const tapadas = marcas.filter((m) => m.x1 < largura / 2 && m.x2 > -largura / 2 && m.y1 < y && m.y2 > y - altura)
    if (tapadas.length === 0) return y
    y = Math.min(...tapadas.map((m) => m.y1)) - folga
  }
}
