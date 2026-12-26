/** A NARRAÇÃO NA TELA (26/12/2026) na conexão: a fala que chegou ao vivo com `tela` entra na fila da página (`narracao/`). */
import type { AjustesDaNarracao } from '../../regras/narracao'
import { comNarracao, type NarracaoNaFila } from '../narracao/filaDaNarracao'
import type { PlayerState } from './estado'

/** O pedaço do estado com a frase na fila; vazio quando ela não sobe: fala comum, espera ou "Volto já" (ela lê no chat). */
export function aFraseSobe(state: PlayerState, tela: AjustesDaNarracao | undefined, frase: Pick<NarracaoNaFila, 'id' | 'texto' | 'soParaEla'>): Pick<PlayerState, 'narracoes'> {
  if (tela === undefined || state.status !== 'playing' || state.away === true) return {}
  return { narracoes: comNarracao(state.narracoes ?? [], { ...frase, tela, recebidaEm: performance.now() }) }
}
