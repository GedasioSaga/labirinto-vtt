import type { MapData, Pin } from '../types/map'
import { outroLugarDoDesafio, desafiosDo, seloDoPonto } from './desafios'
import { findPinAt } from './pins'
import type { SelectionItem } from './selectionModel'

/**
 * O DONO VEM PRIMEIRO (caça a bugs, 27/12/2026). A porta presa no bote de 1 casa e o selo do jogo no meio da máquina
 * tapam o dono: o clique no meio dele abria a outra cena, ou a página Jogos, e nunca a ficha. Uma regra só para os dois:
 * o que está preso num item e tapa o MEIO dele cede o primeiro clique. Com o dono já escolhido, o clique seguinte no
 * mesmo lugar abre o que está preso. A porta na beira de um navio grande não tapa o meio, e segue abrindo de primeira.
 */

/** De quem é o pino ou o selo: a ficha em que ele está preso, ou o objeto que tem o jogo. `null` = solto no mapa. */
function donoDe(map: Pick<MapData, 'desafios'>, preso: Pin): SelectionItem | null {
  if (preso.kind !== 'minigame') return 'presoA' in preso && preso.presoA != null ? { kind: 'token', id: preso.presoA } : null
  const { desafioId, ponto } = seloDoPonto(preso.id)
  const desafio = desafiosDo(map).find(({ id }) => id === desafioId)
  if (desafio === undefined) return null
  const { lugar } = ponto === 0 ? desafio : outroLugarDoDesafio(desafio, ponto)
  return lugar.tipo === 'objeto' ? { kind: 'prop', id: lugar.propId } : null
}

/** O dono que o pino ou o selo tapa no meio, no tamanho em que ele aparece agora (`folga`, `escala` e `piso` de `findPinAt`). */
export function donoTapado(map: Pick<MapData, 'desafios' | 'tokens' | 'props'>, preso: Pin, folga: number, escala: number, piso: number): SelectionItem | null {
  const dono = donoDe(map, preso)
  if (dono === null) return null
  const corpo = (dono.kind === 'token' ? map.tokens : map.props).find(({ id }) => id === dono.id)
  return corpo !== undefined && findPinAt([preso], corpo, folga, escala, piso) !== null ? dono : null
}
