import type { MapData } from '../../../types/map'

/*
 * A CASA DIVIDIDA EM CÔMODOS (24/12/2026): a sala que uma planta partiu. Para o mapa ela segue uma sala só, e é por isso
 * que o Mobiliar não serve aqui: arrumar "a sala" tirava os móveis de todos os cômodos de uma vez.
 */

/** A planta ainda vale nesta casa. A parede que o mestre mudou e o "Tirar a planta" deixou não divide mais nada. */
export const casaDividida = (map: Pick<MapData, 'regions'>, salaId: string): boolean => map.regions.some((r) => r.id === salaId && r.room !== undefined && r.planta !== undefined)
