import type { FichaRecusada } from './rede'

/** O que a tela conta enquanto a volta no tempo anda (`doApp/voltarNoTempoDoApp.ts`). */
export type PassoDaVolta = 'conferindo' | 'guardando' | 'reiniciando'

/** Só há resposta quando a volta NÃO aconteceu: quando acontece, o app fecha antes. */
export type ResultadoDaVolta = { t: 'desistiu' } | { t: 'nao-voltou'; mensagem: string; fichas: readonly FichaRecusada[] }
