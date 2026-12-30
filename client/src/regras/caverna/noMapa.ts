/**
 * A CAVERNA NO MAPA: lê do mapa a cena em que o gesto trabalha e devolve o mapa com a caverna do andar trocada. Só os blocos
 * que mudaram são outros. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { AparenciaDaCaverna, CavernaDoMapa } from '../../types/mapa/caverna'
import { APARENCIA_PADRAO } from './aparencia'
import type { CenaDaCaverna, GestoFeito } from './gestos'
import { comCelulas, malhaInteira, medidaDaMalha } from './malha'
import { fichasNoCaminho, reservasDoMapa } from './reservas'

/** Rocha no mapa todo, ou só em volta do que se cava. */
export type RochaEmVolta = 'tudo' | 'volta'

export interface JeitoDeCavar {
  /** Quadrados de rocha em volta do que se cava onde não havia caverna. */
  readonly casca: number
  readonly irregular: number
}

export const cavernaDoPiso = (map: Pick<MapData, 'cavernas'>, piso: number): CavernaDoMapa | undefined => map.cavernas?.find((c) => pisoDe(c) === piso)

/** O quadrado em que a caverna deste andar se mede: o do mapa em que ela nasceu. */
export const gradeDaCaverna = (map: Pick<MapData, 'cavernas' | 'grid'>, piso: number): number => cavernaDoPiso(map, piso)?.grade ?? map.grid

export function cenaDaCaverna(map: MapData, piso: number, { casca, irregular }: JeitoDeCavar): CenaDaCaverna {
  const caverna = cavernaDoPiso(map, piso)
  const grade = caverna?.grade ?? map.grid
  const medida = medidaDaMalha(map, grade)
  return { ...medida, celulas: malhaInteira(caverna?.blocos, medida), reservas: reservasDoMapa(map, piso, grade, medida), fichas: fichasNoCaminho(map, piso, grade), casca, irregular }
}

/** O mapa em que o mestre ainda não pôs nada no andar: é onde "Rocha em volta" começa em "No mapa todo". */
export function andarVazio(map: MapData, piso: number): boolean {
  const aqui = (lista: readonly { piso?: number }[] | undefined): boolean => (lista ?? []).some((item) => pisoDe(item) === piso)
  return ![map.regions, map.walls, map.floor, map.aguas, map.abismos, map.trilhos, map.penhascos].some(aqui) && (piso !== 0 || (map.cidade === undefined && map.barranco === undefined && map.abismoPintado === undefined))
}

/** Onde nasce rocha no primeiro gesto do andar: o que o mestre escolheu, ou o que o mapa pede. */
export const comoNasce = (map: MapData, piso: number, escolha: RochaEmVolta | null): RochaEmVolta => escolha ?? (andarVazio(map, piso) ? 'tudo' : 'volta')

/** O mapa com a caverna do andar trocada; sem célula nenhuma, ela sai da lista. A mesma caverna: o próprio mapa. */
function comCaverna(map: MapData, piso: number, nova: CavernaDoMapa): MapData {
  const antes = map.cavernas ?? []
  const velha = cavernaDoPiso(map, piso)
  if (velha === nova) return map
  if (nova.blocos.length > 0) return { ...map, cavernas: velha === undefined ? [...antes, nova] : antes.map((c) => (c === velha ? nova : c)) }
  const ficam = antes.filter((c) => c !== velha)
  if (ficam.length > 0) return { ...map, cavernas: ficam }
  const { cavernas: _saiu, ...resto } = map
  return resto
}

/** A aparência e o sorteio da caverna que ainda não existe. */
export type CaraNova = Pick<CavernaDoMapa, 'grao' | 'aparencia'>

/** O mapa com o que o gesto fez. */
export function comOGesto(map: MapData, piso: number, { cena, caixa }: GestoFeito, nascer: CaraNova): MapData {
  if (caixa === null) return map
  const antes = cavernaDoPiso(map, piso)
  const base: CavernaDoMapa = antes ?? { ...(piso === 0 ? {} : { piso }), grade: map.grid, grao: nascer.grao, aparencia: nascer.aparencia, blocos: [] }
  const blocos = comCelulas(base.blocos, cena.celulas, cena, caixa)
  return blocos === base.blocos ? map : comCaverna(map, piso, { ...base, blocos })
}

const CAMPOS_DA_APARENCIA: readonly (keyof AparenciaDaCaverna)[] = ['rocha', 'enrugada', 'pedras', 'plantas', 'umidade', 'corDaPedra', 'corDoChao', 'escuro', 'corDoEscuro']

/** Muda a aparência ou o sorteio. O que se cavou não muda. */
export function comACara(map: MapData, piso: number, muda: { readonly grao?: number; readonly aparencia?: Partial<AparenciaDaCaverna> }): MapData {
  const caverna = cavernaDoPiso(map, piso)
  if (caverna === undefined) return map
  const aparencia: AparenciaDaCaverna = { ...caverna.aparencia, ...muda.aparencia }
  // Cor desmarcada volta à da rocha: a chave sai, e o arquivo fica como o de quem nunca a escolheu.
  if (aparencia.corDaPedra === undefined) delete aparencia.corDaPedra
  if (aparencia.corDoChao === undefined) delete aparencia.corDoChao
  if (aparencia.corDoEscuro === undefined) delete aparencia.corDoEscuro
  const grao = muda.grao ?? caverna.grao
  const igual = grao === caverna.grao && CAMPOS_DA_APARENCIA.every((k) => aparencia[k] === caverna.aparencia[k])
  return igual ? map : comCaverna(map, piso, { ...caverna, grao, aparencia })
}

/** O mapa sem a caverna do andar. */
export function semACaverna(map: MapData, piso: number): MapData {
  const caverna = cavernaDoPiso(map, piso)
  return caverna === undefined ? map : comCaverna(map, piso, { ...caverna, blocos: [] })
}

export const aparenciaNova = (): AparenciaDaCaverna => ({ ...APARENCIA_PADRAO })
