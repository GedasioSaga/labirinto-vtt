import type { QuantidadeDoInterior } from './arranjo'

/*
 * A QUANTIDADE (Pouca, Média, Muita) numa conta só (20/12/2026). Desde 24/12/2026 o Mobiliar de um cômodo arranja sempre
 * a Média e tira ou põe peças na sala pronta (`quantidadeNaSala.ts`); a conta daqui vale para quem chama o arranjo com a
 * quantidade, hoje a Casa inteira. A escolha (`OpcoesDoArranjo.quantidade`) vale no arranjo peça a peça (`arranjo.ts`, as
 * cópias acima do mínimo de cada peça) e nas 8 arrumações das referências (`arrumacoes.ts`), sobre a régua de peças da
 * sala: a Pouca tira peças de completar, a Muita põe mais até o teto da régua, a Média (e a quantidade ausente) é o alvo
 * de sempre, sem mudar nada. O foco, a obrigatória da variante e a chegada a pé não dependem do alvo: cada arrumação os
 * põe antes de completar.
 */

/** Quanto a quantidade multiplica as peças a mais (as acima do mínimo; numa arrumação, as acima do piso da régua). */
export const FATOR_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0.5, media: 1, cheia: 1.6 }

/** A Pouca tira e a Muita põe pelo menos isto (se o piso e o teto da régua deixam): a escolha sempre se vê. */
const PASSO_MINIMO = 1

/** A régua de uma arrumação em peças, já na sala: o piso, o alvo de hoje (o da Média) e o teto. */
export interface ReguaEmPecas {
  readonly piso: number
  readonly alvo: number
  readonly teto: number
}

/**
 * O alvo de peças da arrumação pela quantidade: Média ou ausente = o alvo, igual; Pouca = o piso mais metade do que o
 * alvo passa dele, pelo menos 1 a menos e nunca abaixo do piso; Muita = o piso mais 1,6 vez o que o alvo passa dele,
 * pelo menos 1 a mais e nunca acima do teto.
 */
export function alvoDaQuantidade(regua: ReguaEmPecas, quantidade?: QuantidadeDoInterior): number {
  const { piso, alvo, teto } = regua
  if (quantidade === undefined || quantidade === 'media') return alvo
  const acima = Math.max(0, alvo - piso)
  if (quantidade === 'pouca') return Math.min(alvo, Math.max(piso, Math.min(alvo - PASSO_MINIMO, piso + Math.floor(acima * FATOR_DA_QUANTIDADE.pouca))))
  return Math.max(alvo, Math.min(teto, Math.max(alvo + PASSO_MINIMO, piso + Math.ceil(acima * FATOR_DA_QUANTIDADE.cheia))))
}

/**
 * Até onde vai o APOIO de uma arrumação (a peça de completar que ela põe depois da própria lista, de hoje até o piso
 * da régua e mais a folga): na Muita, até o alvo dela, quando ele passa (a lista acaba antes do alvo); na Pouca e na
 * Média, o de hoje.
 */
export function apoioDaQuantidade(apoioDeHoje: number, alvo: number, quantidade?: QuantidadeDoInterior): number {
  return quantidade === 'cheia' ? Math.max(apoioDeHoje, alvo) : apoioDeHoje
}
