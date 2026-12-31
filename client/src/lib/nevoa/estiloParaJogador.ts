/**
 * O ESTILO DAS CASAS PARA A JOGADORA (P46). As duas cores e o píer pintam o chão, os muros e as casas que ela já conhece: vão quando ela
 * conhece alguma coisa da cidade, e a força das luzes e a cor da hora com elas. O vento só vai com um moinho que ela já viu: sozinho ele contaria que há um.
 * O desenho da areia segue a peça de areia da lembrança dela (31/12/2026).
 * Pura.
 */
import { lerBlocoDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { ehChaoDoTerreno } from '../../regras/cidade/emVolta/chaoEmVolta'
import { terrenoDoMapa } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { soAsTintas } from '../../regras/cidade/estilo'
import type { FloorPiece, MapData } from '../../types/map'
import type { BlocoDoQuintal } from '../../types/mapa/cidade'
import type { TerrenoVisto } from '../../types/mapa/terrenoDaCidade'

/** Que a água da cidade é de rio, só para quem já conhece alguma: sem ela o campo contaria que há um canal. */
function semOCanal(terreno: TerrenoVisto | undefined, conheceAgua: boolean): TerrenoVisto | undefined {
  if (terreno === undefined || !('doce' in terreno) || conheceAgua) return terreno
  const { doce: _doce, ...resto } = terreno
  return resto
}

const temMoinho = (bloco: BlocoDoQuintal): boolean => lerBlocoDoQuintal(bloco).some((p) => p.tipo === 'objeto' && p.peca === 'moinho')

/** O desenho da areia em volta da cidade como ela o viu da última vez; `undefined` = não havia nenhum. */
export interface AreiaLembrada {
  readonly visto: TerrenoVisto | undefined
}

/** A lembrança da areia depois deste recorte: troca quando ela vê uma peça de areia (`veAreia`), e volta a MESMA quando nada mudou. */
export function areiaComoElaViu({ cidade }: Pick<MapData, 'cidade'>, veAreia: boolean, lembrada: AreiaLembrada | undefined): AreiaLembrada | undefined {
  if (!veAreia) return lembrada
  const visto = cidade === undefined ? undefined : terrenoDoMapa(cidade)
  return lembrada !== undefined && JSON.stringify(lembrada.visto) === JSON.stringify(visto) ? lembrada : { visto }
}

/** A peça que o terreno da cidade pinta: de areia, de neve, de mata. */
export const ehPecaDeAreia = ({ material }: Pick<FloorPiece, 'material'>): boolean => material !== undefined && ehChaoDoTerreno(material)

/** `areia`: a lembrança dela (`areiaComoElaViu`); ausente = o terreno de agora. */
export function estiloParaJogador({ cidade }: Pick<MapData, 'cidade'>, dela: Pick<MapData, 'casasVistas' | 'quintalVisto' | 'floor' | 'aguas'>, areia?: AreiaLembrada): Pick<MapData, 'estiloDasCasas'> {
  const { casasVistas, quintalVisto = [], floor, aguas = [] } = dela
  const conhece = casasVistas !== undefined || quintalVisto.length > 0 || floor.some((p) => p.rua === true || p.obra !== undefined)
  const tintas = cidade?.estilo === undefined || !conhece ? undefined : soAsTintas(cidade.estilo)
  const vento = cidade?.moinhos === undefined || !quintalVisto.some(temMoinho) ? undefined : cidade.moinhos.vento
  // Apagadas, o campo não vai: a mesa recebe o de sempre.
  const luz = !conhece || cidade?.luzes === 0 ? undefined : cidade?.luzes
  const ruas = (cidade?.ruasAcesas ?? 0) > 0 && floor.some((p) => p.rua === true) ? cidade?.ruasAcesas : undefined
  const corDaHora = !conhece || cidade?.corDaHora === 0 ? undefined : cidade?.corDaHora
  const imperio = cidade?.imperio === undefined || !conhece ? undefined : { estilo: cidade.imperio.estilo, riqueza: cidade.imperio.riqueza }
  // A peça de areia que ela conhece já conta que há dunas: o desenho delas vai junto.
  const deAgora = (): TerrenoVisto | undefined => (cidade === undefined ? undefined : terrenoDoMapa(cidade))
  const terreno = floor.some(ehPecaDeAreia) ? semOCanal(areia === undefined ? deAgora() : areia.visto, aguas.length > 0) : undefined
  if (tintas === undefined && vento === undefined && luz === undefined && ruas === undefined && corDaHora === undefined && imperio === undefined && terreno === undefined) return { estiloDasCasas: undefined }
  return { estiloDasCasas: { ...(tintas === undefined ? {} : { tintas }), ...(vento === undefined ? {} : { vento }), ...(luz === undefined ? {} : { luz }), ...(ruas === undefined ? {} : { ruas }), ...(corDaHora === undefined ? {} : { corDaHora }), ...(imperio === undefined ? {} : { imperio }), ...(terreno === undefined ? {} : { terreno }) } }
}
