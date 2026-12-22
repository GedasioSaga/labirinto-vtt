import type { Faixa } from '../faixa'

/*
 * OS LIMITES DOS AJUSTES DO ARRANJO (interiores prontos): as faixas dos números que o mestre mexe nos "Ajustes do
 * arranjo". Moram num arquivo sem dependência para a leitura de "Meus arranjos" (`meusArranjos.ts`, chamada pelo
 * `lib/adventure.ts`, que o jogador também importa) não puxar a regra inteira; `arranjo.ts`, `faixaLivre.ts` e
 * `salaGrande.ts` reexportam cada uma.
 */

/** Teto de peças por cômodo (as cadeiras contam). */
export const TETO_DE_PECAS: Faixa = { minimo: 8, maximo: 40, padrao: 24 }

/** Profundidade da frente de cada porta, em casas. */
export const FAIXA_DA_PORTA: Faixa = { minimo: 1, maximo: 3, padrao: 1 }

/** De quantas vezes a área ideal a sala conta como grande: 2 a 6, padrão 2. */
export const SALA_GRANDE: Faixa = { minimo: 2, maximo: 6, padrao: 2 }

/** ACABAMENTO (22/12/2026, item 15): até quantas coisas em cima de cada móvel. */
export const COISAS_EM_CIMA: Faixa = { minimo: 1, maximo: 6, padrao: 3 }

/** ACABAMENTO (22/12/2026, item 16): quanto encher a sala na Muita, em %. */
export const ENCHER_POR_CENTO: Faixa = { minimo: 50, maximo: 150, padrao: 100 }
