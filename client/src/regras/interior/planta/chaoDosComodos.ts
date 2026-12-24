import type { PinceladaDeTextura, Region } from '../../../types/map'
import type { PadraoDaZona } from '../../../types/mapa/epoca'
import type { GradeDaSala } from '../gradeDaSala'
import type { PlantaGerada } from './gerador'
import type { UsoDoComodo } from './programa'
import { contornosDoComodo } from './salaDoComodo'

/*
 * O CHÃO DE CADA CÔMODO (24/12/2026, o conselho dos cômodos, item 15): a cozinha e o banheiro ganham piso que se lava, e
 * a casa deixa de ser um tapete só de madeira. É a mesma pintura do chão do quintal (`chaoDoQuintal.ts`): o balde por
 * área com a marca da casa, que anda, se copia e sai com ela.
 */

const LAJOTA = 'lajotas'
const MARMORE = 'marmore'
/** As texturas que só os cômodos usam: por elas a chave "Chão por cômodo" acha o que tirar sem mexer no quintal. */
const DOS_COMODOS: ReadonlySet<string> = new Set([LAJOTA, MARMORE])

const DE_LAVAR: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['cozinha', 'banheiro', 'lavabo'])

/** A textura do chão do cômodo; `null` = o da casa. */
export function texturaDoComodo(uso: UsoDoComodo, padrao: PadraoDaZona): string | null {
  if (!DE_LAVAR.has(uso)) return null
  return padrao === 'rico' && uso !== 'cozinha' ? MARMORE : LAJOTA
}

/** Os passos de textura dos cômodos da planta, para o fim da lista do mapa. */
export function chaoDosComodos(casa: Region, g: GradeDaSala, planta: PlantaGerada, padrao: PadraoDaZona, novoId: () => string): PinceladaDeTextura[] {
  return planta.comodos.flatMap(({ comodo }, k) => {
    const textura = texturaDoComodo(comodo.uso, padrao)
    if (textura === null) return []
    return contornosDoComodo(casa, g, planta, k).map(
      (pontos): PinceladaDeTextura => ({ id: novoId(), tipo: 'balde', textura, forca: 1, alvo: { tipo: 'area', pontos }, planta: { casa: casa.id }, ...(g.piso === 0 ? {} : { piso: g.piso }) }),
    )
  })
}

/** O passo é o chão de um cômodo desta casa, posto pela planta (o do quintal e o do mestre, não). */
export const ehChaoDeComodo = (passo: PinceladaDeTextura, casa: string): boolean => passo.tipo === 'balde' && passo.planta?.casa === casa && DOS_COMODOS.has(passo.textura)
