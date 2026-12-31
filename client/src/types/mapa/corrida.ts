/** A CORRIDA DE ANIMAIS (31/12/2026): o que o mestre escolhe na ficha da pista, e a largada, que só existe com o app aberto. */

export const TETO_DE_ANIMAIS = 6
export const PISO_DE_ANIMAIS = 2
export const FAIXA_DE_VOLTAS = { piso: 1, teto: 3 } as const
export const FAIXA_DE_SEGUNDOS = { piso: 12, teto: 40 } as const

export interface CorridaDeAnimais {
  readonly animais: number
  readonly voltas: number
  /** Quanto o vencedor leva para chegar. */
  readonly segundos: number
  /** A raia de quem ganha, de 0 a `animais - 1`; ausente = sorteado pela semente. */
  readonly vencedor?: number
  readonly semente: number
}

/**
 * A largada dada pelo mestre. Não vai ao arquivo nem ao desfazer. `n` conta as largadas (a página sabe que é outra); `desde` = o relógio do app do
 * mestre na largada; `passo` = quantos passos de 2 s já se foram: é ele que faz a sala mandar o trecho seguinte à jogadora. `corrida` = a que largou:
 * a da ficha já é a próxima, com outro sorteio.
 */
export interface LargadaDaCorrida {
  readonly n: number
  readonly desde: number
  readonly passo: number
  readonly corrida: CorridaDeAnimais
}

/** O que vai à página da jogadora: onde cada animal está nos próximos segundos, e nada de quem vai ganhar. */
export interface CorridaNaTela {
  readonly n: number
  readonly andadoMs: number
  readonly animais: number
  /** Por animal, as voltas já dadas a cada segundo, a partir de `andadoMs`. */
  readonly nos: readonly (readonly number[])[]
}
