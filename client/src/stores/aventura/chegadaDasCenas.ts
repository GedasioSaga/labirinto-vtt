/**
 * CENAS QUE CHEGAM DO DISCO: abrir a aventura mostra a cena pedida antes de
 * ler as outras (`loadPendingScenes`). Aqui, como cada cena de fundo entra no
 * cache quando chega — em lotes, com as mudanças que esperavam por ela — ou
 * vira indisponível. Funções puras sobre o estado; quem grava é a ação `open`.
 */
import type { MapData } from '../../types/map'
import type { Adventure, SceneEntry } from '../../lib/adventure'
import type { ArrivedScene, OpenedMapFile, SceneLoad } from '../../lib/mapFileIO'
import { espelhoDasFichas } from '../donoDasFichas'
import { listaDoMestre } from './daLeitura'
import type { SceneSlot, AdventureState } from './estado'

/**
 * Janela que junta as cenas de fundo que chegam quase juntas numa troca de
 * estado só. Curta para o mestre não perceber a espera; longa o bastante para
 * as leituras em paralelo (`SCENE_READ_CONCURRENCY`) caírem no mesmo lote.
 */
export const SCENE_ARRIVAL_BATCH_MS = 100

/** O slot de cache de uma cena de fundo recém-aberta; `espelhar` põe a mochila das fichas nos bonecos (MOCHILA NA FICHA). */
export function slotFor(load: SceneLoad, espelhar: (map: MapData) => MapData): SceneSlot {
  if (load.status === 'ok') return { status: 'ok', map: espelhar(load.map), past: [], future: [], camera: null }
  if (load.status === 'indisponivel') return { status: 'indisponivel', reason: load.reason }
  return { status: 'carregando', pending: [] }
}

/** Toda cena ainda "carregando" vira indisponível, com `reason`. */
export function failLoadingSlots(cache: Record<string, SceneSlot>, reason: string): Record<string, SceneSlot> {
  const next: Record<string, SceneSlot> = { ...cache }
  for (const [id, slot] of Object.entries(cache)) {
    if (slot.status === 'carregando') next[id] = { status: 'indisponivel', reason }
  }
  return next
}

/**
 * Uma cena "carregando" recebe o mapa lido, com as mudanças que esperavam por
 * ele, na ordem. Slot que já não está "carregando" não é tocado — a cena
 * aberta e as que já estavam no cache são as do editor, não as do disco.
 * `convertidas`: a conversão do portal antigo mudou o mapa, que já não é o do disco; ele é anotado aqui se ninguém mais mexeu.
 * MOCHILA NA FICHA: `espelhar` (as fichas de AGORA, não as da abertura) entra
 * depois de decidir se a cena ficou suja — só espelhar não acende o Salvar.
 */
function receiveScene(cache: Record<string, SceneSlot>, dirty: Record<string, true>, load: SceneLoad, convertidas: Record<string, MapData> | null, espelhar: (map: MapData) => MapData): void {
  const id = load.entry.id
  const slot = cache[id]
  if (slot === undefined || slot.status !== 'carregando') return
  if (load.status !== 'ok') {
    cache[id] = slotFor(load, espelhar)
    return
  }
  const map = slot.pending.reduce((current, updater) => updater(current), load.map)
  const noCache = espelhar(map)
  cache[id] = { status: 'ok', map: noCache, past: [], future: [], camera: null }
  if (map !== load.map || convertidas !== null) dirty[id] = true
  if (map === load.map && convertidas !== null) convertidas[id] = noCache
}

/** Cenas que chegaram antes das outras (`onArrive` de `loadPendingScenes`): já abrem. */
export function earlyScenes(state: AdventureState, loads: readonly ArrivedScene[]): Partial<AdventureState> {
  const cache: Record<string, SceneSlot> = { ...state.cache }
  const dirty: Record<string, true> = { ...state.dirty }
  const espelhar = espelhoDasFichas(state)
  for (const load of loads) receiveScene(cache, dirty, load, null, espelhar)
  return { cache, dirty }
}

/**
 * As cenas de fundo chegaram (`loadPendingScenes`): cada slot ainda
 * "carregando" recebe o mapa (`receiveScene`). Cena nova da conversão do
 * portal antigo entra no fim da lista, pendente de gravação.
 */
export function arrivedScenes(state: AdventureState, full: OpenedMapFile): Partial<AdventureState> {
  if (state.adventure === null) return {}
  const cache: Record<string, SceneSlot> = { ...state.cache }
  const dirty: Record<string, true> = { ...state.dirty }
  const converted = new Set(full.changedSceneIds)
  // A cena que a conversão mudou, ou trouxe, não é mudança do mestre (`daLeitura.ts`); a da cópia de recuperação é.
  const daConversao: Record<string, MapData> = { ...state.daLeitura.cenas }
  const known = new Set(state.adventure.scenes.map((entry) => entry.id))
  const espelhar = espelhoDasFichas(state)
  const added: SceneEntry[] = []
  for (const load of full.scenes) {
    const id = load.entry.id
    if (!known.has(id)) {
      if (load.status !== 'ok') continue
      added.push(load.entry)
      const slot = slotFor(load, espelhar)
      cache[id] = slot
      dirty[id] = true
      if (slot.status === 'ok') daConversao[id] = slot.map
      continue
    }
    receiveScene(cache, dirty, load, converted.has(id) ? daConversao : null, espelhar)
  }
  const settled = failLoadingSlots(cache, 'a cena não chegou do disco')
  const cenas = full.recuperado === true ? state.daLeitura.cenas : daConversao
  if (added.length === 0) return { cache: settled, dirty, daLeitura: { ...state.daLeitura, cenas } }
  const adventure: Adventure = { ...state.adventure, scenes: [...state.adventure.scenes, ...added] }
  return { cache: settled, dirty, adventure, structureDirty: true, daLeitura: { ...state.daLeitura, cenas, adventure: listaDoMestre(state) ? state.daLeitura.adventure : adventure } }
}
