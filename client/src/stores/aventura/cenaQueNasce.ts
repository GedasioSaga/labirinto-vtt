/**
 * CENA QUE NASCE: a aventura de uma cena que nasce do mapa solto e a cena
 * vazia a mais (cena nova, andar novo da escada). Funções puras: devolvem o
 * que gravar no estado da aventura, sem tocar na store.
 */
import type { MapData } from '../../types/map'
import * as mapFactory from '../../lib/mapFactory'
import { definirEpocaDaCena } from '../../lib/fabricaDoMapa/epoca'
import { comForaDoChaoDeCenaNova, type OffFloor } from '../../lib/offFloor'
import { comMapaNovo } from '../../lib/mapaNovo'
import {
  ADVENTURE_VERSION,
  baseName,
  cleanSceneName,
  newSceneId,
  sceneFileFor,
  type Adventure,
  type SceneEntry,
} from '../../lib/adventure'
import type { AdventureState } from './estado'

/**
 * A aventura que nasce do mapa solto `live`: ele é a primeira (e única) cena,
 * no MESMO arquivo (`loosePath`, ou `map.json` da pasta do id quando nunca foi
 * salvo) — por isso o mapa continua igual. `nascimento` é o que diz ao
 * `flush` onde fica a pasta. Compartilhado pela abertura (`abrirComoAventuraDeUmaCena`),
 * pela cena nova (`withEmptyScene`) e por `virarAventura`, para nascerem do mesmo jeito.
 *
 * O id da aventura e o da primeira cena são o ID DO MAPA: é a chave com que o
 * mapa solto sempre foi guardado fora do arquivo (a mesa salva com donos e
 * névoa, `currentTableId`; a cena da batalha e do chat, `activeSceneId ?? map.id`;
 * a batalha guardada no disco, `mesaId`). Assim nada disso se perde na virada, e
 * reabrir o mesmo mapa ainda não salvo dá a MESMA aventura, não uma nova.
 */
export function aventuraDoMapaSolto(
  live: MapData,
  loosePath: string | null,
): { adventure: Adventure; activeSceneId: string; nascimento: Partial<AdventureState> } {
  const root: SceneEntry = { id: live.id, name: live.name, file: loosePath ? baseName(loosePath) : 'map.json' }
  // Nasce de dia (sem `periodo`): o mapa solto nunca guardou período no arquivo.
  const adventure: Adventure = {
    version: ADVENTURE_VERSION,
    id: live.id,
    name: live.name,
    startSceneId: root.id,
    scenes: [root],
    // CAMADAS (fatia 7): a lista que o mapa solto já tinha passa a ser a da aventura.
    ...(live.modeloCamadas === undefined ? {} : { camadas: live.modeloCamadas }),
  }
  return {
    adventure,
    activeSceneId: root.id,
    nascimento: { rootPath: loosePath, rootMapId: live.id, dir: null },
  }
}

/**
 * Uma cena VAZIA a mais na aventura (do tamanho e da grade de `live`), sem
 * abri-la. No mapa solto a aventura nasce aqui, com ele como primeira cena.
 * `besideOpen`: a cena nova entra na pasta da cena aberta; senão, no primeiro
 * nível. Devolve o id e o que gravar no estado.
 *
 * A cena nasce com "Fora do Chão" LIVRE (`lib/offFloor.ts`); `offFloorHerdado`
 * é o que vale na cena de onde o andar novo sai (sem o campo, bloqueado).
 *
 * A ÉPOCA DA CENA vem de `live`: o andar e o mapa de dentro de um prédio de hoje não nascem medievais.
 */
export function withEmptyScene(
  state: AdventureState,
  live: MapData,
  name: string,
  loosePath: string | null,
  besideOpen: boolean,
  offFloorHerdado?: OffFloor,
): { id: string; patch: Partial<AdventureState> } {
  const { adventure, activeSceneId, nascimento } =
    state.adventure === null || state.activeSceneId === null
      ? aventuraDoMapaSolto(live, loosePath)
      : { adventure: state.adventure, activeSceneId: state.activeSceneId, nascimento: {} }
  const id = newSceneId()
  const sceneName = cleanSceneName(name)
  const vazio = comMapaNovo(comForaDoChaoDeCenaNova(
    mapFactory.createEmptyMap(`map_${crypto.randomUUID()}`, sceneName, live.width, live.height, live.grid),
    offFloorHerdado,
  ))
  const map = definirEpocaDaCena(vazio, live.epoca ?? null)
  const openId = activeSceneId
  const parentId = besideOpen ? adventure.scenes.find((entry) => entry.id === openId)?.parentId : undefined
  const entry: SceneEntry = { id, name: sceneName, file: sceneFileFor(id), ...(parentId === undefined ? {} : { parentId }) }
  return {
    id,
    patch: {
      adventure: { ...adventure, scenes: [...adventure.scenes, entry] },
      activeSceneId,
      ...nascimento,
      cache: { ...state.cache, [id]: { status: 'ok', map, past: [], future: [], camera: null } },
      dirty: { ...state.dirty, [id]: true },
      structureDirty: true,
    },
  }
}
