import type { PedidoDoInterior } from '../../regras/interior/aplicar'
import { EPOCA_PADRAO, PADRAO_PADRAO } from '../../regras/interior/arranjo'
import { tirarOsSoltos, trocarOsMoveis } from '../../regras/interior/citados'
import { gradeDaSala } from '../../regras/interior/gradeDaSala'
import { modeloDeInterior, type VarianteDoInterior } from '../../regras/interior/modelos'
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
  const sala = map.regions.find((r) => r.id === pedido.salaId)
  const modelo = modeloDeInterior(pedido.modeloId)
  if (sala === undefined || sala.room === undefined || modelo === undefined) return []
  const base = tirarOsSoltos(map, pedido.tirarAntes ?? [], pedido.fora).map
  const daVez = pedido.modo === 'trocar' ? trocarOsMoveis(base, sala.id, pedido.fora).map : base
  const grade = gradeDaSala(daVez, sala.id)
  if (grade === null) return []
  return variantesQueServem(grade, modelo, pedido.opcoes?.epoca ?? EPOCA_PADRAO, pedido.opcoes?.padrao ?? PADRAO_PADRAO)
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
