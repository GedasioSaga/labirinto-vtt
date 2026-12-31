/**
 * O FORMATO 75 DO MAPA (31/12/2026): as megaestruturas, com a lista do que cada uma pôs, e as peças que só elas têm, no mapa ou no corpo de um pino.
 * O app de antes jogaria fora a lista e o objeto que não conhece, sem aviso. Com o 75 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { ehPecaDasMegas } from '../mobilia/doMovelDaArteNova/ids'

export type MapaDoFormato75 = Pick<MapData, 'megaestruturas' | 'props' | 'tokens'>

export const usaCampoDoFormato75 = ({ megaestruturas, props, tokens }: MapaDoFormato75): boolean =>
  (megaestruturas ?? []).length > 0 || props.some((p) => ehPecaDasMegas(p.mobilia)) || tokens.some(({ corpo }) => ehPecaDasMegas(corpo?.objeto?.mobilia))
