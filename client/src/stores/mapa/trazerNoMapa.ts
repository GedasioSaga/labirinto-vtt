/** TRAZER PARA DENTRO (E08): a conta pura que põe de volta no mapa o que ficou além da borda. */
import { presosNoLugar } from '../../lib/edicaoEmMassa/mudarVarios'
import { caixaDeTodas } from '../../lib/foraDoMapa/caixas'
import { conjuntosDeFora } from '../../lib/foraDoMapa/conjuntos'
import { pecasDeFora } from '../../lib/foraDoMapa/fora'
import { passoParaDentro } from '../../lib/foraDoMapa/passo'
import { chaveDoItem } from '../../lib/gruposSalvos'
import * as mapFactory from '../../lib/mapFactory'
import { selectionToAreaSelection, type SelectionSet } from '../../lib/selectionModel'
import { emCimaDosEscolhidos } from '../../regras/interior/oQueEstaEmCima'
import type { MapData } from '../../types/map'
import { moverSelecaoNoArrasto, reparentRooms } from './ajudantes'
import { movedRoomIds } from './selecao'

export interface Trazidos {
  readonly map: MapData
  /** O que andou, para a seleção mostrar onde caiu. */
  readonly itens: SelectionSet
  /** Quantas peças o cadeado segurou do lado de fora. */
  readonly travados: number
}

interface Passo {
  readonly dx: number
  readonly dy: number
}

/**
 * O veículo com corpo sozinho vira para onde anda (`moveAreaSelection`), e o carro estacionado de frente para a garagem
 * chegaria de costas: aqui ele vem com o rumo que tinha.
 */
function mover(map: MapData, itens: SelectionSet, { dx, dy }: Passo): MapData {
  const [unico] = itens
  const veiculo = itens.length === 1 && unico.kind === 'token' ? map.tokens.find((t) => t.id === unico.id && t.corpo !== undefined) : undefined
  if (veiculo !== undefined) return mapFactory.setTokenPosition(map, veiculo.id, veiculo.x + dx, veiculo.y + dy, veiculo.rotation ?? 0)
  return moverSelecaoNoArrasto(map, itens, dx, dy, undefined, emCimaDosEscolhidos(map, selectionToAreaSelection(itens).props))
}

/**
 * `pedidos` de volta para dentro da borda. Relê o mapa: o que já voltou, ou saiu do mapa, não anda de novo.
 *
 * Quando tudo junto cabe, o passo é UM só e o arranjo entre as peças fica como estava. Quando não cabe, cada conjunto
 * (as peças que se tocam) vai inteiro até a beira mais perto dele.
 */
export function trazerNoMapa(map: MapData, pedidos: SelectionSet): Trazidos {
  const querem = new Set(pedidos.map(chaveDoItem))
  const fora = pecasDeFora(map).fora.filter((peca) => querem.has(chaveDoItem(peca.item)))
  const presos = presosNoLugar(map, fora.map((peca) => peca.item))
  const soltas = fora.filter((peca) => !presos.has(chaveDoItem(peca.item)))
  const itens = soltas.map((peca) => peca.item)
  const todas = caixaDeTodas(soltas.map((peca) => peca.caixa))
  if (todas === null) return { map, itens: [], travados: presos.size }

  let next = map
  const juntos = passoParaDentro(todas, map)
  if (!juntos.maior) next = mover(map, itens, juntos)
  else {
    // Os conjuntos de passo igual andam numa vez só: mil cadeiras soltas não são mil voltas pelo mapa inteiro.
    const porPasso = new Map<string, { passo: Passo; itens: SelectionSet }>()
    for (const conjunto of conjuntosDeFora(map, soltas)) {
      const passo = passoParaDentro(conjunto.caixa, map)
      const chave = `${passo.dx}|${passo.dy}`
      porPasso.set(chave, { passo, itens: [...(porPasso.get(chave)?.itens ?? []), ...conjunto.itens] })
    }
    for (const grupo of porPasso.values()) next = mover(next, grupo.itens, grupo.passo)
  }
  return { map: next === map ? map : reparentRooms(next, movedRoomIds(next, itens), map), itens, travados: presos.size }
}
