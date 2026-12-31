/** A CAVERNA PRONTA INTEIRA: da semente ao que entra no mapa. É a mesma conta no worker e, sem ele, na página. Pura. */
import { comAguas } from '../../../lib/agua/dados'
import type { Agua, MapData, Prop } from '../../../types/map'
import type { AparenciaDaCaverna, CavernaDoMapa, TipoDaPronta } from '../../../types/mapa/caverna'
import { ehDaqui } from '../aguaDaCaverna'
import { DEGRAU_DE_FABRICA } from '../../relevo/comACaverna'
import { cavernaDoPiso, comTudoNoLugar, semACaverna } from '../noMapa'
import { comecarAObra, mapaDaObra, type PedidoDaPronta } from './obra'
import { NUMERO_DA_RECEITA, RECEITAS } from './receitas'

/** O que o cartão pede. */
export type PedidoDaCaverna = Omit<PedidoDaPronta, 'numero'> & { readonly tipo: TipoDaPronta }

export interface ProntaFeita {
  readonly caverna: CavernaDoMapa
  readonly aguas: readonly Agua[]
  readonly pecas: readonly Prop[]
}

/** Os campos que o resumo sempre leu, nesta ordem. Campo novo da aparência não entra aqui: mudaria o resumo das que já estão gravadas. */
const CAMPOS_DO_RESUMO: readonly (keyof AparenciaDaCaverna)[] = ['rocha', 'enrugada', 'pedras', 'plantas', 'umidade', 'corDaPedra', 'corDoChao', 'escuro', 'corDoEscuro', 'patamares']

/** O resumo de tudo o que o mestre pode mudar nela: o que se cavou, a aparência, o sorteio, o degrau e as pontes. */
function marcaDe({ blocos, ligacoes = [], grao, aparencia, degrau = DEGRAU_DE_FABRICA, casca, enfeites, partes }: CavernaDoMapa): number {
  let h = 2166136261
  const juntar = (texto: string): void => { for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 16777619) }
  for (const { id, p } of blocos) juntar(`${id}:${p}`)
  juntar([grao, degrau, ...CAMPOS_DO_RESUMO.map((k) => aparencia[k] ?? '')].join())
  for (const { que, a, b, largura, cor = '' } of ligacoes) juntar(`${que},${a.join()},${b.join()},${largura},${cor}`)
  // Só o que ela tem: a pronta gravada antes destas escolhas continua batendo com o resumo dela.
  for (const [nome, valor] of [['cogumelos', aparencia.cogumelos], ['estalagmites', aparencia.estalagmites], ['casca', casca]] as const) if (valor !== undefined) juntar(`${nome}:${valor}`) // as const: os pares
  for (const [que, lista] of Object.entries(enfeites ?? {})) for (const { id, p } of lista) juntar(`${que}:${id}:${p}`)
  for (const { id, trancada = false } of partes ?? []) juntar(`${id}:${trancada}`)
  return h >>> 0
}

/** A caverna tem a mão do mestre? A do botão, como nasceu, não tem. */
export const mexida = (caverna: CavernaDoMapa): boolean => caverna.pronta === undefined || caverna.pronta.marca !== marcaDe(caverna)

/** O mapa sem a caverna deste andar e sem o que nasceu junto com ela, se ela era do botão. O que o mestre pôs depois fica. */
export function semAPronta(map: MapData, piso: number): MapData {
  const pronta = cavernaDoPiso(map, piso)?.pronta
  const limpo = semACaverna(map, piso)
  if (pronta === undefined) return limpo
  const [pecas, aguas] = [new Set(pronta.pecas), new Set(pronta.aguas)]
  const ficam = (limpo.aguas ?? []).filter((a) => !aguas.has(a.id) || !ehDaqui(a, piso))
  return { ...comAguas(limpo, ficam), props: limpo.props.filter((p) => !pecas.has(p.id)) }
}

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
