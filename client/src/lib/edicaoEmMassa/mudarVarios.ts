/**
 * EDIÇÃO EM MASSA (22/12/2026, item 26): a mesma mudança em vários itens selecionados. Pura. O que cada tipo aceita, e os
 * limites dele, moram em `regrasPorTipo.ts`.
 *
 * O CADEADO: o item travado só aceita soltar o cadeado; a cor e o tamanho passam por cima dele sem mexer. O item de camada
 * travada não muda em nada, nem o cadeado (a store avisa qual camada segurou).
 *
 * O QUE ESTÁ EM CIMA dos móveis (`regras/interior/oQueEstaEmCima.ts`) acompanha o tamanho novo deles, o travado inclusive;
 * ao apagar, o travado fica.
 */
import { noTamanhoComOsDeCima, selecaoComOsDeCima } from '../../regras/interior/oQueEstaEmCima'
import { aguaTrancada } from '../../regras/relevo/aguaTrancada'
import type { BrilhoDoAbismo, CamadaId, MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { contextoDeCamadas } from '../camadas/consulta'
import { ficaEmCima } from '../doMobilia/catalogo'
import { mapaDoPiso } from '../pisos'
import type { SelectionItem, SelectionSet } from '../selectionModel'
import { TIPOS_DO_EDITOR, TODOS_OS_TIPOS, comCadaTipo, type EntidadePorTipo, type TipoDoEditor } from '../tiposDoEditor'
import { materialDoMovel, materialEmComum, type MaterialDoMovel } from './materialDoMovel'
import { REGRAS_POR_TIPO, type RegraDoTipo } from './regrasPorTipo'
import { aceitaPintura, pinturaEmComum, type PinturaDoObjeto } from '../mobilia/pinturaDoObjeto'

export type MudancaEmMassa =
  /** `null` = a cor de fábrica, só nos tipos em que ela é opcional. */
  | { readonly tipo: 'cor'; readonly cor: string | null }
  /** As duas tintas, só nos objetos que pintam (`lib/mobilia/pinturaDoObjeto.ts`). */
  | { readonly tipo: 'pintura'; readonly pintura: PinturaDoObjeto }
  /** Só nos abismos; `null` = sem brilho. */
  | { readonly tipo: 'brilho'; readonly brilho: BrilhoDoAbismo | null }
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
  /** O tamanho de todos eles é só a largura (rios e trilhos). */
  readonly soLargura: boolean
  /** O brilho dos abismos escolhidos; `null` = nenhum abismo. */
  readonly brilho: BrilhoDoAbismo | 'nenhum' | 'misturado' | null
  /** Quantos entram na conta do cadeado: a ficha de jogador solta não entra. */
  readonly comCadeado: number
  readonly travados: number
  /** Fichas de jogador soltas: o "travar todos" não as pega. */
  readonly jogadoresFora: number
  /** A cor dos que mudam agora; com todos travados, a de todos. */
  readonly cor: CorDosVarios
  /** Algum dos que aceitam cor tem cor de fábrica para voltar. */
  readonly temFabrica: boolean
  readonly cadeado: CadeadoDosVarios
  /** Todos os que aceitam cor são móveis de material: as amostras no lugar da cor livre. */
  readonly material: MaterialDoMovel | null
  /** Algum móvel de material entre os que aceitam cor: a cor livre vira o material mais perto. */
  readonly temMaterial: boolean
  /** Os objetos com cor à escolha (a Marinha) entre os escolhidos; `null` = nenhum. */
  readonly pintura: { readonly agora: PinturaDoObjeto | 'misturada'; readonly quantos: number; readonly soltos: number; readonly primeiro: string | undefined } | null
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

/** A cor à escolha dos objetos selecionados que a têm; com algum destravado, vale a dos destravados. */
function pinturaDosVarios(map: MapData, selecao: SelectionSet): ResumoDosVarios['pintura'] {
  const ids = new Set(selecao.filter((s) => s.kind === 'prop').map((s) => s.id))
  const queDaoCor = map.props.filter((prop) => ids.has(prop.id) && aceitaPintura(prop.mobilia, prop.mobiliaVersao))
  const soltos = queDaoCor.filter((prop) => prop.locked !== true)
  const agora = pinturaEmComum(soltos.length > 0 ? soltos : queDaoCor)
  return agora === null ? null : { agora, quantos: queDaoCor.length, soltos: soltos.length, primeiro: queDaoCor[0]?.mobilia }
}

function brilhoDosVarios(map: MapData, selecao: SelectionSet): ResumoDosVarios['brilho'] {
  const ids = new Set(selecao.filter((s) => s.kind === 'abismo').map((s) => s.id))
  const [brilho, ...outros] = new Set((map.abismos ?? []).filter((a) => ids.has(a.id)).map((a) => a.brilho ?? ('nenhum' as const))) // `as const`: o nome, e não um texto qualquer
  return brilho === undefined ? null : outros.length > 0 ? 'misturado' : brilho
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
  if (mudanca.tipo === 'pintura') return regra.pintura?.(item, mudanca.pintura) ?? item
  if (mudanca.tipo === 'brilho') return regra.brilho?.(item, mudanca.brilho) ?? item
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

/**
 * Cada móvel que mudou de tamanho espalha o que está em cima dele na mesma proporção, sem passar da beira, como a alça do
 * tamanho: o prato pendurado para fora ficava no ar e, se a mesa era secreta, ia sozinho para a jogadora.
 */
function comOsDeCimaNoLugar(antes: MapData, depois: MapData): MapData {
  const deCima = antes.props.filter(ficaEmCima)
  if (depois.props === antes.props || deCima.length === 0) return depois
  const deAntes = new Map(antes.props.map((prop) => [prop.id, prop]))
  let { props } = depois
  for (const movel of depois.props) {
    const era = deAntes.get(movel.id)
    if (era !== undefined && era !== movel) props = noTamanhoComOsDeCima(props, movel.id, [era, ...deCima])
  }
  return props === depois.props ? depois : { ...depois, props }
}

/** A mesma mudança em todos os escolhidos. Nada mudou: o MESMO mapa. */
export function mudarVarios(map: MapData, selecao: SelectionSet, mudanca: MudancaEmMassa): MapData {
  const depois = comIdsMudados(map, idsPorTipo(selecao), mudanca)
  return mudanca.tipo === 'tamanho' ? comOsDeCimaNoLugar(map, depois) : depois
}

/**
 * Os que o "travar todos" pega. A FICHA DE JOGADOR fica de fora: travada, a dona para de andar, e para isso já existe o
 * Congelar. A que o mestre travou na ficha dela entra na conta como os outros, e soltar solta todas.
 */
export function semFichasDeJogador(selecao: SelectionSet, fichasDeJogador: ReadonlySet<string>): SelectionSet {
  return selecao.filter(({ kind, id }) => kind !== 'token' || !fichasDeJogador.has(id))
}

/** Os itens com o cadeado fechado no piso, de um tipo ou, sem `tipo`, de todos. */
export function travadosNoPiso(map: MapData, piso: number, tipo?: SelectionKind): SelectionSet {
  const doPiso = mapaDoPiso(map, piso)
  return (tipo === undefined ? TODOS_OS_TIPOS : [tipo]).flatMap((kind) => travadosDoTipo(doPiso, kind))
}

function travadosDoTipo<K extends SelectionKind>(map: MapData, kind: K): SelectionSet {
  const { cadeado }: RegraDoTipo<EntidadePorTipo[K]> = REGRAS_POR_TIPO[kind]
  if (cadeado === undefined) return []
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[kind]
  return linha.lista(map).flatMap((item) => (cadeado.travado(item) ? [{ kind, id: item.id }] : []))
}

export interface ContagemDosTravados {
  readonly todos: number
  /** Quantos deles não estão entre os escolhidos. */
  readonly fora: number
}

/** Quantos itens estão travados no piso, e quantos deles a seleção não alcança. */
export function contarTravados(map: MapData, piso: number, selecao: SelectionSet): ContagemDosTravados {
  const travados = travadosNoPiso(map, piso)
  if (travados.length === 0) return { todos: 0, fora: 0 }
  const escolhidos = new Set(selecao.map(chaveDoItem))
  return { todos: travados.length, fora: travados.filter((item) => !escolhidos.has(chaveDoItem(item))).length }
}

function chaveDoItem({ kind, id }: SelectionItem): string {
  return `${kind}:${id}`
}

/** O cadeado de um item só; `null` = o tipo não tem cadeado, ou o item saiu do mapa. */
export function cadeadoDoItem(map: MapData, { kind, id }: SelectionItem): 'travado' | 'solto' | null {
  return cadeadoNoTipo(map, kind, id)
}

function cadeadoNoTipo<K extends SelectionKind>(map: MapData, kind: K, id: string): 'travado' | 'solto' | null {
  const { cadeado }: RegraDoTipo<EntidadePorTipo[K]> = REGRAS_POR_TIPO[kind]
  if (cadeado === undefined) return null
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[kind]
  const item = linha.lista(map).find((outro) => outro.id === id)
  if (item === undefined) return null
  return cadeado.travado(item) ? 'travado' : 'solto'
}

function separar(map: MapData, selecao: SelectionSet): { readonly soltos: SelectionSet; readonly travados: SelectionSet } {
  const presos = new Set<string>()
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    if (regra.cadeado?.travado(item) === true) presos.add(chaveDoItem({ kind: tipo, id: item.id }))
  })
  if (presos.size === 0) return { soltos: selecao, travados: [] }
  const ehPreso = (item: SelectionItem): boolean => presos.has(chaveDoItem(item))
  return { soltos: selecao.filter((item) => !ehPreso(item)), travados: selecao.filter(ehPreso) }
}

