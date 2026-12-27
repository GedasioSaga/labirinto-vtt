/**
 * O FORMATO 13 DO MAPA (26/12/2026): as partes da festa do cassino (`MinigameCassino.partes`), que a 0.6.63 conhece sem elas e
 * salvaria de volta em 100%, e o fundo da cena novo (`MapData.ladoDeFora` com um dos 15 fundos, a cor, a hora
 * ou o "Fundo no lugar do escuro"). O app
 * de antes não conhece o nome do fundo: leria a cena sem fundo e o apagaria ao salvar. Com o 13 ele abre o mapa só para
 * leitura e avisa. As três vistas do alto sem nada disso continuam no formato de antes.
 */
import type { MapData } from '../../types/map'
import { ehFundoDaCena } from '../../regras/fundoDaCena'

export type MapaDoFormato13 = Pick<MapData, 'ladoDeFora' | 'desafios'>

export function usaCampoDoFormato13({ ladoDeFora, desafios }: MapaDoFormato13): boolean {
  if ((desafios ?? []).some(({ minigame }) => minigame.jogo === 'cassino' && minigame.partes !== undefined)) return true
  return ladoDeFora !== undefined && (ehFundoDaCena(ladoDeFora.paisagem) || ladoDeFora.cor !== undefined || ladoDeFora.hora !== undefined || ladoDeFora.noEscuro !== undefined)
}
