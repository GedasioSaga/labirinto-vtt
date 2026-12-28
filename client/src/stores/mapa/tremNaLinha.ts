/**
 * A LINHA QUE UM TREM SEGURA (28/12/2026): trocar, cortar ou apagar uma linha que deixaria um trem sem espaço é recusado, com aviso, e nada
 * muda. Também a que deixaria sem linha o metrô com jogador dentro. A mesma pergunta para a ferramenta Trilhos (`trocarTrilhos`) e para
 * o que o Selecionar apaga ou recorta.
 */
import type { SelectionSet } from '../../lib/selectionModel'
import { semOsTrilhos } from '../../lib/trilhosNaSelecao'
import { ficariaSemLinha, tremQueNaoCaberia } from '../../regras/ferrovia/acompanhar'
import type { MapData, Trilho } from '../../types/map'
import { useToastStore } from '../toastStore'
import { seguraPorGenteNoTrem } from './genteNoTrem'

/** Com as linhas em `depois`, algum trem não caberia mais, ou ficaria sem linha com gente dentro? Aí o aviso sai, e quem chamou não muda nada. */
export function barradoPeloTrem(map: MapData, depois: readonly Trilho[]): boolean {
  if (seguraPorGenteNoTrem((map.trens ?? []).filter((trem) => trem.dentro !== undefined && ficariaSemLinha(map, depois, trem)))) return true
  if (tremQueNaoCaberia(map, depois) === null) return false
  // Com chave: a régua da bitola pede isto a cada passo do arrasto.
  useToastStore.getState().push('info', 'O trem não caberia mais nesta linha. Tire vagões ou mude o trem de lugar antes.', undefined, { chave: 'trem-nao-caberia' })
  return true
}

/** O mesmo, para os `itens` que vão sair do mapa. */
export function seguradoPeloTrem(map: MapData, itens: SelectionSet): boolean {
  const linhas = new Set(itens.flatMap(({ kind, id }) => (kind === 'trilho' ? [id] : [])))
  return linhas.size > 0 && barradoPeloTrem(map, semOsTrilhos(map, linhas).trilhos ?? [])
}
