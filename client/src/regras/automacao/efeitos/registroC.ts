/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (c): o registro tipo → aplicador dos efeitos 7 a 12 (vapor ou fumaça, gás pintado,
 * esteira, relógio, aviso, versão do objeto), todos sobre o `MundoDaAutomacao` (`../mundo.ts`). A fatia (b) tem o
 * `registroB.ts` dos efeitos 1 a 6; a junção num registro só, e o aplicador que despacha por `efeito.tipo`, é da
 * fatia (e). O tipo do registro é o mesmo do `RegistroDeEfeitos` de lá, escrito aqui para as duas fatias não
 * dependerem uma da outra.
 */
import type { TipoDeEfeito } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MundoDaAutomacao } from '../mundo'
import { efeitoDeAviso } from './avisar'
import { efeitoDeEsteira } from './esteira'
import { efeitoDeGas } from './gas'
import { efeitoDeRelogio } from './relogio'
import { efeitoDeVapor } from './vapor'
import { efeitoDeVersao } from './versaoDoObjeto'

/** Os tipos desta fatia. */
export type TipoDaFatiaC = 'perigo' | 'gas' | 'esteira' | 'relogio' | 'avisar' | 'versao'

export const APLICADORES_DA_FATIA_C: Readonly<Partial<Record<TipoDeEfeito, AplicadorDeEfeitos<MundoDaAutomacao>>>> = {
  perigo: efeitoDeVapor,
  gas: efeitoDeGas,
  esteira: efeitoDeEsteira,
  relogio: efeitoDeRelogio,
  avisar: efeitoDeAviso,
  versao: efeitoDeVersao,
} satisfies Record<TipoDaFatiaC, AplicadorDeEfeitos<MundoDaAutomacao>>
