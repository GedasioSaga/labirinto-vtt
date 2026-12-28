import { useFerramentaDaZona } from '../../stores/ferramentaDaZona'
import { useMapStore } from '../../stores/mapStore'

/**
 * Põe o pincel Zona na mão: é o botão das frases que mandam pintar as salas. `zonaId` = já com ela escolhida; sem ele, fica a
 * última escolha, e o painel do pincel mostra a lista (ou como criar a primeira zona). Quem apagou antes volta a pintar: o botão
 * diz "Pintar".
 */
export function pegarOPincelZona(zonaId?: string): void {
  if (zonaId !== undefined) useFerramentaDaZona.getState().escolherZona(zonaId)
  useFerramentaDaZona.getState().escolherModo('pintar')
  useMapStore.getState().setActiveTool('zona')
}
