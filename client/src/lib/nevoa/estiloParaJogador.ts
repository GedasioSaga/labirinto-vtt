/**
 * O ESTILO DAS CASAS PARA A JOGADORA (P46). As duas cores e o píer pintam o chão, os muros e as casas que ela já conhece: vão quando ela
 * conhece alguma coisa da cidade, e a força das luzes com elas. O vento só vai com um moinho que ela já viu: sozinho ele contaria que há um.
 * Pura.
 */
import { lerBlocoDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { ehChaoDeAreia } from '../../regras/cidade/emVolta/chaoEmVolta'
import { terrenoDoMapa } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { soAsTintas } from '../../regras/cidade/estilo'
import type { MapData } from '../../types/map'
import type { BlocoDoQuintal } from '../../types/mapa/cidade'

const temMoinho = (bloco: BlocoDoQuintal): boolean => lerBlocoDoQuintal(bloco).some((p) => p.tipo === 'objeto' && p.peca === 'moinho')

export function estiloParaJogador({ cidade }: Pick<MapData, 'cidade'>, dela: Pick<MapData, 'casasVistas' | 'quintalVisto' | 'floor'>): Pick<MapData, 'estiloDasCasas'> {
  const { casasVistas, quintalVisto = [], floor } = dela
  const conhece = casasVistas !== undefined || quintalVisto.length > 0 || floor.some((p) => p.rua === true || p.obra !== undefined)
  const tintas = cidade?.estilo === undefined || !conhece ? undefined : soAsTintas(cidade.estilo)
  const vento = cidade?.moinhos === undefined || !quintalVisto.some(temMoinho) ? undefined : cidade.moinhos.vento
  // Apagadas, o campo não vai: a mesa recebe o de sempre.
  const luz = !conhece || cidade?.luzes === 0 ? undefined : cidade?.luzes
  const imperio = cidade?.imperio === undefined || !conhece ? undefined : { estilo: cidade.imperio.estilo, riqueza: cidade.imperio.riqueza }
  // A peça de areia que ela conhece já conta que há dunas: o desenho delas vai junto.
  const terreno = cidade === undefined || !floor.some((p) => p.material !== undefined && ehChaoDeAreia(p.material)) ? undefined : terrenoDoMapa(cidade)
  if (tintas === undefined && vento === undefined && luz === undefined && imperio === undefined && terreno === undefined) return { estiloDasCasas: undefined }
  return { estiloDasCasas: { ...(tintas === undefined ? {} : { tintas }), ...(vento === undefined ? {} : { vento }), ...(luz === undefined ? {} : { luz }), ...(imperio === undefined ? {} : { imperio }), ...(terreno === undefined ? {} : { terreno }) } }
}
