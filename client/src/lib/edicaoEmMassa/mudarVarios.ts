/**
 * EDIÇÃO EM MASSA (22/12/2026, item 26): a mesma mudança em vários itens selecionados. Pura. O que cada tipo aceita, e os
 * limites dele, moram em `regrasPorTipo.ts`.
 *
 * O CADEADO: o item travado só aceita soltar o cadeado; a cor e o tamanho passam por cima dele sem mexer. O item de camada
 * travada não muda em nada, nem o cadeado (a store avisa qual camada segurou).
 */
import type { CamadaId, MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { mapaDoPiso } from '../pisos'
import type { SelectionSet } from '../selectionModel'
import { TIPOS_DO_EDITOR, comCadaTipo, type EntidadePorTipo, type TipoDoEditor } from '../tiposDoEditor'
import { materialEmComum, type MaterialDoMovel } from './materialDoMovel'
import { REGRAS_POR_TIPO, type RegraDoTipo } from './regrasPorTipo'

export type MudancaEmMassa =
  /** `null` = a cor de fábrica, só nos tipos em que ela é opcional. */
  | { readonly tipo: 'cor'; readonly cor: string | null }
  /** 0,1 a 10, em volta do centro de cada item. */
  | { readonly tipo: 'tamanho'; readonly fator: number }
  | { readonly tipo: 'cadeado'; readonly travado: boolean }

export const FATOR_MIN = 0.1
export const FATOR_MAX = 10

/** `misturada`: os escolhidos têm cores diferentes. `null`: todos na cor de fábrica. */
export type CorDosVarios = string | 'misturada' | null
export type CadeadoDosVarios = 'nenhum' | 'todos' | 'misturado'

/** O que o painel mostra dos escolhidos. Só entram itens que ainda estão no mapa. */
export interface ResumoDosVarios {
  readonly quantos: number
  /** Quantos aceitam cor, os travados inclusive; e quantos deles mudam agora. */
  readonly comCor: number
  readonly soltosComCor: number
  readonly comTamanho: number
  readonly soltosComTamanho: number
  readonly comCadeado: number
  readonly travados: number
  /** A cor dos que mudam agora; com todos travados, a de todos. */
  readonly cor: CorDosVarios
  /** Algum dos que aceitam cor tem cor de fábrica para voltar. */
  readonly temFabrica: boolean
  readonly cadeado: CadeadoDosVarios
  /** Todos os que aceitam cor são móveis de material: as amostras no lugar da cor livre. */
  readonly material: MaterialDoMovel | null
  /** Algum móvel de material entre os que aceitam cor: a cor livre vira o material mais perto. */
  readonly temMaterial: boolean
}

function idsPorTipo(selecao: SelectionSet): ReadonlyMap<SelectionKind, ReadonlySet<string>> {
  const porTipo = new Map<SelectionKind, Set<string>>()
  for (const { kind, id } of selecao) {
    const ids = porTipo.get(kind)
    if (ids === undefined) porTipo.set(kind, new Set([id]))
    else ids.add(id)
  }
  return porTipo
}

/** Passa por cada item escolhido que ainda está no mapa, com a regra do tipo dele. */
function cadaEscolhido(map: MapData, selecao: SelectionSet, ver: <K extends SelectionKind>(tipo: K, item: EntidadePorTipo[K], regra: RegraDoTipo<EntidadePorTipo[K]>) => void): void {
  const verTipo = <K extends SelectionKind>(tipo: K, ids: ReadonlySet<string>): void => {
    const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[tipo]
    const regra: RegraDoTipo<EntidadePorTipo[K]> = REGRAS_POR_TIPO[tipo]
    for (const item of linha.lista(map)) if (ids.has(item.id)) ver(tipo, item, regra)
  }
  for (const [tipo, ids] of idsPorTipo(selecao)) verTipo(tipo, ids)
}

/** O item com a mudança, ou o MESMO item quando o tipo não a aceita, o cadeado o segura ou nada mudou. */
function comAMudanca<T>(map: MapData, item: T, regra: RegraDoTipo<T>, mudanca: MudancaEmMassa): T {
  if (map.lockedLayers.length > 0 && regra.camadaQueSegura(map, item) !== null) return item
  if (mudanca.tipo === 'cadeado') return regra.cadeado?.com(item, mudanca.travado) ?? item
  if (regra.cadeado?.travado(item) === true) return item
  if (mudanca.tipo === 'cor') {
    const { cor } = regra
    return cor === undefined || !cor.aceita(item) || (mudanca.cor === null && !cor.temFabrica) ? item : cor.com(item, mudanca.cor)
  }
  if (!Number.isFinite(mudanca.fator)) return item
  const fator = Math.min(FATOR_MAX, Math.max(FATOR_MIN, mudanca.fator))
  return regra.tamanho?.aceita(item) === true ? regra.tamanho.com(item, fator, map) : item
}

/** Os itens `ids` de cada tipo com a mudança. Nada mudou: o MESMO mapa. */
function comIdsMudados(map: MapData, porTipo: ReadonlyMap<SelectionKind, ReadonlySet<string>>, mudanca: MudancaEmMassa): MapData {
  return comCadaTipo(map, <K extends SelectionKind>(lista: EntidadePorTipo[K][], tipo: K): EntidadePorTipo[K][] => {
    const ids = porTipo.get(tipo)
    if (ids === undefined) return lista
    const regra: RegraDoTipo<EntidadePorTipo[K]> = REGRAS_POR_TIPO[tipo]
    let mudou = false
    const depois = lista.map((item) => {
      if (!ids.has(item.id)) return item
      const novo = comAMudanca(map, item, regra, mudanca)
      if (novo !== item) mudou = true
      return novo
    })
    return mudou ? depois : lista
  })
}

/** A mesma mudança em todos os escolhidos. Nada mudou: o MESMO mapa. */
export function mudarVarios(map: MapData, selecao: SelectionSet, mudanca: MudancaEmMassa): MapData {
  return comIdsMudados(map, idsPorTipo(selecao), mudanca)
}

/** Os itens do tipo que estão no piso com o cadeado fechado. */
export function travadosNoPiso(map: MapData, tipo: SelectionKind, piso: number): SelectionSet {
  return separar(map, daLista(mapaDoPiso(map, piso), tipo)).travados
}

/** Solta o cadeado de todos os itens do tipo no piso. Nenhum travado: o MESMO mapa. */
export function destravarNoPiso(map: MapData, tipo: SelectionKind, piso: number): MapData {
  return mudarVarios(map, travadosNoPiso(map, tipo, piso), { tipo: 'cadeado', travado: false })
}

function daLista<K extends SelectionKind>(map: MapData, kind: K): SelectionSet {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[kind]
  return linha.lista(map).map(({ id }) => ({ kind, id }))
}

function separar(map: MapData, selecao: SelectionSet): { readonly soltos: SelectionSet; readonly travados: SelectionSet } {
  const presos = new Set<string>()
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    if (regra.cadeado?.travado(item) === true) presos.add(`${tipo}:${item.id}`)
  })
  if (presos.size === 0) return { soltos: selecao, travados: [] }
  const ehPreso = ({ kind, id }: SelectionSet[number]): boolean => presos.has(`${kind}:${id}`)
  return { soltos: selecao.filter((item) => !ehPreso(item)), travados: selecao.filter(ehPreso) }
}

