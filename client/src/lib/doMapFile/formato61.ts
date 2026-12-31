/**
 * O FORMATO 61 DO MAPA (30/12/2026): os pontos turísticos. A lista dos lugares prontos (`MapData.lugares`), o telhado de lona da Sala e, nas peças
 * novas, os efeitos e as luzes mudados. O app de antes leria o mapa e o gravaria por cima sem nada disso, sem aviso. Com o 61 ele abre só para
 * leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { ehDoPontoTuristico } from '../mobilia/doMovelDaArteNova/ids'

export type MapaDoFormato61 = Pick<MapData, 'lugares' | 'props' | 'regions'>

export const usaCampoDoFormato61 = ({ lugares, props, regions }: MapaDoFormato61): boolean =>
  lugares !== undefined ||
  props.some((p) => ehDoPontoTuristico(p.mobilia) && (p.efeitos !== undefined || p.luminoso !== undefined)) ||
  regions.some(({ room }) => room?.modeloDoTeto === 'lona')
