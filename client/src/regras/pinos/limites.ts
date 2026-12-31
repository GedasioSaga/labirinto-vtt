/** Os números do pino novo, num lugar só: a regra, a leitura do disco, a rede e o cartão usam os mesmos. */
import type { Faixa } from '../faixa'

/** "Chegar a N casas" e "aparece a N casas". 0 = pisar nele (ou só quando uma frase mandar, no escondido). */
export const CASAS_DO_PINO: Faixa = { minimo: 0, maximo: 20, padrao: 3 }
export const MINUTOS_DO_PINO: Faixa = { minimo: 1, maximo: 600, padrao: 10 }
export const FRASES_DO_PINO_MAX = 12
export const LEMBRETE_DO_PINO_MAX = 80
/** A nota que ela escreve no pino. */
export const NOTA_DO_PINO_MAX = 400
