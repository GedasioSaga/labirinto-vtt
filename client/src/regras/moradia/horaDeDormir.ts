import type { Periodo } from '../../types/map'

/** À noite, se dá; senão de dia, senão à tarde. */
const ORDEM_DO_SONO: readonly Periodo[] = ['noite', 'dia', 'tarde']

/**
 * A HORA DE DORMIR de quem cuida de uma loja: a primeira em que ela está fechada. Aberta o dia todo (ou sem loja nenhuma, `abre` vazio), a
 * noite. Uma conta só para o morador (`lib/vida/moradores/passo.ts`) e para a ficha que nasceu dele (`lib/vida/gente/horasDoLojista.ts`).
 */
export function horaDeDormir(abre: readonly Periodo[]): Periodo {
  return ORDEM_DO_SONO.find((p) => !abre.includes(p)) ?? 'noite'
}
