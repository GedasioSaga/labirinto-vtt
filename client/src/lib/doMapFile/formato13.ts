/**
 * O FORMATO 13 DO MAPA (26/12/2026): o fundo da cena novo (`MapData.ladoDeFora` com um dos 15 fundos, a cor, a hora
 * ou o "Fundo no lugar do escuro"). O app
 * de antes não conhece o nome do fundo: leria a cena sem fundo e o apagaria ao salvar. Com o 13 ele abre o mapa só para
 * leitura e avisa. As três vistas do alto sem nada disso continuam no formato de antes.
 */
import type { MapData } from '../../types/map'
import { ehFundoDaCena } from '../../regras/fundoDaCena'

export type MapaDoFormato13 = Pick<MapData, 'ladoDeFora'>

export function usaCampoDoFormato13({ ladoDeFora }: MapaDoFormato13): boolean {
  return ladoDeFora !== undefined && (ehFundoDaCena(ladoDeFora.paisagem) || ladoDeFora.cor !== undefined || ladoDeFora.hora !== undefined || ladoDeFora.noEscuro !== undefined)
}
