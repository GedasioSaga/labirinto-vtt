import { useAdventureStore } from './adventureStore'
import { depoisDaLeitura } from './aventura/daLeitura'
import { useMapStore } from './mapStore'
import { useSessionStore } from './sessionStore'

/**
 * Faz uma mudança que a leitura do mapa refaz sozinha (a ficha que ganha lugar no acervo, o nome que segue o verbete):
 * ela entra no próximo Salvar sem acender o "por salvar" (`aventura/daLeitura.ts`). O que o mestre já tinha mudado
 * continua por salvar. `mudar` é síncrona: a mudança dele no meio de uma espera não pode passar por leitura.
 */
export function comoLeitura<T>(mudar: () => T): T {
  const antes = useAdventureStore.getState()
  const { isDirty } = useSessionStore.getState()
  const mapaDeAntes = useMapStore.getState().map
  const feito = mudar()
  const depois = useAdventureStore.getState()
  if (depois !== antes) useAdventureStore.setState({ daLeitura: depoisDaLeitura(antes, depois) })
  const { map } = useMapStore.getState()
  if (isDirty || map === mapaDeAntes) return feito
  useSessionStore.getState().markSaved(map)
  // A cena aberta que a leitura já tinha completado, completada de novo.
  const { activeSceneId, daLeitura } = useAdventureStore.getState()
  if (activeSceneId !== null && daLeitura.cenas[activeSceneId] === mapaDeAntes) {
    useAdventureStore.setState({ daLeitura: { ...daLeitura, cenas: { ...daLeitura.cenas, [activeSceneId]: map } } })
  }
  return feito
}
