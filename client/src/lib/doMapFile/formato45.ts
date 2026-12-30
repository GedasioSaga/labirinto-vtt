/**
 * O FORMATO 45 DO MAPA (30/12/2026): a água e a luz que a ferramenta Caverna põe (`daCaverna`), a margem molhada, o brilho da lava, a luz
 * escolhida em cada peça (`Prop.luz`), o escuro da caverna e a parede fina da pedra dela (`pedra-da-caverna-*`, material que a versão
 * anterior não conhece e tiraria da parede). O app que só conhece a caverna (formato 41) leria o mapa e o gravaria por cima
 * sem nada disso, sem aviso. Com o 45 ele abre só para leitura e avisa. O 42 e o 44 são de outros recursos.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato45 = Pick<MapData, 'cavernas' | 'aguas' | 'props'> & Partial<Pick<MapData, 'walls'>>

export const usaCampoDoFormato45 = ({ cavernas, aguas, props, walls }: MapaDoFormato45): boolean =>
  (cavernas ?? []).some(({ aparencia }) => aparencia.escuro !== undefined || aparencia.corDoEscuro !== undefined) ||
  (aguas ?? []).some((a) => a.daCaverna !== undefined || a.margemMolhada !== undefined || a.brilhoDaLava !== undefined) ||
  props.some((p) => p.luz !== undefined || p.daCaverna !== undefined) ||
  (walls ?? []).some((w) => w.material?.startsWith('pedra-da-caverna-') === true)