/** Os escolhidos que nenhum gesto move, pela chave: os de cadeado fechado e os de camada travada. */
export function presosNoLugar(map: MapData, selecao: SelectionSet): ReadonlySet<string> {
  const presos = new Set<string>()
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    if (regra.cadeado?.travado(item) === true || regra.camadaQueSegura(map, item) !== null) presos.add(chaveDoItem({ kind: tipo, id: item.id }))
  })
  return presos
}

/** Os escolhidos de camada travada, pela chave: esses nem o clique no mapa pega. */
export function daCamadaTravada(map: MapData, selecao: SelectionSet): ReadonlySet<string> {
  const presos = new Set<string>()
  if (map.lockedLayers.length === 0) return presos
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    if (regra.camadaQueSegura(map, item) !== null) presos.add(chaveDoItem({ kind: tipo, id: item.id }))
  })
  return presos
}

export interface OQueSai {
  /** Os escolhidos que saem. */
  readonly apagar: SelectionSet
  /** Eles e, no fim, o que está solto em cima dos móveis deles. */
  readonly comOsDeCima: SelectionSet
  /** Quantos travados ficam ao todo, para o aviso: os escolhidos e os que estão em cima de um móvel que sai. */
  readonly ficam: number
}

/**
 * O que o Delete, o recortar e a borracha levam: com 2 ou mais escolhidos, o travado fica. Um só, escolhido de propósito (o laço e o
 * Ctrl+A pulam os travados), segue saindo como sempre. O que está em cima dos móveis que saem vai junto, menos o que tem
 * cadeado (o dele ou o da camada), com um escolhido ou com vários: esse o mestre não escolheu. A água de uma forma trancada do relevo
 * também fica, mesmo escolhida sozinha: o cadeado é o da forma.
 */
