import { hostWorldOf, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useRpgStore } from '../../stores/rpgStore'

/** Os personagens e os atributos do sistema da aventura aberta (o mesmo mundo que a ponte do host lê). */
export function mundoDoMestre() {
  const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map, useRpgStore.getState().biblioteca)
  return { personagens: mundo.rpg?.personagens ?? [], atributosDoSistema: mundo.rpg?.sistema?.atributos ?? [] }
}
