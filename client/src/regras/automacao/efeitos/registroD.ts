/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (D) (21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md` §2): o registro
 * tipo → aplicador do efeito 13, o ralo que suga o gás, e do 14, a grade que abre e fecha. Fica à parte de B e C para as fatias não dependerem uma da
 * outra; a junção é `indice.ts`.
 */
import type { TipoDeEfeito } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MundoDaAutomacao } from '../mundo'
import { efeitoDePassagem } from './passagem'
import { efeitoDeRalo } from './ralo'

/** Os tipos desta fatia. */
export type TipoDaFatiaD = 'ralo' | 'passagem'

export const APLICADORES_DA_FATIA_D: Readonly<Partial<Record<TipoDeEfeito, AplicadorDeEfeitos<MundoDaAutomacao>>>> = {
  ralo: efeitoDeRalo,
  passagem: efeitoDePassagem,
} satisfies Record<TipoDaFatiaD, AplicadorDeEfeitos<MundoDaAutomacao>>
