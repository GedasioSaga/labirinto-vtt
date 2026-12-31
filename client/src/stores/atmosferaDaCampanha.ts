/** A ATMOSFERA NO MESTRE (31/12/2026): a da cena ou a do grupo, na hora da campanha. O desenho, o passo e a prévia leem o mesmo mapa resolvido. */
import { periodoDaCena } from '../lib/periodo'
import { atmosferaNaTela, atmosferaQueVale, type AtmosferaQueVale, comAtmosferaNaTela } from '../regras/atmosfera/vale'
import type { MapData } from '../types/map'
import { periodoDaSessao, useAdventureStore } from './adventureStore'

const daqui = (map: MapData) => {
  const estado = useAdventureStore.getState()
  return [map, estado.adventure?.atmosfera, periodoDaCena(map, periodoDaSessao(estado))] as const
}

/** O mapa com os números da atmosfera que vale nele agora; sem nenhuma, o próprio mapa. Nunca vai para a store nem para o arquivo. */
export const comAtmosferaDaCampanha = (map: MapData): MapData => comAtmosferaNaTela(map, atmosferaNaTela(...daqui(map)))

export const atmosferaQueValeAqui = (map: MapData): AtmosferaQueVale | null => atmosferaQueVale(...daqui(map))
