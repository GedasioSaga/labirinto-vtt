import type { Quadro, Verbete } from '../../lib/preparo/tipos'

/**
 * A CAMPANHA EM QUE NASCE O QUE SE CRIA NO QUADRO (28/12/2026): no quadro da
 * sessão, sempre uma das campanhas dela, a do quadro ou a do filtro se a sessão
 * está nela, senão a primeira. Antes, com o quadro sem campanha e "Todas" no
 * filtro, o personagem nascia sem nenhuma, e revelar não chegava a ninguém. Sem
 * sessão, a do quadro, senão a do filtro.
 */
export function campanhaDoQuadro(quadro: Pick<Quadro, 'campanhaId'>, sessao: Verbete | undefined, doFiltro: string | null): string | null {
  const doQuadro = quadro.campanhaId ?? null
  const daSessao = sessao?.campanhas ?? []
  const [primeira] = daSessao
  if (primeira === undefined) return doQuadro ?? doFiltro
  if (doQuadro !== null && daSessao.includes(doQuadro)) return doQuadro
  return doFiltro !== null && daSessao.includes(doFiltro) ? doFiltro : primeira
}
