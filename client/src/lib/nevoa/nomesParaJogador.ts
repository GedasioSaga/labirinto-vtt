/**
 * OS NOMES DA CIDADE PARA A JOGADORA (31/12/2026): só o nome que o mestre escreveu e marcou como conhecido dela, e só depois de ela ver um
 * pedaço do lugar. A plaquinha fica no meio do que ELA conhece, e não no meio do bairro: a forma e o tamanho dele não saem daqui. Pura.
 */
import type { Ponto } from '../../regras/cidade/contas'
import { lugaresComNome, placaNosPontos } from '../../regras/construtor/nomes'
import type { MapData, RegionPoint } from '../../types/map'
import type { CidadeDoMapa, NomeVisto } from '../../types/mapa/cidade'

type Lugar = (p: RegionPoint) => boolean
export interface OlharDosNomes {
  /** Ela conhece este ponto. */
  readonly conhece: Lugar
  /** Zona oculta ou sala secreta: o lugar que mora lá não diz o nome. */
  readonly mora: Lugar
  /** Um ponto escondido dela, mesmo que o lugar não more lá. */
  readonly escondido: Lugar
  /** A peça de chão ou a água que tem este nome chega à tela dela. */
  readonly naTela: (peca: string) => boolean
}

/** A água secreta, a peça escondida e a camada Chão apagada calam o nome junto. */
export function pecaNaTelaDela({ aguas = [], floor = [] }: Pick<MapData, 'aguas' | 'floor'>, chaoNaTela: boolean): OlharDosNomes['naTela'] {
  let caladas: ReadonlySet<string> | null = null
  return (peca) => {
    if (!chaoNaTela) return false
    caladas ??= new Set([...aguas.filter((a) => a.secret === true), ...floor.filter((p) => p.hidden === true)].map(({ id }) => id))
    return !caladas.has(peca)
  }
}

/** `undefined` = ela não conhece nome nenhum. */
export function nomesParaJogador(cidade: CidadeDoMapa | undefined, { conhece, mora, escondido, naTela }: OlharDosNomes): NomeVisto[] | undefined {
  if (cidade?.construtor === undefined) return undefined
  const { grade } = cidade
  const vistos = lugaresComNome(cidade.construtor).flatMap(({ nome, conhecida, pontos, peca }): NomeVisto[] => {
    if (!conhecida || (peca !== undefined && !naTela(peca))) return []
    const noMapa = pontos.map(([x, y]): RegionPoint => ({ x: x * grade, y: y * grade }))
    if (noMapa.filter(mora).length * 2 > noMapa.length) return []
    const dela = noMapa.flatMap((p): Ponto[] => (!escondido(p) && conhece(p) ? [[p.x, p.y]] : []))
    return dela.length === 0 ? [] : [{ nome, ...placaNosPontos(dela) }]
  })
  // Por lugar: a ordem não conta qual nasceu primeiro.
  return vistos.length === 0 ? undefined : vistos.sort((a, b) => a.x - b.x || a.y - b.y)
}
