/**
 * O FORMATO 49 DO MAPA (30/12/2026): os níveis e o abismo da caverna, as pontes, escadas e rampas dela, o valor de cada nível, os degraus da
 * beira e de que botão ela nasceu. O app que só conhece a caverna plana leria os códigos novos como lugar vazio e os gravaria por cima, sem aviso. Com o 49 ele abre só
 * para leitura e avisa. O 46, o 47 e o 48 são de outros recursos.
 */
import { lerBlocos } from '../../regras/caverna/malha'
import { temNivel } from '../../regras/relevo/comACaverna'
import type { MapData } from '../../types/map'

export type MapaDoFormato49 = Pick<MapData, 'cavernas'>

export const usaCampoDoFormato49 = ({ cavernas }: MapaDoFormato49): boolean =>
  (cavernas ?? []).some(({ blocos, ligacoes, degrau, aparencia, pronta }) => pronta !== undefined || ligacoes !== undefined || degrau !== undefined || aparencia.patamares !== undefined || temNivel(lerBlocos(blocos)))
