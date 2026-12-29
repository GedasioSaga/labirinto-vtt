/**
 * O QUE FICA FORA DO MAPA E O EDITOR NÃO ESCOLHE (29/12/2026): a poça, o gás pintado, o papel no chão e o selo de jogo. Não são tipo
 * da seleção (`types/tools.ts`), então a lista do mestre os conta e os traz por aqui.
 *
 * A poça, o papel e o selo estão FORA pelo centro, como a ficha. O gás, só quando nenhuma casa dele naquele andar ficou no mapa:
 * o que a borda corta segue pintado do lado de dentro. O papel e o selo postos num objeto vão com o objeto.
 */
import type { Bounds } from '../../pixi/world'
import { papelMovido } from '../../documentos/noMapa'
import { type BordaDoMapa, dentroDaBorda, ladoDaCaixa } from '../../regras/bordaDoMapa'
import { gasLevado, retangulosDoGas, vagaDoGas } from '../../regras/gas'
import { raioEmPx } from '../../regras/pocas'
import type { MapData } from '../../types/map'
import type { SelectionKind } from '../../types/tools'
import { atualizarDesafio, outroLugarDoDesafio, patchDoOutroLugar, patchDoSeloMovido } from '../desafios'
import type { SelectionItem } from '../selectionModel'
import { juntarCaixas } from './encostadas'

export type TipoSemSelecao = 'poca' | 'gas' | 'papel' | 'selo'
export type TipoDeFora = SelectionKind | TipoSemSelecao

export interface ItemSemSelecao {
  readonly kind: TipoSemSelecao
  readonly id: string
}

/** Uma peça da lista de fora do mapa, escolhível no editor ou não. */
export type ItemDeFora = SelectionItem | ItemSemSelecao

export interface PecaSemSelecao {
  readonly item: ItemSemSelecao
  readonly piso: number
  readonly caixa: Bounds
  /** Os pedaços dela, quando o que conta não é o centro (as faixas do gás). */
  readonly pedacos?: readonly Bounds[]
}

interface Passo {
  readonly dx: number
  readonly dy: number
}

const SEM_SELECAO: ReadonlySet<TipoDeFora> = new Set<TipoDeFora>(['poca', 'gas', 'papel', 'selo'])

const semSelecao = (item: ItemDeFora): item is ItemSemSelecao => SEM_SELECAO.has(item.kind)

/** As que o editor sabe escolher. */
export const doEditor = (itens: readonly ItemDeFora[]): SelectionItem[] => itens.filter((item): item is SelectionItem => !semSelecao(item))

/** A chave de uma peça da lista. A do editor é a mesma de `chaveDoItem`. */
export const chaveDeFora = ({ kind, id }: ItemDeFora): string => `${kind}:${id}`

/** O selo do jogo `desafioId` no lugar `ponto` (0 = o do próprio desafio; 1 em diante, os outros lugares da cooperação). */
export const idDoSelo = (desafioId: string, ponto: number): string => `${ponto}:${desafioId}`
/** O gás do andar `piso`: o mesmo gás pintado em dois andares são duas peças. */
const idDoGas = (gasId: string, piso: number): string => `${piso}:${gasId}`

const emVolta = ({ x, y }: { readonly x: number; readonly y: number }, meio: number): Bounds => ({ minX: x - meio, minY: y - meio, maxX: x + meio, maxY: y + meio })

function selos(map: MapData): PecaSemSelecao[] {
  return (map.desafios ?? []).flatMap((desafio) =>
    [{ lugar: desafio.lugar, piso: desafio.piso }, ...(desafio.outrosLugares ?? [])].flatMap(({ lugar, piso }, ponto): PecaSemSelecao[] =>
      lugar.tipo === 'ponto' ? [{ item: { kind: 'selo', id: idDoSelo(desafio.id, ponto) }, piso: piso ?? 0, caixa: emVolta(lugar, map.grid / 2) }] : [],
    ),
  )
}

function gases(map: MapData): PecaSemSelecao[] {
  const { gas } = map
  if (gas === undefined) return []
  // A nuvem do frasco some sozinha em segundos: não é peça que ficou.
  return gas.gases.filter((g) => g.nuvem === undefined).flatMap((g) =>
    g.casas.flatMap(({ piso = 0 }): PecaSemSelecao[] => {
      const pedacos = retangulosDoGas(gas, g, piso).map(({ x, y, w, h }): Bounds => ({ minX: x, minY: y, maxX: x + w, maxY: y + h }))
      return pedacos.length === 0 ? [] : [{ item: { kind: 'gas', id: idDoGas(g.id, piso) }, piso, caixa: pedacos.reduce(juntarCaixas), pedacos }]
    }),
  )
}

const PRONTAS = new WeakMap<MapData, readonly PecaSemSelecao[]>()

