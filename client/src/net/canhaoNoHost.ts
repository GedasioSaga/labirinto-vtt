/**
 * CANHÃO QUE ATIRA (ideia 18): o corte do tiro para UMA jogadora, puro. Quem chama é `net/sessao/canhaoNaSessao.ts`,
 * com a luz que o recorte dela levou da última vez (`PlayerMemory.vision` menos o coberto).
 *
 * - A boca só vai se ela vê o canhão: o canhão inimigo no escuro não aparece, nem de onde a bala saiu.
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

export function tiroParaJogadora(tiro: TiroDoMestre, naLuz: (p: Ponto) => boolean, fichasDela: readonly Ponto[], grid: number): TiroDeCanhaoNoFio | null {
  const quedas = tiro.quedas.filter(naLuz)
  const faixa = tiro.forma === 'arco' ? [] : tiro.quedas.flatMap((q) => pedacosNaLuz(tiro.origem, q, naLuz))
  const casas = Math.min(...fichasDela.flatMap((f) => tiro.quedas.map((q) => Math.hypot(f.x - q.x, f.y - q.y) / grid)))
  const tremor = Number.isFinite(casas) ? tremorDaQueda(tiro.tremor, casas) : { px: 0, s: 0 }
  const veOCanhao = naLuz(tiro.origem)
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
