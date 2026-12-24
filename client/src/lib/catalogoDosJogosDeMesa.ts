import type { IdDoJogo, JogoDeMesa } from './jogosDeMesa/contrato'
import { jogosDeMesa } from './jogosDeMesa/index'

/** Desligar tira o Uno da lista de jogos de toda mesa, sem mexer em mais nada. */
const UNO_NA_MESA = true
const { uno: _uno, ...semUno } = jogosDeMesa

/**
 * JOGOS DE MESA: id do jogo → motor (docs/design/jogos-de-mesa/PLANO.md §6).
 *
 * Mora fora de `lib/jogosDeMesa/` porque aquela pasta é a cópia do motor do
 * estúdio, sem mudar nada (confira com `cmp`). O host escolhe o motor por
 * aqui (fatia F8, no lugar do motor de mentira de `jogoDeMesaNoHost`); a tela
 * usa os tipos de cada jogo direto de `lib/jogosDeMesa/index`.
 */
export const catalogoDosJogosDeMesa: Readonly<Partial<Record<IdDoJogo, JogoDeMesa<unknown, unknown, unknown>>>> = UNO_NA_MESA ? jogosDeMesa : semUno
