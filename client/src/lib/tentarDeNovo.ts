/**
 * O PEDIDO QUE SE REPETE SOZINHO (25/12/2026): o que a página baixa durante o jogo (o motor dos móveis, a imagem de um)
 * cai com a rede e quase sempre volta logo. Quem pede espera uma promessa só: ela chega na tentativa que der certo e só
 * falha depois da última.
 */

/** Quanto esperar depois de cada falha. Ao todo, 80 s: a queda comum da rede cabe, e a sessão não fica pedindo sem fim. */
export const ESPERAS_DA_TENTATIVA_MS = [1000, 4000, 15_000, 60_000] as const

export async function tentarDeNovo<T>(pedir: () => Promise<T>): Promise<T> {
  for (const ms of ESPERAS_DA_TENTATIVA_MS) {
    try {
      return await pedir()
    } catch {
      await new Promise((passou) => setTimeout(passou, ms))
    }
  }
  return pedir()
}
