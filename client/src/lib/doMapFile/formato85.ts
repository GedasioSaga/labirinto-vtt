/**
 * O FORMATO 85 DO MAPA (01/01/2027): as quatro cenas prontas na lista dos lugares (`MapData.lugares`), com o nome, os lugares de dentro, o que ela pôs na
 * cena e o risco de barranco entre as peças. O app de antes leria o mapa sem elas e gravaria por cima, sem aviso: as peças ficariam soltas. Com o 85 ele
 * abre só para leitura e avisa. Mapa sem cena na lista grava igual ao que era. O 83 e o 84 são de outros recursos.
 */
import type { MapData } from '../../types/map'
import { ehCena } from '../../types/mapa/lugares'

export type MapaDoFormato85 = Pick<MapData, 'lugares'>

export const usaCampoDoFormato85 = ({ lugares }: MapaDoFormato85): boolean => (lugares ?? []).some((l) => ehCena(l.tipo))