/**
 * O que o Delete e o recortar levam: com 2 ou mais escolhidos, o travado fica. Um só, escolhido de propósito (o laço e o
 * Ctrl+A pulam os travados), segue saindo como sempre.
 */
export function separarOsTravados(map: MapData, selecao: SelectionSet): { readonly apagar: SelectionSet; readonly ficam: number } {
  if (selecao.length < 2) return { apagar: selecao, ficam: 0 }
  const { soltos, travados } = separar(map, selecao)
  return { apagar: soltos, ficam: travados.length }
}

/** As camadas travadas que seguram algum dos escolhidos, sem repetir: a store dá o aviso de cada uma. */
export function camadasQueSeguram(map: MapData, selecao: SelectionSet): CamadaId[] {
  if (map.lockedLayers.length === 0) return []
  const camadas = new Set<CamadaId>()
  cadaEscolhido(map, selecao, (_tipo, item, regra) => {
    const camada = regra.camadaQueSegura(map, item)
    if (camada !== null) camadas.add(camada)
  })
  return [...camadas]
}

export function resumoDosVarios(map: MapData, selecao: SelectionSet): ResumoDosVarios {
  let quantos = 0
  let comCor = 0
  let soltosComCor = 0
  let comTamanho = 0
  let soltosComTamanho = 0
  let comCadeado = 0
  let travados = 0
  let temFabrica = false
  const cores = { soltos: new Set<string | null>(), todos: new Set<string | null>() }
  const idsComCor = new Set<string>()
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    quantos += 1
    const travado = regra.cadeado?.travado(item) === true
    if (regra.cadeado !== undefined) comCadeado += 1
    if (travado) travados += 1
    if (regra.tamanho?.aceita(item) === true) {
      comTamanho += 1
      if (!travado) soltosComTamanho += 1
    }
    if (regra.cor === undefined || !regra.cor.aceita(item)) return
    comCor += 1
    temFabrica ||= regra.cor.temFabrica
    if (tipo === 'prop') idsComCor.add(item.id)
    const cor = regra.cor.agora(item)
    cores.todos.add(cor)
    if (travado) return
    soltosComCor += 1
    cores.soltos.add(cor)
  })
  const moveis = map.props.filter((prop) => idsComCor.has(prop.id))
  const material = moveis.length === comCor ? materialEmComum(moveis) : null
  const [cor = null, ...outras] = cores.soltos.size > 0 ? cores.soltos : cores.todos
  return {
    quantos,
    comCor,
    soltosComCor,
    comTamanho,
    soltosComTamanho,
    comCadeado,
    travados,
    cor: outras.length > 0 ? 'misturada' : cor,
    temFabrica,
    cadeado: travados === 0 ? 'nenhum' : travados === comCadeado ? 'todos' : 'misturado',
    material,
    temMaterial: moveis.some((movel) => materialEmComum([movel]) !== null),
  }
}
