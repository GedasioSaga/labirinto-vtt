/**
 * O FORMATO 65 DO MAPA (31/12/2026): as bases da Marinha (`MapData.basesDaMarinha`) e a muralha com andar, que é uma forma do relevo
 * (`MuralhaDoRelevo`) com a altura escolhida na peça (`Prop.alturaDaMuralha`). O app de antes perderia a lista e baixaria a muralha ao gravar por
 * cima, sem aviso. Com o 65 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato65 = Pick<MapData, 'basesDaMarinha' | 'alturas' | 'props'>

export const usaCampoDoFormato65 = ({ basesDaMarinha, alturas = [], props }: MapaDoFormato65): boolean =>
  basesDaMarinha !== undefined || alturas.some(({ formas }) => formas.some((f) => f.tipo === 'muralha')) || props.some((p) => p.alturaDaMuralha !== undefined)
