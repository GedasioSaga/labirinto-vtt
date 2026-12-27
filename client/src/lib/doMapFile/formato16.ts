/**
 * O FORMATO 16 DO MAPA (27/12/2026): o painel de keno ligado (`MinigameCassino.peca` 'keno'). O app de antes não conhece a peça:
 * leria o desafio como um caça-níquel antigo e o gravaria assim, sem aviso. Com o 16 ele abre o mapa só para leitura e avisa. O
 * painel desligado é só um móvel, e o mapa continua no formato de antes.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato16 = Pick<MapData, 'desafios'>

export function usaCampoDoFormato16({ desafios }: MapaDoFormato16): boolean {
  return (desafios ?? []).some(({ minigame }) => minigame.jogo === 'cassino' && minigame.peca === 'keno')
}
