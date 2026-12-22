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

/** Casas decimais que sobram na conta em passos: tira a sobra do ponto flutuante (7 x 0,05 dá 0,35000000000000003). */
const CASAS_DECIMAIS_DO_PASSO = 6

/**
 * Como `limitarNaFaixa`, em passos: 0,05 para fração, 0,5 para meia casa (a de cima arredonda para inteiro, e 0,35
 * viraria 0). Torto = o padrão da faixa.
 */
export function limitarComPasso(valor: number, faixa: Faixa, passo: number): number {
  if (!Number.isFinite(valor)) return faixa.padrao
  const noPasso = Number((Math.round(valor / passo) * passo).toFixed(CASAS_DECIMAIS_DO_PASSO))
  return Math.min(faixa.maximo, Math.max(faixa.minimo, noPasso))
}
