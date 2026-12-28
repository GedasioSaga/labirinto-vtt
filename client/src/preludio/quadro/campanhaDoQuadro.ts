import type { Quadro } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { useCampanhaDaRevelacao } from '../revelar/Revelar'

/**
 * A CAMPANHA EM QUE NASCE O QUE SE CRIA NO QUADRO (28/12/2026): no quadro da
 * sessão, a mesma em que o "Revelar hoje" dela revela (a escolhida lá, senão a do
 * filtro, senão a primeira da sessão). Com duas contas, o personagem nascia numa
 * campanha e o painel dizia que ele estava fora da outra. Sessão sem campanha, ou
 * quadro sem sessão: a do quadro, senão a do filtro.
 */
export function useCampanhaDoQuadro({ campanhaId, sessaoId }: Pick<Quadro, 'campanhaId' | 'sessaoId'>): string | null {
  const sessao = usePreludio((estado) => (sessaoId === undefined ? undefined : estado.verbetes.get(sessaoId)))
  const doFiltro = usePreludio((estado) => estado.campanhaId)
  return useCampanhaDaRevelacao(sessao).campanhaId ?? campanhaId ?? doFiltro
}
