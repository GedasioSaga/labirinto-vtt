/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (b): o registro tipo → aplicador dos efeitos 1 a 6 (estado, nível, enchente,
 * comporta, porta, luz), todos sobre o `MundoDaAutomacao` (`../mundo.ts`). A fatia (c) faz o `registroC.ts` dos efeitos
 * 7 a 12; a junção num registro só, e o aplicador que despacha por `efeito.tipo`, é da fatia (e).
 */
import type { TipoDeEfeito } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MundoDaAutomacao } from '../mundo'
import { efeitoDeNivel } from './agua'
import { efeitoDeComporta } from './comporta'
import { efeitoDeEnchente } from './enchente'
import { efeitoDeEstado } from './estado'
import { efeitoDeLuz } from './luz'
import { efeitoDePorta } from './porta'

/** Um aplicador por tipo de efeito; o tipo ausente não tem aplicador (o passo não roda). */
export type RegistroDeEfeitos = Readonly<Partial<Record<TipoDeEfeito, AplicadorDeEfeitos<MundoDaAutomacao>>>>

/** Os tipos desta fatia. */
export type TipoDaFatiaB = 'estado' | 'nivel' | 'enchente' | 'comporta' | 'porta' | 'luz'

export const APLICADORES_DA_FATIA_B: RegistroDeEfeitos = {
  estado: efeitoDeEstado,
  nivel: efeitoDeNivel,
  enchente: efeitoDeEnchente,
  comporta: efeitoDeComporta,
  porta: efeitoDePorta,
  luz: efeitoDeLuz,
} satisfies Record<TipoDaFatiaB, AplicadorDeEfeitos<MundoDaAutomacao>>
