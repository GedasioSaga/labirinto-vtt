/**
 * O FORMATO 81 DO MAPA (31/12/2026): a caverna que se edita depois de criada. A largura da rocha em volta, a régua própria dos cogumelos e
 * das pontas de pedra, e o que se tirou ou se pôs à mão no chão. O app de antes leria a caverna sem isso e gravaria por cima, sem aviso. Com
 * o 81 ele abre só para leitura e avisa. A caverna sem nada disso grava igual ao que era. O 80 é de outro recurso.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato81 = Pick<MapData, 'cavernas'>

export const usaCampoDoFormato81 = ({ cavernas }: MapaDoFormato81): boolean =>
  (cavernas ?? []).some(({ casca, enfeites, aparencia }) => casca !== undefined || enfeites !== undefined || aparencia.cogumelos !== undefined || aparencia.estalagmites !== undefined)
