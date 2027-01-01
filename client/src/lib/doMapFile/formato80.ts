/**
 * O FORMATO 80 DO MAPA (31/12/2026): o relevo editado à mão: andares, penhasco e boca com contorno próprio, plantas por forma e por lugar, a forma
 * trancada e as partes do vulcão que o mestre mexeu. O app de antes leria a montanha do sorteio e gravaria por cima, sem aviso. Com o 80 ele abre
 * só para leitura e avisa. Mapa sem nada disso grava igual ao que era.
 */
import type { MapData } from '../../types/map'
import type { FormaDoRelevo } from '../../types/mapa/relevo'

export type MapaDoFormato80 = Pick<MapData, 'alturas'>

const daMao = (f: FormaDoRelevo): boolean =>
  f.trancada !== undefined ||
  ('plantas' in f && f.plantas !== undefined) ||
  (f.tipo === 'penhasco' && f.area !== undefined) ||
  (f.tipo === 'montanha' && (f.andaresDaMao !== undefined || f.vulcao?.partesDaMao !== undefined || f.vulcao?.bocaDaMao !== undefined))

export const usaCampoDoFormato80 = ({ alturas = [] }: MapaDoFormato80): boolean => alturas.some(({ formas, plantasDaMao }) => plantasDaMao !== undefined || formas.some(daMao))
