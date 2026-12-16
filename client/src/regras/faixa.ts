/**
 * A FAIXA DE UM NÚMERO DE FERRAMENTA: o mínimo, o máximo e o valor com que nasce, e o limite dentro dela. Um lugar só
 * para o gás (`gas.ts`: o pincel e o dano) e as poças (`pocas.ts`: escorrega e dano). Pura. A prova mora nos testes de
 * quem usa (`gas.test.ts`, `pocas.test.ts`).
 */

export interface Faixa {
  readonly minimo: number
  readonly maximo: number
  readonly padrao: number
}

/** O valor dentro da faixa, inteiro; torto (NaN, infinito) = o padrão. */
export function limitarNaFaixa(valor: number, faixa: Faixa): number {
  if (!Number.isFinite(valor)) return faixa.padrao
  return Math.min(faixa.maximo, Math.max(faixa.minimo, Math.round(valor)))
}
