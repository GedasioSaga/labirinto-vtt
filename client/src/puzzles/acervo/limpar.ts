import type { CartaoDoPuzzle } from './agrupar'

/**
 * LIMPAR OS JOGOS DE PEÇAS SEM USO (decisão do dono, 26/12/2026). Nunca apaga peça citada: a conferência é pelo texto de
 * cada arquivo do programa, e não pelos mapas já montados, para pegar também a mochila de outra aventura, o baú aberto, a
 * vitrine da loja e o que um recurso novo passar a guardar. Na dúvida, a peça fica. Puro.
 */

/** O começo que todos os ids têm. O texto que não o traz não cita nenhum, e são quase todos os megabytes de uma campanha. */
function comecoComum(ids: readonly string[]): string {
  let comeco = ids[0] ?? ''
  for (const id of ids) while (!id.startsWith(comeco)) comeco = comeco.slice(0, -1)
  return comeco
}

/** Os ids de `ids` que algum dos textos cita. */
export function pecasCitadas(ids: readonly string[], textos: Iterable<string>): Set<string> {
  const comeco = comecoComum(ids)
  const citadas = new Set<string>()
  for (const texto of textos) if (texto.includes(comeco)) for (const id of ids) if (texto.includes(id)) citadas.add(id)
  return citadas
}

/** Em uso: um puzzle do mestre pede as peças, ou alguma delas está num mapa, num objeto ou com alguém. */
export function jogoEmUso({ tipo, pecas }: Pick<CartaoDoPuzzle, 'tipo' | 'pecas'>): boolean {
  return tipo !== 'orfao' || pecas.some(({ lugares }) => lugares.length > 0)
}

/** Os jogos que podem sair. Uma peça citada segura o jogo inteiro: sem ela, as outras não formam mais a figura. */
export function jogosSemUso({ jogos = [] }: Pick<CartaoDoPuzzle, 'jogos'>, citadas: ReadonlySet<string>): CartaoDoPuzzle[] {
  return jogos.filter((jogo) => !jogoEmUso(jogo) && jogo.pecas.every(({ itemId }) => !citadas.has(itemId)))
}
