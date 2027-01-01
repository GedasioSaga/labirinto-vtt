/**
 * O ESTILO DAS CASAS PARA A JOGADORA (P46). As duas cores e o píer pintam o chão, os muros e as casas que ela já conhece: vão quando ela
 * conhece alguma coisa da cidade, e a força das luzes com elas. O vento só vai com um moinho que ela já viu: sozinho ele contaria que há um.
 * O desenho da areia segue a peça de areia da lembrança dela, as cores e as luzes seguem o que ela vê da cidade, e o vento, o moinho que
 * ela vê: o que o mestre troca longe dela chega quando ela olha de novo (31/12/2026, `estiloComoElaViu`).
 * Pura.
 */
import { lerBlocoDoQuintal, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { ehChaoDoTerreno } from '../../regras/cidade/emVolta/chaoEmVolta'
import { terrenoDoMapa } from '../../regras/cidade/emVolta/escolhasDoTerreno'
import { soAsTintas } from '../../regras/cidade/estilo'
import { moinhoDaPeca } from '../../regras/cidade/moinho'
import type { FloorPiece, MapData } from '../../types/map'
import type { BlocoDoQuintal } from '../../types/mapa/cidade'
import type { EstiloVisto } from '../../types/mapa/estiloDaCidade'
import type { TerrenoVisto } from '../../types/mapa/terrenoDaCidade'
import type { PlanMemory } from './tiposDaVista'

/** Que a água da cidade é de rio, só para quem já conhece alguma: sem ela o campo contaria que há um canal. */
function semOCanal(terreno: TerrenoVisto | undefined, conheceAgua: boolean): TerrenoVisto | undefined {
  if (terreno === undefined || !('doce' in terreno) || conheceAgua) return terreno
  const { doce: _doce, ...resto } = terreno
  return resto
}

/** O de pás paradas não conta: o vento, com ele só, diria que há outro girando. */
export const ehMoinhoQueGira = (p: PecaDoQuintal): boolean => moinhoDaPeca(p)?.parado === false
const temMoinho = (bloco: BlocoDoQuintal): boolean => lerBlocoDoQuintal(bloco).some(ehMoinhoQueGira)

/** `visto` ausente = não havia nenhum. */
interface Visto<T> {
  readonly visto: T | undefined
}
/** O que qualquer casa, fundo ou rua da cidade mostra. */
type CaraDaCidade = Pick<EstiloVisto, 'tintas' | 'luz' | 'ruas' | 'imperio'>

/** O estilo da cidade como ela o viu da última vez, cada parte pelo que a mostra. A parte ausente ela ainda não viu. */
export interface EstiloLembrado {
  readonly areia?: Visto<TerrenoVisto>
  readonly cara?: Visto<CaraDaCidade>
  readonly vento?: Visto<number>
  /** O lado da casa da cidade que ela lembra, em px: as casas lembradas seguem no lugar quando a cidade sai do mapa. */
  readonly grade?: number
}

type CidadeLembrada = Pick<PlanMemory, 'casas' | 'quintal' | 'estilo'>
/** O lado da casa em que as casas e os fundos da lembrança estão; ausente = ela não lembra nenhum, ou a mesa gravada não o diz. */
export const gradeLembrada = (lembranca: CidadeLembrada | undefined): number | undefined => (lembranca?.casas === undefined && lembranca?.quintal === undefined ? undefined : lembranca.estilo?.grade)
/** O lado da casa da cidade: a que saiu do mapa longe dela, ou deu lugar a outra, segue na lembrança com a grade em que ela a viu. */
export const gradeDaCidade = ({ cidade, grid }: Pick<MapData, 'cidade' | 'grid'>, lembranca: CidadeLembrada | undefined): number => gradeLembrada(lembranca) ?? cidade?.grade ?? grid

/** O que ela vê agora. Só se pergunta quando a parte mudou. */
export interface VeDaCidade {
  readonly areia: () => boolean
  readonly cara: () => boolean
  readonly moinho: () => boolean
  /** O lado da casa em que ela tem a cidade (`cidadeParaJogador.ts`). */
  readonly grade: number | undefined
}

function caraDaCidade({ cidade }: Pick<MapData, 'cidade'>): CaraDaCidade | undefined {
  if (cidade === undefined) return undefined
  const { estilo, luzes, ruasAcesas, imperio } = cidade
  // Apagadas, o campo não vai: a mesa recebe o de sempre.
  return {
    ...(estilo === undefined ? {} : { tintas: soAsTintas(estilo) }),
    ...(luzes === undefined || luzes === 0 ? {} : { luz: luzes }),
    ...(ruasAcesas === undefined || ruasAcesas === 0 ? {} : { ruas: ruasAcesas }),
    ...(imperio === undefined ? {} : { imperio: { estilo: imperio.estilo, riqueza: imperio.riqueza } }),
  }
}

/** A lembrança do estilo depois deste recorte: cada parte troca quando ela vê o que a mostra, e volta a MESMA quando nada mudou. */
export function estiloComoElaViu(map: Pick<MapData, 'cidade'>, ve: VeDaCidade, lembrado: EstiloLembrado | undefined): EstiloLembrado | undefined {
  const { cidade } = map
  const parte = <T>(deAgora: T | undefined, vejo: () => boolean, antes: Visto<T> | undefined): Visto<T> | undefined =>
    (antes !== undefined && JSON.stringify(antes.visto) === JSON.stringify(deAgora)) || !vejo() ? antes : { visto: deAgora }
  const areia = parte(cidade === undefined ? undefined : terrenoDoMapa(cidade), ve.areia, lembrado?.areia)
  const cara = parte(caraDaCidade(map), ve.cara, lembrado?.cara)
  const vento = parte(cidade?.moinhos?.vento, ve.moinho, lembrado?.vento)
  const grade = ve.grade ?? lembrado?.grade
  if (areia === lembrado?.areia && cara === lembrado?.cara && vento === lembrado?.vento && grade === lembrado?.grade) return lembrado
  return { ...(areia === undefined ? {} : { areia }), ...(cara === undefined ? {} : { cara }), ...(vento === undefined ? {} : { vento }), ...(grade === undefined ? {} : { grade }) }
}

/** As duas lembranças numa só: vale a de `nova`, e entra o que só a outra viu. */
export const estilosSomados = (antiga: EstiloLembrado | undefined, nova: EstiloLembrado | undefined): EstiloLembrado => ({ ...antiga, ...nova })

/** Ela já viu casa, rua ou fundo da cidade: só então a cor da hora dela chega à luz da cena. `tela`: o recorte de agora. */
export const conheceACidade = (tela: Pick<MapData, 'estiloDasCasas'> | undefined, lembranca: { readonly estilo?: EstiloLembrado } | undefined): boolean =>
  tela?.estiloDasCasas?.corDaHora !== undefined || lembranca?.estilo?.cara !== undefined

/** A peça que o terreno da cidade pinta: de areia, de neve, de mata. */
export const ehPecaDeAreia = ({ material }: Pick<FloorPiece, 'material'>): boolean => material !== undefined && ehChaoDoTerreno(material)

export const ehPecaDaCidade = ({ rua, obra }: Pick<FloorPiece, 'rua' | 'obra'>): boolean => rua === true || obra !== undefined

/** `lembrado`: a lembrança dela (`estiloComoElaViu`); a parte ausente é a de agora. */
export function estiloParaJogador(map: Pick<MapData, 'cidade'>, dela: Pick<MapData, 'casasVistas' | 'quintalVisto' | 'floor' | 'aguas'>, lembrado: EstiloLembrado = {}): Pick<MapData, 'estiloDasCasas'> {
  const { cidade } = map
  const { casasVistas, quintalVisto = [], floor, aguas = [] } = dela
  const conhece = casasVistas !== undefined || quintalVisto.length > 0 || floor.some(ehPecaDaCidade)
  const { tintas, luz, ruas: ruasAcesas, imperio }: CaraDaCidade = (conhece ? (lembrado.cara ?? { visto: caraDaCidade(map) }).visto : undefined) ?? {}
  // Só com uma rua conhecida: sozinhas, as ruas acesas contariam que há rua.
  const ruas = floor.some((p) => p.rua === true) ? ruasAcesas : undefined
  const vento = quintalVisto.some(temMoinho) ? (lembrado.vento ?? { visto: cidade?.moinhos?.vento }).visto : undefined
  // A cor da hora é a luz da cena, sempre a de agora.
  const corDaHora = !conhece || cidade?.corDaHora === 0 ? undefined : cidade?.corDaHora
  // A peça de areia que ela conhece já conta que há dunas: o desenho delas vai junto.
  const terreno = floor.some(ehPecaDeAreia) ? semOCanal((lembrado.areia ?? { visto: cidade === undefined ? undefined : terrenoDoMapa(cidade) }).visto, aguas.length > 0) : undefined
  if (tintas === undefined && vento === undefined && luz === undefined && ruas === undefined && corDaHora === undefined && imperio === undefined && terreno === undefined) return { estiloDasCasas: undefined }
  return { estiloDasCasas: { ...(tintas === undefined ? {} : { tintas }), ...(vento === undefined ? {} : { vento }), ...(luz === undefined ? {} : { luz }), ...(ruas === undefined ? {} : { ruas }), ...(corDaHora === undefined ? {} : { corDaHora }), ...(imperio === undefined ? {} : { imperio }), ...(terreno === undefined ? {} : { terreno }) } }
}
