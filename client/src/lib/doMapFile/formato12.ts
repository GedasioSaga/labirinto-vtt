/**
 * O FORMATO 12 DO MAPA (26/12/2026): o cassino da cena (`MapData.cassino`: as fichas de cada um e o prêmio que cresce) e o
 * desafio de cassino numa máquina ou no balcão. O app de antes não conhece o jogo: leria a peça como desligada e apagaria as
 * fichas ao salvar. Com o 12 ele abre o mapa só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato12 = Pick<MapData, 'cassino' | 'desafios'>

export function usaCampoDoFormato12({ cassino, desafios }: MapaDoFormato12): boolean {
  return cassino !== undefined || (desafios ?? []).some(({ minigame }) => minigame.jogo === 'cassino')
}
