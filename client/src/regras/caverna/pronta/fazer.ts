/** A CAVERNA PRONTA INTEIRA: da semente ao que entra no mapa. É a mesma conta no worker e, sem ele, na página. Pura. */
import { comAguas } from '../../../lib/agua/dados'
import type { Agua, MapData, Prop } from '../../../types/map'
import type { CavernaDoMapa, TipoDaPronta } from '../../../types/mapa/caverna'
import { ehDaqui } from '../aguaDaCaverna'
import { cavernaDoPiso, comTudoNoLugar, semACaverna } from '../noMapa'
import { NADA_SEGURO, oQueOCadeadoSegura, type Seguro } from './cadeado'
import { marcaDe } from './marca'
import { comecarAObra, mapaDaObra, type PedidoDaPronta } from './obra'
import { NUMERO_DA_RECEITA, RECEITAS } from './receitas'

/** O que o cartão pede. */
export type PedidoDaCaverna = Omit<PedidoDaPronta, 'numero'> & { readonly tipo: TipoDaPronta }

export interface ProntaFeita {
  readonly caverna: CavernaDoMapa
  readonly aguas: readonly Agua[]
  readonly pecas: readonly Prop[]
}

/** O mapa sem a caverna deste andar e sem o que nasceu junto com ela, se ela era do botão. O que o mestre pôs depois fica, e o que está `seguro` também. */
export function semAPronta(map: MapData, piso: number, seguro: Seguro = NADA_SEGURO): MapData {
  const pronta = cavernaDoPiso(map, piso)?.pronta
  const limpo = semACaverna(map, piso)
  if (pronta === undefined) return limpo
  const [pecas, aguas] = [new Set(pronta.pecas.filter((id) => !seguro.pecas.has(id))), new Set(pronta.aguas.filter((id) => !seguro.aguas.has(id)))]
  const ficam = (limpo.aguas ?? []).filter((a) => !aguas.has(a.id) || !ehDaqui(a, piso))
  return { ...comAguas(limpo, ficam), props: limpo.props.filter((p) => !pecas.has(p.id)) }
}

/** O mapa em que a próxima pronta nasce: o que está dentro de uma parte trancada já está lá. */
export const paraAProxima = (map: MapData, piso: number): MapData => semAPronta(map, piso, oQueOCadeadoSegura(map, piso))

/** `map` já no tamanho em que a pronta cabe, e sem caverna neste andar. */
export function fazerAPronta(map: MapData, pedido: PedidoDaCaverna, novoId: () => string): ProntaFeita {
  const { tipo, semente, escolhas, piso } = pedido
  const obra = comecarAObra(map, { ...pedido, numero: NUMERO_DA_RECEITA[tipo] }, novoId)
  RECEITAS[tipo](obra)
  const feito = mapaDaObra(obra)
  const [antes, aguasDeAntes] = [new Set(map.props.map((p) => p.id)), new Set((map.aguas ?? []).map((a) => a.id))]
  const pecas = feito.props.filter((p) => !antes.has(p.id))
  const aguas = (feito.aguas ?? []).filter((a) => !aguasDeAntes.has(a.id))
  const caverna = cavernaDoPiso(feito, piso)
  if (caverna === undefined) throw new Error('A caverna pronta saiu sem caverna.')
  return { caverna: { ...caverna, pronta: { tipo, semente, escolhas, pecas: pecas.map((p) => p.id), aguas: aguas.map((a) => a.id), marca: marcaDe(caverna) } }, aguas, pecas }
}

/** O mapa com a pronta dentro, e o que saiu do lugar por causa dela. */
export function comAPronta(map: MapData, piso: number, { caverna, aguas, pecas }: ProntaFeita): { readonly map: MapData; readonly avisos: readonly string[] } {
  return comTudoNoLugar({ ...comAguas(map, [...(map.aguas ?? []), ...aguas]), offFloor: 'free', cavernas: [...(map.cavernas ?? []), caverna], props: [...map.props, ...pecas] }, piso)
}
