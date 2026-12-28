/**
 * O RITMO DO BINGO, igual para o mestre, que canta, e para a página, que mostra a bola chegando. O vão entre uma bola e a outra
 * só depende do que todo mundo vê (o prêmio em jogo e quantas saíram): se mudasse quando alguém está por uma, o relógio
 * contaria a cartela dos outros.
 */
import type { PremioDoBingo } from './cartela'

export const RITMOS_DO_BINGO = ['calmo', 'normal', 'rapido'] as const
export type RitmoDoBingo = (typeof RITMOS_DO_BINGO)[number]
const VEZES_O_VAO: Readonly<Record<RitmoDoBingo, number>> = { calmo: 1.35, normal: 1, rapido: 0.65 }

/** Devagar enquanto a bola pode decidir; depressa no meio, em que ninguém está perto do bingo. */
const VAO_MS = 3_400
const VAO_DO_MEIO_MS = 1_900
const O_MEIO_ACABA_NA = 52

/** Da bola cantada até a próxima. `sairam` = quantas já saíram. */
export function vaoMs(premio: PremioDoBingo, sairam: number, ritmo: RitmoDoBingo): number {
  const vao = premio === 'bingo' && sairam < O_MEIO_ACABA_NA ? VAO_DO_MEIO_MS : VAO_MS
  return Math.round(vao * VEZES_O_VAO[ritmo])
}

/** Todos já têm cartela: a venda ainda espera isto, contado da última compra, para dar tempo de ver a cartela e trocar. */
export const PRONTOS_MS = 5_000

/** Do globo até a bola estar grande na tela: antes disso ninguém leu o número. */
export const vooMs = (vao: number): number => Math.min(700, Math.round(vao * 0.35))
/** O voo da última bola desta mesa, pelo que todo mundo vê dela. */
export const vooDaVez = ({ premio, sairam, ritmo = 'normal' }: { premio: PremioDoBingo; sairam: readonly number[]; ritmo?: RitmoDoBingo }): number => vooMs(vaoMs(premio, sairam.length, ritmo))

/** Gritaram: o globo para, e quem fechou com a mesma bola ainda reparte. */
export const CONFERE_MS = 3_000
/** Entre a linha paga e a bola seguinte. */
export const RESPIRO_MS = 2_000
/** O resultado fica na tela antes de a venda abrir de novo. */
export const FIM_MS = 9_000
/** Saíram as 75 e ninguém gritou: a casa espera isto e fecha. */
export const SEM_GRITO_MS = 20_000
/** Quando é o mestre quem canta: entre um toque e o outro, para a bola de antes ser lida. */
export const ENTRE_TOQUES_MS = 1_500

/** Quantas bolas quem gritou à toa fica sem poder gritar, de fábrica, e o que o mestre pode escolher. */
export const CASTIGO = 3
export const CASTIGO_MAX = 10
