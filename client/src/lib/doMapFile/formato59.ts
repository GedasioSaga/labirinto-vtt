/**
 * O FORMATO 59 DO MAPA (30/12/2026): o vulcão, que é uma montanha do relevo com boca (`MontanhaDoRelevo.vulcao`), e o chão de cinza no relevo.
 * O app de antes leria a montanha sem a boca e a cinza como Automático, e gravaria por cima sem eles, sem aviso. Com o 59 ele abre só para
 * leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato59 = Pick<MapData, 'alturas'>

export const usaCampoDoFormato59 = ({ alturas = [] }: MapaDoFormato59): boolean =>
  alturas.some(({ base, formas }) => base === 'cinza' || formas.some((f) => ('material' in f && f.material === 'cinza') || (f.tipo === 'montanha' && f.vulcao !== undefined)))
