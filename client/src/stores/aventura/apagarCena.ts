/**
 * APAGAR CENA (e o "Desfazer" dela), do lado da store da aventura: o que sai
 * junto com a cena (paradas de cabine, ligações no histórico), para onde o
 * editor vai quando a apagada é a aberta, e os pinos que voltam no desfazer.
 * Funções puras: a ação `deleteScene` lê e grava as stores.
 */
import type { MapData, Pin } from '../../types/map'
import type { SceneHistory } from '../../lib/travessiaDaFicha'
import { sceneTree, type Adventure } from '../../lib/adventure'
import { comParada, type CabineDeTransporte } from '../../lib/cabine'
import { unlinkFromScene } from '../../lib/pinTravel'
import type { AdventureState } from './estado'
import { slotMap } from './seletores'

/**
 * A aventura sem as paradas de cabine da cena `sceneId` (apagada). A cabine
 * que estava numa delas vai para a primeira parada que sobrou, e a chamada
 * daquela parada sai da fila (`comParada`). A mesma aventura quando nenhuma
 * cabine parava lá — aventura sem cabines continua sem a chave.
 */
export function semParadasDaCena(adventure: Adventure, sceneId: string): Adventure {
  const antes = adventure.cabines
  if (antes === undefined) return adventure
  let cabines: CabineDeTransporte[] = antes
  for (const cabine of antes) {
    for (const parada of cabine.paradas) {
      if (parada.sceneId === sceneId) cabines = comParada(cabines, parada, null) ?? cabines
    }
  }
  return cabines === antes ? adventure : { ...adventure, cabines }
}

/** O mapa com os pinos de `pinos` de volta, pelo id (o que sumiu depois não volta). */
export function comPinosDeVolta(map: MapData, pinos: readonly Pin[]): MapData {
  const porId = new Map(pinos.map((pin) => [pin.id, pin]))
  if (!map.pins.some((pin) => porId.has(pin.id))) return map
  return { ...map, pins: map.pins.map((pin) => porId.get(pin.id) ?? pin) }
}

/**
 * CENA APAGADA, no histórico inteiro: a ligação para ela sai do mapa e de cada
 * passo do desfazer e do refazer — senão um Ctrl+Z religaria o pino a uma cena
 * que não existe mais. `null` quando nenhum passo levava à cena apagada.
 */
export function withoutLinksTo(history: SceneHistory, goneSceneId: string): SceneHistory | null {
  const unlink = (map: MapData) => unlinkFromScene(map, goneSceneId)
  const next = { map: unlink(history.map), past: history.past.map(unlink), future: history.future.map(unlink) }
  const same = (a: readonly MapData[], b: readonly MapData[]) => a.every((map, i) => map === b[i])
  if (next.map === history.map && same(next.past, history.past) && same(next.future, history.future)) return null
  return next
}

/**
 * Para onde o editor vai quando a cena ABERTA é apagada: a de onde se veio,
 * senão a primeira que abre abaixo dela, senão acima — abaixo e acima na
 * lista que o mestre vê (a árvore), não na ordem crua. `null` = nenhuma abre.
 */
export function sceneToOpenInstead(state: Pick<AdventureState, 'adventure' | 'cache' | 'previousSceneId'>, goneSceneId: string): string | null {
  const scenes = sceneTree(state.adventure?.scenes ?? []).map((row) => row.entry)
  const opens = (id: string) => id !== goneSceneId && slotMap(state.cache[id]) !== null
  if (state.previousSceneId !== null && opens(state.previousSceneId)) return state.previousSceneId
  const index = scenes.findIndex((entry) => entry.id === goneSceneId)
  const ordered = [...scenes.slice(index + 1), ...scenes.slice(0, Math.max(index, 0)).reverse()]
  return ordered.find((entry) => opens(entry.id))?.id ?? null
}
