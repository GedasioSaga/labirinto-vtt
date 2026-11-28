import { distanciaEmCasas, type Casa } from './area'
import type { MoverDoGolpe } from './combate'

/**
 * O DESLOCAMENTO (kit magnético, docs/design/kit-magnetico/PLANO.md D6, E3): um caminho só para o empurrão do item,
 * o Mover da técnica, a resposta da Pergunta que puxa ou empurra e o Impacto com casas. Casa por casa (na diagonal
 * quando estão na diagonal), parando antes da parede, da outra ficha e da borda do mapa; no "perto", para colado em
 * quem puxa (sem colisão). A mesa (`MesaDaBatalha.deslocarToken`), a mira e o papel do editor passam por aqui.
 *
 * Puro: sem store, sem mapa (o `passo` diz o que há na próxima casa).
 */

/** O que há na próxima casa: livre, parede no meio, fora do mapa, a própria referência (quem puxa) ou outra ficha (o token dela). */
export type PassoDoDeslocamento = 'livre' | 'parede' | 'borda' | 'colado' | { ficha: string }

/** Onde parou: no fim das casas, colado em quem puxa, antes da parede, na borda, ou antes de outra ficha (o token dela). */
export type ParadaDoDeslocamento = 'fim' | Exclude<PassoDoDeslocamento, 'livre'>

export interface CaminhoDoDeslocamento {
  /** As casas por onde passou, da primeira à última; vazia = ficou onde estava. */
  casas: Casa[]
  parou: ParadaDoDeslocamento
}

/** Para longe de quem usa (o empurrão) ou na direção dele (o puxão). */
export type RumoDoDeslocamento = 'longe' | 'perto'

/** Teto das casas de um deslocamento (o mesmo do empurrão do item). */
export const DESLOCAMENTO_MAX = 12

/** Coladas: a mesma casa ou uma das 8 em volta (a distância do xadrez). */
export function casasColadas(a: Casa, b: Casa): boolean {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) <= 1
}

/** Um passo de `de` para longe de `referencia` (ou na direção dela, `perto`); `null` = na mesma casa. */
export function passoDoRumo(referencia: Casa, de: Casa, rumo: RumoDoDeslocamento): { col: number; row: number } | null {
  const sinal = rumo === 'longe' ? 1 : -1
  const col = Math.sign(de.col - referencia.col) * sinal
  const row = Math.sign(de.row - referencia.row) * sinal
  return col === 0 && row === 0 ? null : { col: col === 0 ? 0 : col, row: row === 0 ? 0 : row }
}

/**
 * O caminho de `movido` até `casas` casas para longe de `referencia` (ou na direção dela). O lado é refeito a cada
 * casa: no "longe" dá a mesma reta do empurrão de antes (o sinal não muda andando para longe); no "perto" a ficha
 * corrige a diagonal até ficar colada. `passo(de, para)` diz o que há na próxima casa; o primeiro que não for
 * `livre` para o caminho ANTES dela.
 */
export function caminhoDoDeslocamento(referencia: Casa, movido: Casa, casas: number, rumo: RumoDoDeslocamento, passo: (de: Casa, para: Casa) => PassoDoDeslocamento): CaminhoDoDeslocamento {
  const caminho: Casa[] = []
  let atual = movido
  const teto = Math.max(0, Math.min(Math.trunc(casas), DESLOCAMENTO_MAX))
  for (let n = 0; n < teto; n += 1) {
    if (rumo === 'perto' && casasColadas(atual, referencia)) return { casas: caminho, parou: 'colado' }
    const lado = passoDoRumo(referencia, atual, rumo)
    if (lado === null) return { casas: caminho, parou: rumo === 'perto' ? 'colado' : 'fim' }
    const proxima = { col: atual.col + lado.col, row: atual.row + lado.row }
    const ha = passo(atual, proxima)
    if (ha !== 'livre') return { casas: caminho, parou: ha }
    caminho.push(proxima)
    atual = proxima
  }
  return { casas: caminho, parou: rumo === 'perto' && casasColadas(atual, referencia) ? 'colado' : 'fim' }
}

/** "1 casa", "2 casas". */
function casasEmTexto(casas: number): string {
  return `${casas} ${casas === 1 ? 'casa' : 'casas'}`
}

/** O plano do Mover ("puxa 2 casas", "empurra 1 casa", "anda até 3 casas até o alvo"): a nota sem mapa, a mira e o resumo. */
export function textoDoMover(mover: Pick<MoverDoGolpe, 'quem' | 'rumo' | 'casas'>): string {
  if (mover.quem === 'quemUsa') return `quem usa anda até ${casasEmTexto(mover.casas)} até o alvo`
  return `${mover.rumo === 'perto' ? 'puxa' : 'empurra'} ${casasEmTexto(mover.casas)}`
}

/** O que o deslocamento fez, para a linha do golpe: "puxado 2 casas, fica colado", "empurrado 1 casa (parede)", "Vagn anda 3 casas até o Goblin". */
export function textoDoDeslocamento(mover: Pick<MoverDoGolpe, 'quem' | 'rumo'>, casas: number, parou: ParadaDoDeslocamento, quemUsa: string, alvo: string): string {
  if (mover.quem === 'quemUsa') return casas === 0 ? `${quemUsa} não tinha para onde andar` : `${quemUsa} anda ${casasEmTexto(casas)} até ${alvo}`
  const feito = mover.rumo === 'perto' ? 'puxado' : 'empurrado'
  if (casas === 0) return parou === 'colado' ? 'já estava colado' : `não tinha para onde ser ${feito}`
  const onde = parou === 'colado' ? ', fica colado' : parou === 'parede' ? ' (parede)' : parou === 'borda' ? ' (borda do mapa)' : ''
  return `${feito} ${casasEmTexto(casas)}${onde}`
}

/** A parada bate em algo (parede ou ficha): quem andou toma a colisão. Borda, colado e fim não batem. */
export function paradaBate(parou: ParadaDoDeslocamento): parou is 'parede' | { ficha: string } {
  return parou === 'parede' || typeof parou === 'object'
}

/**
 * Kit magnético (PLANO.md E3, "Área"): a ordem em que os alvos acertados andam no Mover do golpe. No puxão ("perto")
 * anda antes o mais perto de quem usa; no empurrão ("longe"), o mais longe: assim ninguém bate em quem ainda ia sair
 * do lugar. Empate, alvo fora do mapa, quem usa fora do mapa, Mover de quem usa ou sem Mover: a MESMA ordem.
 */
export function naOrdemDoMover<T extends { tokenId: string }>(alvos: readonly T[], mover: Pick<MoverDoGolpe, 'quem' | 'rumo'> | undefined, deQuemUsa: Casa | null, casaDe: (tokenId: string) => Casa | null): readonly T[] {
  if (mover === undefined || mover.quem !== 'alvo' || deQuemUsa === null || alvos.length < 2) return alvos
  const sentido = mover.rumo === 'perto' ? 1 : -1
  const medidos = alvos.map((alvo, indice) => {
    const casa = casaDe(alvo.tokenId)
    return { alvo, indice, distancia: casa === null ? null : distanciaEmCasas(casa, deQuemUsa) }
  })
  // O alvo sem casa fica onde estava em relação aos outros sem casa, e depois dos que têm (não há como medir).
  medidos.sort((a, b) => {
    if (a.distancia === null || b.distancia === null) return a.distancia === b.distancia ? a.indice - b.indice : a.distancia === null ? 1 : -1
    return a.distancia === b.distancia ? a.indice - b.indice : (a.distancia - b.distancia) * sentido
  })
  return medidos.map((medido) => medido.alvo)
}
