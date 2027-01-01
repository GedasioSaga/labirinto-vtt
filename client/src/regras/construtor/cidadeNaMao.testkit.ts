/** O Construtor de verdade, sem tela: abre o mapa, faz os gestos pelo mesmo caminho do programa e guarda o mapa de cada passo. */
import type { MapData } from '../../types/map'
import { lerBlocoDoQuintal, type PecaDoQuintal } from '../cidade/blocoDoQuintal'
import type { Ponto } from '../cidade/contas'
import { grupoDaPeca } from '../cidade/doLugar/grupos'
import { quintalQueSeVe } from '../cidade/doLugar/queSeVe'
import { criarAtendente } from './atender'
import type { GestoDoConstrutor } from './gestos'
import { mapaRemendado } from './remendo'

export interface ConstrutorDeMentira {
  readonly map: () => MapData
  /** O mapa depois do gesto. Recusa é erro, com a frase que o mestre leria. */
  readonly faz: (gesto: GestoDoConstrutor) => MapData
}
export function construtorNoMapa(inicio: MapData): ConstrutorDeMentira {
  const atender = criarAtendente()
  let [map, pedidos, revisao] = [inicio, 1, 1]
  atender({ numero: pedidos, construtor: { abre: { mapa: JSON.stringify(inicio), zonas: [], revisao } } })
  return {
    map: () => map,
    faz: (gesto) => {
      pedidos += 1
      const { fez } = atender({ numero: pedidos, construtor: { faz: { gesto, sobre: revisao, de: revisao, revisao: pedidos } } }).construtor
      if (fez.como !== 'feito') throw new Error(`${gesto.tipo}: ${fez.como === 'recusado' ? fez.frase : fez.como}`)
      if (fez.remendo !== null) [map, revisao] = [mapaRemendado(map, fez.remendo), pedidos]
      return map
    },
  }
}

const naRoda = ([x, y]: Ponto, r: number) => (p: PecaDoQuintal): boolean => Math.hypot(p.x - x, p.y - y) <= r
const VERDES: ReadonlySet<string | null> = new Set(['arvores', 'moitas', 'flores', 'pedras', 'rocas'])
/** O que está verde, com o meio a até `r` casas dali, como a cidade se vê. */
export const verdesPerto = (map: MapData, em: Ponto, r: number): PecaDoQuintal[] =>
  map.cidade === undefined ? [] : quintalQueSeVe(map.cidade).flatMap((b) => lerBlocoDoQuintal(b)).filter((p) => VERDES.has(grupoDaPeca(p)) && naRoda(em, r)(p))

/** As árvores soltas: cada uma longe das outras, para o gesto pegar só ela. */
export function arvoresSoltas(map: MapData, folga = 1.5): readonly Ponto[] {
  if (map.cidade === undefined) return []
  const pecas = map.cidade.quintal.flatMap((b) => lerBlocoDoQuintal(b))
  return pecas.filter((p) => grupoDaPeca(p) === 'arvores' && pecas.filter(naRoda([p.x, p.y], folga)).length === 1).map((p): Ponto => [p.x, p.y])
}
