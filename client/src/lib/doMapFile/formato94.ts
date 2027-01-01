/**
 * O FORMATO 94 DO MAPA (01/01/2027): a força do gás pintado (`GasPintado.forca`), dos botões Mais fraca e Mais forte da mancha. O app de antes não
 * conhece o campo e o jogaria fora ao gravar: o gás voltaria inteiro. Com o 94 ele abre só para leitura e avisa. Mapa em que todo gás é inteiro
 * grava igual ao que era.
 */
import type { MapData } from '../../types/map'
import type { GasPintado } from '../../types/mapa/gas'
import { FORCA_MAX, FORCA_MIN } from '../texturas'

export type MapaDoFormato94 = Pick<MapData, 'gas'>

export const usaCampoDoFormato94 = ({ gas }: MapaDoFormato94): boolean => gas !== undefined && gas.gases.some((g) => g.forca !== undefined)

/** A força torta ou inteira sai: é o gás de antes. */
export function forcaDoArquivo(valor: unknown): Pick<GasPintado, 'forca'> {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor >= FORCA_MAX) return {}
  return { forca: Math.max(FORCA_MIN, valor) }
}
