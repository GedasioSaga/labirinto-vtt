import type { IdDoJogo, JogoDeMesa } from './jogosDeMesa/contrato'
import { jogosDeMesa } from './jogosDeMesa/index'

/** Desligar tira o jogo da lista de toda mesa, sem mexer em mais nada. */
const UNO_NA_MESA = true
const TRUCO_NA_MESA = true
const BLACKJACK_NA_MESA = true
/** Escondido até a jornada só de cliques passar, do convite ao placar. */
const BURACO_NA_MESA = false
const { uno, truco, blackjack, buraco, ...deSempre } = jogosDeMesa

/**
 * JOGOS DE MESA: id do jogo → motor (docs/design/jogos-de-mesa/PLANO.md §6).
 *
 * Mora fora de `lib/jogosDeMesa/` porque aquela pasta é a cópia do motor do
 * estúdio, sem mudar nada (confira com `cmp`). O host escolhe o motor por
 * aqui (fatia F8, no lugar do motor de mentira de `jogoDeMesaNoHost`); a tela
 * usa os tipos de cada jogo direto de `lib/jogosDeMesa/index`.
 */
export const catalogoDosJogosDeMesa: Readonly<Partial<Record<IdDoJogo, JogoDeMesa<unknown, unknown, unknown>>>> = {
  ...deSempre,
  ...(UNO_NA_MESA ? { uno } : {}),
  ...(TRUCO_NA_MESA ? { truco } : {}),
  ...(BLACKJACK_NA_MESA ? { blackjack } : {}),
  ...(BURACO_NA_MESA ? { buraco } : {}),
}
