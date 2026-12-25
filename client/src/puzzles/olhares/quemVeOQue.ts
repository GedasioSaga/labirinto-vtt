/**
 * DE QUEM É CADA PEDAÇO (Cada um vê uma parte, 24/12/2026). O pedaço é do
 * JOGADOR e não da ficha: ele fica com ele enquanto o puzzle durar, também
 * quando cai e volta. Quem guarda os donos é a sessão do mestre
 * (`net/sessao/olharesNaSessao.ts`); aqui mora só a regra, pura.
 */
import type { OlharDeQuemVe, OlharesDoPuzzle, PedacosDosOlhares } from '../tipos'

/** O pedaço de cada jogador (o id dele na mesa). */
export type DonosDosPedacos = ReadonlyMap<string, number>

/** Quem está com o puzzle aberto agora, com o nome que a mesa lê. */
export type PresentesNoPuzzle = ReadonlyMap<string, string>

/**
 * O pedaço de quem chega: o primeiro que ninguém tem; todos com dono, o que tem
 * menos gente presente (o de quem caiu ou saiu vem antes); empate, o primeiro.
 */
export function pedacoParaQuemChega(pedacos: PedacosDosOlhares, donos: DonosDosPedacos, presentes: PresentesNoPuzzle): number {
  const lista = Array.from({ length: pedacos }, (_, i) => i)
  const semDono = lista.find((pedaco) => ![...donos.values()].includes(pedaco))
  if (semDono !== undefined) return semDono
  const gente = lista.map((pedaco) => [...donos].filter(([id, dele]) => dele === pedaco && presentes.has(id)).length)
  return gente.indexOf(Math.min(...gente))
}

/** Os pedaços que ninguém presente tem agora. */
export function pedacosSemGente(pedacos: PedacosDosOlhares, donos: DonosDosPedacos, presentes: PresentesNoPuzzle): number[] {
  const cobertos = new Set([...donos].filter(([id]) => presentes.has(id)).map(([, pedaco]) => pedaco))
  return Array.from({ length: pedacos }, (_, i) => i).filter((pedaco) => !cobertos.has(pedaco))
}

/** O que `jogador` vê agora. Sem pedaço guardado, nada se abre. */
export function olharDoJogador(olhares: Pick<OlharesDoPuzzle, 'pedacos' | 'faltaGente'>, donos: DonosDosPedacos, presentes: PresentesNoPuzzle, jogador: string): OlharDeQuemVe {
  const meu = donos.get(jogador) ?? null
  const sobram = pedacosSemGente(olhares.pedacos, donos, presentes)
  const quem = Array.from({ length: olhares.pedacos }, (_, pedaco) => [...donos].flatMap(([id, dele]) => (dele === pedaco && presentes.has(id) ? [presentes.get(id) ?? ''] : [])))
  if (meu === null) return { meu: null, vejo: [], livres: [], quem }
  return {
    meu,
    vejo: olhares.faltaGente === 'tudo' ? [...new Set([meu, ...sobram])].sort((a, b) => a - b) : [meu],
    livres: olhares.faltaGente === 'troca' ? sobram.filter((pedaco) => pedaco !== meu) : [],
    quem,
  }
}

/** Os donos depois de `jogador` pegar o pedaço `pedaco`; `null` = não pode (a regra está desligada, ou alguém presente está com ele). */
export function comTrocaDeLado(olhares: Pick<OlharesDoPuzzle, 'pedacos' | 'faltaGente'>, donos: DonosDosPedacos, presentes: PresentesNoPuzzle, jogador: string, pedaco: number): Map<string, number> | null {
  if (!olharDoJogador(olhares, donos, presentes, jogador).livres.includes(pedaco)) return null
  return new Map([...donos, [jogador, pedaco]])
}
