import type { SimboloDeCondicao } from '../condicoesProprias'
import { ICONES_DE_CONTROLE } from './controle'
import { ICONES_DE_CORPO_E_MENTE } from './corpoEMente'
import { ICONES_DE_ELEMENTOS } from './elementos'
import { ICONES_DO_MAR } from './mar'
import { ICONES_DE_MARCAS } from './marcas'
import { ICONES_DE_NATUREZA } from './natureza'
import { ICONES_DE_OBJETOS } from './objetos'
import { ICONES_DE_PROTECAO } from './protecao'
import type { IconeDoCatalogo } from './tipos'
import { desenhoDasPartes, type DesenhoDoIcone } from './traco'

/**
 * O CATÁLOGO GRANDE DE PASTILHAS (pedido de 28/11/2026): os ícones novos, um arquivo por categoria. Moram no
 * campo `desenho` da condição, como os 10 do rework, com a reserva (um dos 14 de antes) no `simbolo`: o app
 * de antes e a tela de quem joga ainda sem esta versão desenham a reserva, e a pastilha não some.
 *
 * Puro: sem DOM, sem Pixi. As categorias, a ordem na tela e a busca moram em `./categorias.ts`, que também
 * conhece os 24 de antes.
 */

/** Os ícones novos por categoria, na ordem da tela. */
export const ICONES_NOVOS_POR_CATEGORIA = {
  elementos: ICONES_DE_ELEMENTOS,
  corpo: ICONES_DE_CORPO_E_MENTE,
  controle: ICONES_DE_CONTROLE,
  protecao: ICONES_DE_PROTECAO,
  marcas: ICONES_DE_MARCAS,
  natureza: ICONES_DE_NATUREZA,
  objetos: ICONES_DE_OBJETOS,
  mar: ICONES_DO_MAR,
} as const

type IconesDoCatalogo = (typeof ICONES_NOVOS_POR_CATEGORIA)[keyof typeof ICONES_NOVOS_POR_CATEGORIA]

/** O id de um ícone do catálogo grande (o que vai no campo `desenho`). */
export type IdDoIcone = IconesDoCatalogo[number]['id']

const TODOS: readonly IconeDoCatalogo[] = Object.values(ICONES_NOVOS_POR_CATEGORIA).flat()

const POR_ID: ReadonlyMap<string, IconeDoCatalogo> = new Map(TODOS.map((icone) => [icone.id, icone]))

/** Os ids do catálogo grande, na ordem das categorias. */
export const IDS_DO_CATALOGO: readonly IdDoIcone[] = TODOS.map((icone) => icone.id as IdDoIcone)

export function ehIconeDoCatalogo(valor: unknown): valor is IdDoIcone {
  return typeof valor === 'string' && POR_ID.has(valor)
}

function iconeDe(id: IdDoIcone): IconeDoCatalogo {
  const icone = POR_ID.get(id)
  if (icone === undefined) throw new Error(`Ícone fora do catálogo: ${id}`)
  return icone
}

export function nomeDoIcone(id: IdDoIcone): string {
  return iconeDe(id).nome
}

export function palavrasDoIcone(id: IdDoIcone): readonly string[] {
  return iconeDe(id).palavras
}

export function reservaDoIcone(id: IdDoIcone): SimboloDeCondicao {
  return iconeDe(id).reserva
}

/** Os desenhos já convertidos: cada ícone vira polilinha uma vez só, na primeira pastilha que o pede. */
const DESENHOS_PRONTOS = new Map<string, DesenhoDoIcone>()

/** O desenho de um ícone do catálogo, no quadrado -1..1 da pastilha. */
export function desenhoDoIcone(id: IdDoIcone): DesenhoDoIcone {
  const pronto = DESENHOS_PRONTOS.get(id)
  if (pronto !== undefined) return pronto
  const icone = iconeDe(id)
  const desenho = icone.pronto ?? desenhoDasPartes(icone)
  DESENHOS_PRONTOS.set(id, desenho)
  return desenho
}
