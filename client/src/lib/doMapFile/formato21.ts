/**
 * O FORMATO 21 DO MAPA (28/12/2026): o globo de bingo ligado (`MinigameCassino.peca` 'bingo'). O app de antes não conhece a
 * peça: leria o desafio como um caça-níquel antigo e o gravaria assim, sem aviso. Com o 21 ele abre o mapa só para leitura e
 * avisa. O globo desligado é só um móvel, e o mapa continua no formato de antes. O 18, o 19 e o 20 são de outros recursos.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato21 = Pick<MapData, 'desafios'>

export function usaCampoDoFormato21({ desafios }: MapaDoFormato21): boolean {
  return (desafios ?? []).some(({ minigame }) => minigame.jogo === 'cassino' && minigame.peca === 'bingo')
}
