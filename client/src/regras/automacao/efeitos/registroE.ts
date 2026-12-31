/** A AUTOMAÇÃO DOS ACIONÁVEIS, os efeitos do pino (31/12/2026): o registro tipo → aplicador dos efeitos 15 a 23. A junção é `indice.ts`. */
import type { TipoDeEfeito } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { TipoDoEfeitoDoPino } from '../doPino'
import type { MundoDaAutomacao } from '../mundo'
import { efeitoDeRevelar, efeitoDoPino } from './doPino'

export const APLICADORES_DO_PINO: Readonly<Partial<Record<TipoDeEfeito, AplicadorDeEfeitos<MundoDaAutomacao>>>> = {
  mostrar: efeitoDoPino,
  som: efeitoDoPino,
  darItem: efeitoDoPino,
  guardar: efeitoDoPino,
  aparecer: efeitoDoPino,
  batalha: efeitoDoPino,
  avisarMestre: efeitoDoPino,
  levar: efeitoDoPino,
  revelar: efeitoDeRevelar,
} satisfies Record<TipoDoEfeitoDoPino | 'revelar', AplicadorDeEfeitos<MundoDaAutomacao>>
