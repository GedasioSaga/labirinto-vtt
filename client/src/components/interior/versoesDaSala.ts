import type { PedidoDoInterior } from '../../regras/interior/aplicar'
import { EPOCA_PADRAO, PADRAO_PADRAO } from '../../regras/interior/arranjo'
import { tirarOsSoltos, trocarOsMoveis } from '../../regras/interior/citados'
import { gradeDaSala, type GradeDaSala } from '../../regras/interior/gradeDaSala'
import { modeloDeInterior, type VarianteDoInterior } from '../../regras/interior/modelos'
import type { ArranjoSalvo } from '../../regras/interior/meusArranjos'
import type { OndeAplicar } from '../../regras/interior/receita'
import { variantesQueServem } from '../../regras/interior/variantes'
import type { MapData } from '../../types/map'

/*
 * AS VERSÕES À VISTA (18/12/2026, volta 2 do conselho; pedido do dono: "poder clicar e escolher um modelo e eu ir
 * mudando", "umas 20-100 variações"): as variantes do modelo aberto que servem à época, à riqueza e ao tamanho desta
 * sala, na ordem da regra (a base primeiro). Puro e sem React: a tela desenha uma miniatura por versão e o clique força
 * a escolhida (`OpcoesDoArranjo.variante`).
 *
 * A sala é a do clique de verdade: o `mobiliarSala` arranja depois de tirar os móveis do clique anterior (pelo filtro
 * do Trocar, `tirarOsSoltos`: o que ganhou uso no meio fica) e, no Trocar, os soltos; o que fica ocupa casas e muda o
 * tamanho livre. A lista sai da mesma grade, então a versão da miniatura é a que o clique põe. Mudou o começo do
 * `mobiliarSala` (`regras/interior/aplicar.ts`): mude aqui junto.
 */

/** As versões do modelo do pedido nesta sala, como a regra as escolhe. Sala, modelo ou grade que faltam: nenhuma. */
export function versoesDaSala(map: MapData, pedido: PedidoDoInterior): readonly VarianteDoInterior[] {
  const modelo = modeloDeInterior(pedido.modeloId)
  const grade = modelo === undefined ? null : gradeDoClique(map, pedido)
  if (modelo === undefined || grade === null) return []
  return variantesQueServem(grade, modelo, pedido.opcoes?.epoca ?? EPOCA_PADRAO, pedido.opcoes?.padrao ?? PADRAO_PADRAO)
}

/** A grade que o clique arranja: a sala depois de tirar os do clique anterior e, no Trocar, os soltos. */
function gradeDoClique(map: MapData, onde: Pick<PedidoDoInterior, 'salaId' | 'modo' | 'tirarAntes' | 'fora'>): GradeDaSala | null {
  const sala = map.regions.find((r) => r.id === onde.salaId)
  if (sala === undefined || sala.room === undefined) return null
  const base = tirarOsSoltos(map, onde.tirarAntes ?? [], onde.fora).map
  const daVez = onde.modo === 'trocar' ? trocarOsMoveis(base, sala.id, onde.fora).map : base
  return gradeDaSala(daVez, sala.id)
}

/**
 * "MEUS ARRANJOS": as versões que servem a esta sala para cada receita guardada (os ids, pela receita: o modelo, a
 * época e a riqueza dela), numa grade só, a do clique. A receita de modelo desconhecido fica sem nenhuma.
 */
export function versoesDasReceitas(map: MapData, onde: OndeAplicar, receitas: readonly ArranjoSalvo[]): ReadonlyMap<string, readonly string[]> {
  const porReceita = new Map<string, readonly string[]>()
  const grade = gradeDoClique(map, onde)
  const porChave = new Map<string, readonly string[]>()
  for (const r of receitas) {
    const chave = `${r.modeloId}|${r.epoca}|${r.padrao}`
    let ids = porChave.get(chave)
    if (ids === undefined) {
      const modelo = modeloDeInterior(r.modeloId)
      ids = grade === null || modelo === undefined ? [] : variantesQueServem(grade, modelo, r.epoca, r.padrao).map((v) => v.id)
      porChave.set(chave, ids)
    }
    porReceita.set(r.id, ids)
  }
  return porReceita
}

/**
 * A versão depois de `atual`, dando a volta no fim da lista. `null` quando não há para onde ir (uma versão só, ou
 * nenhuma): o "Outra versão" sorteia outro arranjo da mesma. A atual fora da lista (a época ou a riqueza mudou) vai
 * à primeira.
 */
export function proximaVersao(versoes: readonly VarianteDoInterior[], atual: string): string | null {
  if (versoes.length < 2) return null
  const i = versoes.findIndex((v) => v.id === atual)
  return versoes[(i + 1) % versoes.length].id
}

/** A versão continua valendo nestas opções: está na lista. */
export const versaoServe = (versoes: readonly VarianteDoInterior[], id: string): boolean => versoes.some((v) => v.id === id)
