/** Os efeitos que só o pino oferece e que a sessão executa: quais são, e o tipo deles. */
import type { EfeitoDaAutomacao, TipoDeEfeito } from '../../types/map'

export type TipoDoEfeitoDoPino = 'mostrar' | 'som' | 'darItem' | 'guardar' | 'aparecer' | 'batalha' | 'avisarMestre' | 'levar'
export type EfeitoDoPino = Extract<EfeitoDaAutomacao, { tipo: TipoDoEfeitoDoPino }>

const TIPOS: ReadonlySet<TipoDeEfeito> = new Set<TipoDoEfeitoDoPino>(['mostrar', 'som', 'darItem', 'guardar', 'aparecer', 'batalha', 'avisarMestre', 'levar'])
export const ehEfeitoDoPino = (efeito: EfeitoDaAutomacao): efeito is EfeitoDoPino => TIPOS.has(efeito.tipo)
