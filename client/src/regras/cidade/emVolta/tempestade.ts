/**
 * A TEMPESTADE DE FERRO (P57), o que dela vai no mapa: ligada ou não, a força, a velocidade e as faíscas, de 0 a 1. Ela mora no Ambiente da
 * cena, com o vento e o relógio dele, e só existe na areia de ferro: quem troca o terreno ou tira a cidade a leva junto, no mesmo passo. Pura.
 */
import { isRecord } from '../../../lib/fio/validar'
import type { MapData } from '../../../types/map'
import type { TempestadeDeFerro } from '../../../types/mapa/ambiente'
import { entre } from '../contas'

export const TEMPESTADE_DE_FABRICA: TempestadeDeFerro = { ligada: false, forca: 0.55, velocidade: 0.35, faiscas: 0.5 }

const fracao = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(entre(v, 0, 1) * 100) / 100 : padrao)
/** O que veio do arquivo ou do cartão, dentro dos limites; o que não é tempestade não fica. */
export function lerTempestade(v: unknown): TempestadeDeFerro | undefined {
  if (!isRecord(v)) return undefined
  const F = TEMPESTADE_DE_FABRICA
  return { ligada: v.ligada === true, forca: fracao(v.forca, F.forca), velocidade: fracao(v.velocidade, F.velocidade), faiscas: fracao(v.faiscas, F.faiscas) }
}

export const naAreiaDeFerro = ({ cidade }: Pick<MapData, 'cidade'>): boolean => cidade?.terreno?.qual === 'ferro'

/** O mapa sem a tempestade, se a areia de ferro saiu dele; senão, o mesmo. */
export function tempestadeSoNoFerro(map: MapData): MapData {
  if (map.ambiente?.tempestadeDeFerro === undefined || naAreiaDeFerro(map)) return map
  const { tempestadeDeFerro: _saiu, ...resto } = map.ambiente
  const { ambiente: _antes, ...semAmbiente } = map
  return Object.keys(resto).length === 0 ? semAmbiente : { ...map, ambiente: resto }
}

/** O mapa com esta tempestade, se a areia de ferro está nele. */
export const comATempestade = (map: MapData, tempestade: TempestadeDeFerro): MapData => (naAreiaDeFerro(map) ? { ...map, ambiente: { ...map.ambiente, tempestadeDeFerro: tempestade } } : map)
