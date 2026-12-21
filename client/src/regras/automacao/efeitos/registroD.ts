/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (D) (21/12/2026; plano `docs/planos/ralo-que-suga/PLANO.md` §2): o registro
 * tipo → aplicador do efeito 13, o ralo que suga o gás. Fica à parte de B e C para as fatias não dependerem uma da
 * outra; a junção é `indice.ts`.
 */
import type { TipoDeEfeito } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MundoDaAutomacao } from '../mundo'
import { efeitoDeRalo } from './ralo'

/** Os tipos desta fatia. */
export type TipoDaFatiaD = 'ralo'

export const APLICADORES_DA_FATIA_D: Readonly<Partial<Record<TipoDeEfeito, AplicadorDeEfeitos<MundoDaAutomacao>>>> = {
  ralo: efeitoDeRalo,
} satisfies Record<TipoDaFatiaD, AplicadorDeEfeitos<MundoDaAutomacao>>
