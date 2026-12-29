/** Os outros CAIXOTES DE FERRAMENTAS: o fechado e o tombado. */
import { montarCaixoteFechado, montarCaixoteTombado } from '../caixoteDeFerramentas'
import type { VersoesDesenhadas } from '.'

export const versoesDoCaixoteDeFerramentas = { fechado: montarCaixoteFechado, tombado: montarCaixoteTombado } as const satisfies VersoesDesenhadas
