/**
 * O FORMATO 27 DO MAPA (28/12/2026): a máquina de pachinko ligada (`MinigameCassino.peca` 'pachinko'), e o que ela deixa na conta
 * de alguém (`ContaDoCassino.pachinko`). O app de antes não conhece nenhum dos dois: leria o desafio como um caça-níquel antigo e
 * apagaria a festa que ainda não acabou, sem aviso. Com o 27 ele abre o mapa só para leitura e avisa. A máquina desligada é só um
 * móvel, e o mapa continua no formato de antes.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato27 = Pick<MapData, 'desafios' | 'cassino'>

export function usaCampoDoFormato27({ desafios, cassino }: MapaDoFormato27): boolean {
  return (desafios ?? []).some(({ minigame }) => minigame.jogo === 'cassino' && minigame.peca === 'pachinko') || (cassino?.contas ?? []).some(({ pachinko }) => pachinko !== undefined)
}
