import type { Periodo } from '../map'

/**
 * O JEITO E O DIA DE UMA FICHA COM VIDA (R2 da rotina de NPC, `docs/planos/imersao/ROTINA-ARQUITETURA.md` §5).
 * Moram no `Token.vida` (`types/mapa/vida.ts`), que é só do mestre: nada daqui vai ao jogador (`tokenForPlayer` é
 * lista branca). Tudo opcional: a ficha com vida do R0 (sem jeito) segue passeando na sala dela.
 *
 * O jeito dá o dia de fábrica e a velocidade (`regras/vida/jeitos.ts`); o dia guarda o que ela faz e onde, de Dia,
 * de Tarde e de Noite, com o lugar já achado pelo palpite (`lib/vida/jeitos/palpite.ts`).
 */

/** Os 5 jeitos do protótipo aprovado (`docs/design/imersao/rotina/vida.js`, `JEITOS`). */
export const JEITOS_DA_FICHA = ['guarda', 'trabalhador', 'vendedor', 'morador', 'bicho'] as const
export type JeitoDaFicha = (typeof JEITOS_DA_FICHA)[number]

/** O que ela faz numa hora do dia (o `FAZ` do protótipo; `passeia` é o `vaga` de lá). */
export const FAZERES_DO_DIA = ['ronda', 'fica', 'trabalha', 'atende', 'conversa', 'passeia', 'dorme'] as const
export type FazerDoDia = (typeof FAZERES_DO_DIA)[number]

/** Um ponto em px de mundo. */
export interface PontoDoDia {
  x: number
  y: number
}

/**
 * ONDE ela faz o que faz:
 * - `ponto`: fica num ponto (o lugar onde o mestre a pôs, quando o palpite não achou móvel);
 * - `movel`: junto de um objeto do mapa (`Prop.id`), de pé no lugar livre ao lado dele (`x`, `y`, achado no palpite);
 * - `ronda`: anda de ponto em ponto, em ordem, e volta ao primeiro;
 * - `sala`: passeia numa Sala (id da `Region` com `room`);
 * - `perto`: passeia até `raio` casas de um ponto (o bicho).
 */
export type OndeDoDia =
  | { t: 'ponto'; x: number; y: number }
  | { t: 'movel'; id: string; x: number; y: number }
  | { t: 'ronda'; pontos: PontoDoDia[] }
  | { t: 'sala'; id: string }
  | { t: 'perto'; x: number; y: number; raio: number }

/** Uma hora do dia: o que faz e onde. */
export interface LinhaDoDia {
  faz: FazerDoDia
  onde: OndeDoDia
}

/**
 * O DIA DELA: uma linha por período da sessão (`periodoDaSessao`). `sempreIgual` liga o "Sempre igual, o dia todo"
 * do protótipo (a linha do Dia vale nas três horas). Ausente = desligado.
 */
export type DiaDaFicha = Record<Periodo, LinhaDoDia> & { sempreIgual?: boolean }
