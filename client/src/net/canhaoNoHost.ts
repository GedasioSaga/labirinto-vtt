/**
 * CANHÃO QUE ATIRA (ideia 18): o corte do tiro para UMA jogadora, puro. Quem chama é `net/sessao/canhaoNaSessao.ts`,
 * com a luz que o recorte dela levou da última vez (`PlayerMemory.vision` menos o coberto).
 *
 * - A boca só vai se ela vê o canhão: o canhão inimigo no escuro não aparece, nem de onde a bala saiu. O canhão que não
 *   está no mapa dela (zona oculta, sala secreta, peça secreta ou escondida, outro piso) também não, mesmo num lugar que
 *   ela enxerga: aí nem o pedaço da faixa que sai da boca vai, só o que volta à luz depois de um trecho escuro.
 * - O caminho da bala (e o aviso do canhão inimigo) vai só nos pedaços que caem na luz dela (`pedacosNaLuz`).
 * - A queda fora da luz não viaja. O tremor viaja sem ponto: força e duração pela distância da ficha DELA.
 * - Nada à vista e nada que treme: nenhuma mensagem.
 */
import { pedacosNaLuz, tremorDaQueda, type FormaDoTiro, type Ponto } from '../regras/canhao'
import type { ModeloDoCanhao } from '../types/mapa/objetos'
import { PEDACOS_MAX, type TiroDeCanhaoNoFio } from './protocoloDoCanhao'

/** O tiro como o mestre o vê (tudo): o que sai do "Atirar" do editor. */
export interface TiroDoMestre {
  readonly id: string
  /** O objeto que atirou (`Prop.id`): a sessão confere se ele está no mapa de cada jogadora. Nunca viaja. */
  readonly peca: string
  /** O mapa do tiro: só a jogadora com ficha neste mapa recebe. */
  readonly mapId: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  readonly voo: number
  readonly area: number
  readonly tremor: 0 | 1 | 2 | 3
  readonly origem: Ponto
  readonly quedas: readonly Ponto[]
}

/** `temOCanhao`: a peça que atirou está no recorte desta jogadora (`escondidoDela`, `lib/nevoa/`). */
export function tiroParaJogadora(tiro: TiroDoMestre, naLuz: (p: Ponto) => boolean, fichasDela: readonly Ponto[], grid: number, temOCanhao: boolean): TiroDeCanhaoNoFio | null {
  const quedas = tiro.quedas.filter(naLuz)
  const bocaNaLuz = naLuz(tiro.origem)
  // Com a boca na luz, o 1º pedaço de cada caminho começa nela: sem o canhão no mapa dela, ele o entregaria.
  const daBoca = bocaNaLuz && !temOCanhao ? 1 : 0
  const faixa = tiro.forma === 'arco' ? [] : tiro.quedas.flatMap((q) => pedacosNaLuz(tiro.origem, q, naLuz).slice(daBoca))
  const casas = Math.min(...fichasDela.flatMap((f) => tiro.quedas.map((q) => Math.hypot(f.x - q.x, f.y - q.y) / grid)))
  const tremor = Number.isFinite(casas) ? tremorDaQueda(tiro.tremor, casas) : { px: 0, s: 0 }
  const veOCanhao = bocaNaLuz && temOCanhao
  if (quedas.length === 0 && faixa.length === 0 && !veOCanhao && tremor.px === 0) return null
  return {
    id: tiro.id,
    modelo: tiro.modelo,
    forma: tiro.forma,
    voo: tiro.voo,
    area: tiro.area,
    quedas,
    ...(veOCanhao ? { origem: tiro.origem } : {}),
    ...(faixa.length > 0 ? { faixa: faixa.slice(0, PEDACOS_MAX) } : {}),
    ...(tremor.px > 0 ? { tremor } : {}),
  }
}