export function separarOsTravados(map: MapData, selecao: SelectionSet): OQueSai {
  const { soltos: semCadeado, travados: comCadeado } = selecao.length < 2 ? { soltos: selecao, travados: [] } : separar(map, selecao)
  const doRelevo = semCadeado.filter(({ kind, id }) => kind === 'agua' && aguaTrancada(map, id))
  const soltos = doRelevo.length === 0 ? semCadeado : semCadeado.filter((item) => !doRelevo.includes(item))
  const travados = [...comCadeado, ...doRelevo]
  const emCima = selecaoComOsDeCima(map, soltos).slice(soltos.length)
  if (emCima.length === 0) return { apagar: soltos, comOsDeCima: soltos, ficam: travados.length }
  const camadas = contextoDeCamadas(map)
  const presos = new Set(map.props.flatMap((prop) => (camadas.podeMexer('objeto', prop) ? [] : [prop.id])))
  const ficamEmCima = emCima.flatMap(({ id }) => (presos.has(id) ? [id] : []))
  // O travado que também foi escolhido já está nos `travados`.
  const contados = new Set(travados.map(chaveDoItem))
  return {
    apagar: soltos,
    comOsDeCima: [...soltos, ...emCima.filter(({ id }) => !presos.has(id))],
    ficam: travados.length + ficamEmCima.filter((id) => !contados.has(chaveDoItem({ kind: 'prop', id }))).length,
  }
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

const NENHUMA_FICHA: ReadonlySet<string> = new Set()

export function resumoDosVarios(map: MapData, selecao: SelectionSet, fichasDeJogador: ReadonlySet<string> = NENHUMA_FICHA): ResumoDosVarios {
  let quantos = 0
  let comCor = 0
  let soltosComCor = 0
  let comTamanho = 0
  let soltosComTamanho = 0
  let soLargura = true
  let comCadeado = 0
  let travados = 0
  let jogadoresFora = 0
  let temFabrica = false
  const cores = { soltos: new Set<string | null>(), todos: new Set<string | null>() }
  const idsComCor = new Set<string>()
  cadaEscolhido(map, selecao, (tipo, item, regra) => {
    quantos += 1
    const travado = regra.cadeado?.travado(item) === true
    if (tipo === 'token' && !travado && fichasDeJogador.has(item.id)) jogadoresFora += 1
    else if (regra.cadeado !== undefined) comCadeado += 1
    if (travado) travados += 1
    if (regra.tamanho?.aceita(item) === true) {
      comTamanho += 1
      if (regra.tamanho.ehLargura?.(item) !== true) soLargura = false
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
    soLargura,
    brilho: brilhoDosVarios(map, selecao),
    comCadeado,
    travados,
    jogadoresFora,
    cor: outras.length > 0 ? 'misturada' : cor,
    temFabrica,
    cadeado: travados === 0 ? 'nenhum' : travados === comCadeado ? 'todos' : 'misturado',
    material,
    temMaterial: material !== null || moveis.some((movel) => materialDoMovel(movel) !== null),
    pintura: pinturaDosVarios(map, selecao),
  }
}