/** Todas as deste mapa, com o lugar delas, de fora ou não. */
export function pecasSemSelecao(map: MapData): readonly PecaSemSelecao[] {
  const guardadas = PRONTAS.get(map)
  if (guardadas !== undefined) return guardadas
  const pecas = [
    ...(map.pocas ?? []).map((poca): PecaSemSelecao => ({ item: { kind: 'poca', id: poca.id }, piso: poca.piso ?? 0, caixa: emVolta(poca, raioEmPx(poca, map.grid)) })),
    ...gases(map),
    ...(map.documentos ?? []).flatMap(({ id, lugar, piso }): PecaSemSelecao[] => (lugar.tipo === 'ponto' ? [{ item: { kind: 'papel', id }, piso: piso ?? 0, caixa: emVolta(lugar, map.grid / 2) }] : [])),
    ...selos(map),
  ].filter(({ caixa }) => Number.isFinite(caixa.minX + caixa.minY + caixa.maxX + caixa.maxY))
  PRONTAS.set(map, pecas)
  return pecas
}

export function foraDaBorda({ caixa, pedacos }: PecaSemSelecao, borda: BordaDoMapa): boolean {
  if (pedacos !== undefined) return pedacos.every((pedaco) => ladoDaCaixa(borda, pedaco) === 'fora')
  return !dentroDaBorda(borda, { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 })
}

function seloLevado(map: MapData, id: string, { dx, dy }: Passo): MapData {
  for (const desafio of map.desafios ?? []) {
    for (let ponto = 0; ponto <= (desafio.outrosLugares?.length ?? 0); ponto += 1) {
      if (idDoSelo(desafio.id, ponto) !== id) continue
      const { lugar, piso = 0 } = ponto === 0 ? desafio : outroLugarDoDesafio(desafio, ponto)
      if (lugar.tipo !== 'ponto') return map
      if (ponto === 0) return atualizarDesafio(map, desafio.id, patchDoSeloMovido(lugar.x + dx, lugar.y + dy, piso))
      const novo = { lugar: { ...lugar, x: Math.round(lugar.x + dx), y: Math.round(lugar.y + dy) }, ...(piso === 0 ? {} : { piso }) }
      return atualizarDesafio(map, desafio.id, patchDoOutroLugar(desafio, ponto, novo))
    }
  }
  return map
}

export interface Levados {
  readonly map: MapData
  /** Quantos gases ficaram por cima de outro, por falta de lugar. */
  readonly gasesJuntos: number
}

/**
 * O gás anda em casas da grade dele, que pode não ser a do mapa: arredonda para o lado de dentro. Onde já há outro gás, ele vai para a
 * vaga mais perto (`vagaDoGas`); sem vaga fica por cima, e as casas dos dois seguem guardadas.
 */
function gasesLevados(map: MapData, ids: ReadonlySet<string>, { dx, dy }: Passo): Levados {
  if (map.gas === undefined) return { map, gasesJuntos: 0 }
  const { casa } = map.gas
  const emCasas = (px: number): number => (px < 0 ? Math.floor(px / casa) : Math.ceil(px / casa))
  const pedido = [emCasas(dx), emCasas(dy)] as const
  const area = [Math.floor((map.width * map.grid) / casa), Math.floor((map.height * map.grid) / casa)] as const
  let gas = map.gas
  let gasesJuntos = 0
  for (const g of map.gas.gases) {
    for (const { piso = 0 } of g.casas) {
      if (!ids.has(idDoGas(g.id, piso))) continue
      const vaga = vagaDoGas(gas, g.id, piso, pedido, area)
      gas = gasLevado(gas, g.id, piso, vaga ?? pedido)
      if (vaga !== null) continue
      gasesJuntos += 1
      // O último da lista é o de cima.
      gas = { ...gas, gases: [...gas.gases.filter((um) => um.id !== g.id), ...gas.gases.filter((um) => um.id === g.id)] }
    }
  }
  return { map: gas === map.gas ? map : { ...map, gas }, gasesJuntos }
}

/** As que o editor não escolhe, entre `itens`, andando o passo. Nenhuma: o mesmo mapa. */
export function levarSemSelecao(map: MapData, itens: readonly ItemDeFora[], passo: Passo): Levados {
  const doTipo = (tipo: TipoSemSelecao): ReadonlySet<string> => new Set(itens.flatMap((item) => (item.kind === tipo ? [item.id] : [])))
  const [pocas, papeis, doGas] = [doTipo('poca'), doTipo('papel'), doTipo('gas')]
  let next = map
  if (pocas.size > 0) next = { ...next, pocas: next.pocas?.map((poca) => (pocas.has(poca.id) ? { ...poca, x: poca.x + passo.dx, y: poca.y + passo.dy } : poca)) }
  if (papeis.size > 0)
    next = { ...next, documentos: next.documentos?.map((papel) => (papeis.has(papel.id) && papel.lugar.tipo === 'ponto' ? papelMovido(papel, papel.lugar.x + passo.dx, papel.lugar.y + passo.dy, papel.piso ?? 0) : papel)) }
  const comGas = doGas.size > 0 ? gasesLevados(next, doGas, passo) : { map: next, gasesJuntos: 0 }
  next = comGas.map
  for (const id of doTipo('selo')) next = seloLevado(next, id, passo)
  return { map: next, gasesJuntos: comGas.gasesJuntos }
}
