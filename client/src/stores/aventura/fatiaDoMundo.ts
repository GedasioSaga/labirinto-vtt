/** Fatia da store da aventura: a cena "Mapa do mundo" que nasce num clique, e a cena de cada lugar dela, com o caminho de volta. */
import * as mapFactory from '../../lib/mapFactory'
import { arrivalPoint, pinFocusPoint } from '../../lib/pinTravel'
import type { MapData } from '../../types/map'
import { useMapStore } from '../mapStore'
import { FOLHA_DO_MUNDO, NOME_DA_CENA_DO_MUNDO, mundoNovo } from '../mundo/mundoNovo'
import { withEmptyScene } from './cenaQueNasce'
import type { ContextoDaAventura } from './contexto'
import { emTodosOsPassos } from './fatiaDoMapaDeDentro'

/** A cena que nasce para um lugar: cabe uma cidade, e a cidade ainda pode crescer. */
const FOLHA_DO_LUGAR = { width: 30, height: 20, grid: 64 }
/** O nome do caminho de volta. O jogador lê: não diz de que lugar do mundo a cena é. */
export const NOME_DA_VOLTA = 'Volta ao mapa do mundo'

export interface LugarQueAbre { id: string; nome: string; x: number; y: number }
export interface AcoesDoMundoNaAventura {
  /** Cria a cena e a abre. `loosePath` como em `createScene`. */
  criarMundo: (loosePath: string | null) => string
  /**
   * Abre a cena do lugar. A que já existe é a do pino dele; sem ela, nasce uma, dentro da pasta do mundo, com o pino de ida e o
   * de volta. `null` = a cena não abriu.
   */
  abrirLugar: (lugar: LugarQueAbre, loosePath: string | null) => { sceneId: string; nasceu: boolean } | null
  /** O mundo passa a usar esta cidade neste lugar. Vai em todos os passos do desfazer dele: nenhum Ctrl+Z do desenho a esquece. */
  guardarCidadeDoLugar: (mundoId: string, lugarId: string, semente: number) => void
}

export function criarFatiaDoMundoNaAventura({ set, get }: ContextoDaAventura): AcoesDoMundoNaAventura {
  return {
    criarMundo: (loosePath) => {
      const live = useMapStore.getState().map
      const { id, patch } = withEmptyScene(get(), { ...live, ...FOLHA_DO_MUNDO }, NOME_DA_CENA_DO_MUNDO, loosePath, false)
      const slot = patch.cache?.[id]
      set(slot?.status === 'ok' ? { ...patch, cache: { ...patch.cache, [id]: { ...slot, map: { ...slot.map, mundo: mundoNovo() } } } } : patch)
      get().switchScene(id)
      return id
    },

    abrirLugar: (lugar, loosePath) => {
      const live = useMapStore.getState().map
      const pinoId = live.mundo?.pinos?.[lugar.id], pino = live.pins.find((p) => p.id === pinoId)
      const destino = pino?.destino, slotDele = destino ? get().cache[destino.sceneId] : undefined
      if (destino && slotDele !== undefined) {
        const chegada = slotDele.status === 'ok' ? slotDele.map.pins.find((p) => p.id === destino.pinId) : undefined
        return get().switchScene(destino.sceneId, chegada && pinFocusPoint(chegada)) ? { sceneId: destino.sceneId, nasceu: false } : null
      }
      const { id: sceneId, patch } = withEmptyScene(get(), { ...live, ...FOLHA_DO_LUGAR }, lugar.nome, loosePath, true)
      const slot = patch.cache?.[sceneId], mundoId = patch.activeSceneId, aventura = patch.adventure
      if (slot?.status !== 'ok' || !mundoId || !aventura) return null
      const idaId = pino?.id ?? crypto.randomUUID(), voltaId = crypto.randomUUID()
      const volta = { ...mapFactory.buildPin(voltaId, arrivalPoint(slot.map), 'viagem'), description: NOME_DA_VOLTA, destino: { sceneId: mundoId, pinId: idaId } }
      const scenes = aventura.scenes.map((cena) => (cena.id === sceneId ? { ...cena, parentId: mundoId } : cena))
      set({ ...patch, adventure: { ...aventura, scenes }, cache: { ...patch.cache, [sceneId]: { ...slot, map: mapFactory.addPin(slot.map, volta) } } })
      useMapStore.getState().porPinoDoLugar(lugar.id, { ...(pino ?? mapFactory.buildPin(idaId, { x: lugar.x, y: lugar.y }, 'viagem')), description: lugar.nome, destino: { sceneId, pinId: voltaId } })
      return get().switchScene(sceneId) ? { sceneId, nasceu: true } : null
    },

    guardarCidadeDoLugar: (mundoId, lugarId, semente) => {
      const { cache, dirty } = get(), slot = cache[mundoId]
      if (slot?.status !== 'ok' || slot.map.mundo === undefined) return
      const daquele = slot.map.mundo.semente
      const guardar = (m: MapData): MapData => (m.mundo?.semente !== daquele ? m : { ...m, mundo: { ...m.mundo, sementesDasCidades: { ...m.mundo.sementesDasCidades, [lugarId]: semente } } })
      set({ cache: { ...cache, [mundoId]: { ...slot, ...emTodosOsPassos(slot, guardar) } }, dirty: { ...dirty, [mundoId]: true } })
    },
  }
}
