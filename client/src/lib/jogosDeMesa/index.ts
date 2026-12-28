/**
 * Porta de entrada dos motores de jogos de mesa.
 *
 * `jogosDeMesa` é o catálogo por id. O host usa o motor certo pelo id que vem
 * no desafio; a tela usa os tipos de cada jogo para desenhar a visão. O pôquer
 * não nasceu no estúdio: mora em `regras/cassino/poquer/` e só se registra aqui.
 */

import type { IdDoJogo, JogoDeMesa } from './contrato.ts'
import { blackjack } from './blackjack.ts'
import { buraco } from './buraco.ts'
import { damas } from './damas.ts'
import { domino } from './domino.ts'
import { poquer } from '../../regras/cassino/poquer/partida.ts'
import { truco } from './truco.ts'
import { uno } from './uno.ts'
import { xadrez } from './xadrez.ts'

export type { IdDoJogo, JogoDeMesa, OpcaoDoJogo, OpcoesDaPartida, Resultado, RespostaDoLance } from './contrato.ts'
export type { Carta } from './cartas.ts'
export type { EstadoXadrez, LanceXadrez, VisaoXadrez, PecaXadrez, PecaPromocao, LanceFeitoXadrez } from './xadrez.ts'
export type { EstadoDamas, LanceDamas, VisaoDamas, PecaDamas, LanceFeitoDamas } from './damas.ts'
export type { EstadoDomino, LanceDomino, VisaoDomino, PecaDomino, LadoDaMesa, LanceFeitoDomino } from './domino.ts'
export type { CorDoUno, EstadoUno, EventoUno, FaceDoUno, FimDaRodada, LanceUno, VisaoUno } from './uno.ts'
export type { DesfechoBlackjack, EstadoBlackjack, EventoBlackjack, FaseBlackjack, JogadorBlackjack, LanceBlackjack, MaoBlackjack, VisaoBlackjack } from './blackjack.ts'
export type { ContaDaMao, DuplaDoBuraco, EstadoBuraco, EventoBuraco, FaseBuraco, FimDaMaoDeBuraco, LanceBuraco, VisaoBuraco } from './buraco.ts'
export type { EstadoPoquer, EventoPoquer, FasePoquer, LancePoquer, PotePago, SituacaoPoquer } from '../../regras/cassino/poquer/estado.ts'
export type { JogadorVisto, VisaoPoquer } from '../../regras/cassino/poquer/visao.ts'
export type { Dupla, EstadoTruco, EventoTruco, FimDaMao, JogadaVista, LanceTruco, VisaoTruco } from './truco.ts'
export { xadrez, damas, domino, uno, truco, blackjack, buraco, poquer }

export const jogosDeMesa: Record<IdDoJogo, JogoDeMesa<unknown, unknown, unknown>> = {
  xadrez,
  damas,
  domino,
  uno,
  truco,
  blackjack,
  buraco,
  poquer,
}
