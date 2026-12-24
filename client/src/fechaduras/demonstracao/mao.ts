/**
 * "VER COMO É" (24/12/2026, pedido do dono de quando não passou de um jogo: "coloque um botão de ver como é"). A MÃO é quem
 * joga a demonstração: a cada quadro olha a partida e diz o gesto, ou nada. A tela é a de verdade, a regra é a de verdade
 * (`<tipo>/logica.ts`); a mão só aperta no lugar da pessoa. Mudou o número do jogo, a demonstração muda junto.
 */
export type Mao<P, G> = (partida: P, dt: number) => G | null

/** O jogo sem tela, para a prova: a mesma mão, em quadros do tamanho que a tela tiver. */
export interface JogoSemTela<P, G> {
  comecar: (semente: number) => P
  andar: (partida: P, ms: number) => P
  fazer: (partida: P, gesto: G) => P
  /** `null` = ainda joga. */
  fim: (partida: P) => 'venceu' | 'falhou' | null
}

/** Uma demonstração tem de caber em 15 segundos (pedido); quatro vezes isso é só o freio do laço. */
export const TETO_DA_DEMONSTRACAO_MS = 15_000
const FREIO_MS = TETO_DA_DEMONSTRACAO_MS * 4

export function jogarSozinha<P, G>(jogo: JogoSemTela<P, G>, mao: Mao<P, G>, semente: number, quadroMs: number): { venceu: boolean; ms: number } {
  let partida = jogo.comecar(semente)
  let ms = 0
  while (jogo.fim(partida) === null && ms < FREIO_MS) {
    partida = jogo.andar(partida, quadroMs)
    ms += quadroMs
    const gesto = mao(partida, quadroMs)
    if (gesto !== null) partida = jogo.fazer(partida, gesto)
  }
  return { venceu: jogo.fim(partida) === 'venceu', ms }
}

/** Quanto a mão espera: para olhar antes do primeiro gesto e entre um e outro, para dar tempo de ler. */
export const OLHAR_ANTES_MS = 1_200
export const ENTRE_GESTOS_MS = 450
/** Do sinal até soltar: rápido como gente, para a mão mostrar o tempo certo, não um truque. */
export const REACAO_DA_MAO_MS = 160
