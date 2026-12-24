import { comNomeDoCard, ROOT_SCENE_FILE } from '../lib/mapFileIO'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData } from '../types/map'
import { useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { useSessionStore } from './sessionStore'

/**
 * O MAPA QUE FICA NA MEMÓRIA DEPOIS DE SAIR DO EDITOR (24/12/2026). Voltar ao
 * início não esvazia as lojas: com a mesa aberta os jogadores seguem nele. O
 * que o mestre faz ao arquivo pela lista de mapas (apagar, renomear) precisa
 * chegar aqui, senão o próximo Salvar traz o antigo de volta por cima.
 */

/** Fecha o mapa de vez: as lojas ficam como o programa nasce, sem nada por salvar. */
export function esquecerOMapa(): void {
  nenhum = createEmptyMap('map_local', 'Mapa sem título', 30, 20, 64)
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(nenhum)
  useSessionStore.getState().markSaved()
}

/** O mapa vazio que `esquecerOMapa` pôs no lugar; outro mapa na loja, ou este já desenhado, é um mapa de verdade. */
let nenhum: MapData | null = null

/** Não há mapa aberto: com a sala aberta, os jogadores esperam em vez de ver o vazio no escuro. */
export function semMapaAberto(): boolean {
  return nenhum !== null && useMapStore.getState().map === nenhum && useAdventureStore.getState().adventure === null
}

/** O nome novo do card, já no disco, entra no mapa da memória do mesmo jeito que entrou no arquivo (`renameMap`). Não cria nem apaga trabalho por salvar. */
export function renomearNaMemoria(nome: string): void {
  const { adventure, activeSceneId, cache } = useAdventureStore.getState()
  const { map, past, future } = useMapStore.getState()
  const renomear = (mapa: MapData): MapData => ({ ...mapa, name: nome })
  const raiz = adventure?.scenes.find((cena) => cena.file === ROOT_SCENE_FILE)
  const abertoEhARaiz = adventure === null || raiz?.id === activeSceneId
  const guardada = raiz === undefined ? undefined : cache[raiz.id]
  const nomeDeAntes = abertoEhARaiz ? map.name : guardada?.status === 'ok' ? guardada.map.name : (adventure?.name ?? map.name)
  if (adventure !== null) {
    useAdventureStore.setState({
      adventure: comNomeDoCard(adventure, nomeDeAntes, nome),
      ...(raiz !== undefined && !abertoEhARaiz && guardada?.status === 'ok' ? { cache: { ...cache, [raiz.id]: { ...guardada, map: renomear(guardada.map) } } } : {}),
    })
  }
  if (!abertoEhARaiz) return
  const devia = useSessionStore.getState().isDirty
  useMapStore.setState({ map: renomear(map), past: past.map(renomear), future: future.map(renomear) })
  if (!devia) useSessionStore.getState().markSaved()
}
