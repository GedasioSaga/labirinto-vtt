/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): a JUNÇÃO dos registros das fatias (b) (efeitos 1 a 6) e (c) (efeitos 7 a 12)
 * num registro só, e o aplicador que despacha cada passo pelo `efeito.tipo`. É o `AplicadorDeEfeitos<MundoDaAutomacao>`
 * que quem roda o toque (o app do mestre, `doApp/automacaoNoApp.ts`) passa ao `rodarPassos`.
 *
 * Puro. Cada registro já leva o `satisfies` dos seus tipos (`registroB.ts` e `registroC.ts`, 6 cada; `registroD.ts`, o ralo), então os 13 estão aqui.
 */
import type { EfeitoDaAutomacao } from '../../../types/map'
import type { AplicadorDeEfeitos } from '../aplicador'
import type { MundoDaAutomacao } from '../mundo'
import type { PassoDoPlano } from '../plano'
import { APLICADORES_DA_FATIA_B, type RegistroDeEfeitos } from './registroB'
import { APLICADORES_DA_FATIA_C } from './registroC'
import { APLICADORES_DA_FATIA_D } from './registroD'
import { APLICADORES_DO_PINO } from './registroE'

/** Os 24 aplicadores, um por tipo de efeito (o ralo, a passagem e o vulcão são de `registroD.ts`; os do pino, de `registroE.ts`). */
export const APLICADORES_DA_AUTOMACAO: RegistroDeEfeitos = { ...APLICADORES_DA_FATIA_B, ...APLICADORES_DA_FATIA_C, ...APLICADORES_DA_FATIA_D, ...APLICADORES_DO_PINO }

/** O aplicador do tipo; ausente (registro mexido por fora) = o passo não roda nem marca. */
function aplicadorDe(efeito: EfeitoDaAutomacao): AplicadorDeEfeitos<MundoDaAutomacao> | undefined {
  return APLICADORES_DA_AUTOMACAO[efeito.tipo]
}

/** O aplicador que despacha pelo tipo do efeito: é este que o toque usa. */
export const aplicadorDaAutomacao: AplicadorDeEfeitos<MundoDaAutomacao> = {
  valorDeAgora(efeito: EfeitoDaAutomacao, mundo: MundoDaAutomacao): string | null {
    return aplicadorDe(efeito)?.valorDeAgora(efeito, mundo) ?? null
  },
  aplicar(passo: PassoDoPlano, mundo: MundoDaAutomacao): MundoDaAutomacao {
    const aplicador = aplicadorDe(passo.efeito)
    return aplicador === undefined ? mundo : aplicador.aplicar(passo, mundo)
  },
}
