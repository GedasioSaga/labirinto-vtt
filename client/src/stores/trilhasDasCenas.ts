/** OS CAMINHOS DE PISTAS QUE PASSAM POR MAIS DE UMA CENA: cada mapa guarda os passos dele, com o mesmo `id` e a numeração seguida. */
import type { TrilhaDePinos } from '../types/mapa/pinosDeIntencao'
import type { AdventureState } from './adventureStore'
import { useAdventureStore } from './adventureStore'

export interface TrilhaDeOutraCena {
  cena: string
  trilha: TrilhaDePinos
}

/** As das cenas que não estão abertas, na ordem da aventura. */
export function trilhasDasOutrasCenas({ adventure, activeSceneId, cache }: Pick<AdventureState, 'adventure' | 'activeSceneId' | 'cache'>): TrilhaDeOutraCena[] {
  return (adventure?.scenes ?? []).flatMap(({ id, name }) => {
    const guardada = id === activeSceneId ? undefined : cache[id]
    return guardada?.status === 'ok' ? (guardada.map.trilhasDePinos ?? []).map((trilha) => ({ cena: name, trilha })) : []
  })
}

/** O maior número que o caminho `id` já usou fora da cena aberta. 0 = só existe aqui. */
export const ultimoPassoNasOutrasCenas = (id: string): number =>
  Math.max(0, ...trilhasDasOutrasCenas(useAdventureStore.getState()).filter(({ trilha }) => trilha.id === id).flatMap(({ trilha }) => trilha.passos.map(({ n }) => n)))
