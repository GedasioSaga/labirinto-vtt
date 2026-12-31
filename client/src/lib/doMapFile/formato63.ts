/**
 * O FORMATO 63 DO MAPA (31/12/2026): a 2ª parte dos pontos turísticos. Os lugares prontos novos, as peças deles, a hora fixa do relógio e a corrida
 * de animais. O app de antes não conhece os tipos novos: leria o mapa e o gravaria por cima sem eles, sem aviso. Com o 63 ele abre só para leitura e
 * avisa.
 */
import type { MapData } from '../../types/map'
import type { TipoDeLugar } from '../../types/mapa/lugares'
import { ehDoPasseio } from '../mobilia/doMovelDaArteNova/ids'

export type MapaDoFormato63 = Pick<MapData, 'lugares' | 'props' | 'tokens'>

/** Os que o 61 já conhecia. */
const DO_61: ReadonlySet<TipoDeLugar> = new Set<TipoDeLugar>(['parque', 'circo', 'jardim', 'teatroAberto', 'teatroFechado', 'arena'])

export const usaCampoDoFormato63 = ({ lugares, props, tokens }: MapaDoFormato63): boolean =>
  (lugares ?? []).some(({ tipo, noMar }) => noMar === true || !DO_61.has(tipo)) ||
  props.some((p) => ehDoPasseio(p.mobilia) || p.relogio !== undefined || p.corrida !== undefined) || tokens.some(({ corpo }) => ehDoPasseio(corpo?.objeto?.mobilia))
