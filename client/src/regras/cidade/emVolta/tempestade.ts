/**
 * A TEMPESTADE DE FERRO (P57), o que dela vai no mapa: ligada ou não, a força, a velocidade e as faíscas, de 0 a 1. Ela mora no Ambiente da
 * cena, com o vento e o relógio dele, e só existe na areia de ferro: quem troca o terreno ou tira a cidade a leva junto, no mesmo passo. Pura.
 */
import { isRecord } from '../../../lib/fio/validar'
import type { MapData } from '../../../types/map'
import type { TempestadeDeFerro } from '../../../types/mapa/ambiente'
import { VOLTA_DO_RELOGIO_DO_AMBIENTE_S } from '../../relogioDoAmbiente'
import { entre } from '../contas'

export const TEMPESTADE_DE_FABRICA: TempestadeDeFerro = { ligada: false, forca: 0.55, velocidade: 0.35, faiscas: 0.5 }

const fracao = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(entre(v, 0, 1) * 100) / 100 : padrao)
/** O que veio do arquivo ou do cartão, dentro dos limites; o que não é tempestade não fica. */
export function lerTempestade(v: unknown): TempestadeDeFerro | undefined {
  if (!isRecord(v)) return undefined
  const F = TEMPESTADE_DE_FABRICA
  const desde = typeof v.desde === 'number' && v.desde >= 0 && v.desde < VOLTA_DO_RELOGIO_DO_AMBIENTE_S ? { desde: v.desde } : {}
  return { ligada: v.ligada === true, forca: fracao(v.forca, F.forca), velocidade: fracao(v.velocidade, F.velocidade), faiscas: fracao(v.faiscas, F.faiscas), ...desde }
}

/** A que acabou de ser ligada começa agora; a que já estava no céu segue de onde vai. `agora`: o relógio de parede, em ms. */
export const comecandoAgora = (antes: TempestadeDeFerro | undefined, nova: TempestadeDeFerro, agora: number): TempestadeDeFerro =>
  nova.ligada && antes?.ligada !== true ? { ...nova, desde: Math.floor(agora / 1000) % VOLTA_DO_RELOGIO_DO_AMBIENTE_S } : nova

/** Há quantos segundos ela passa. O relógio que nunca andou (menos movimento) a mostra como começou. */
export function instanteDaTempestade(t: number, { desde }: Pick<TempestadeDeFerro, 'desde'>): number {
  if (desde === undefined || t === 0) return t
  return (t - desde + VOLTA_DO_RELOGIO_DO_AMBIENTE_S) % VOLTA_DO_RELOGIO_DO_AMBIENTE_S
}

export const naAreiaDeFerro = ({ cidade }: Pick<MapData, 'cidade'>): boolean => cidade?.terreno?.qual === 'ferro'

/** O mapa sem a tempestade, se a areia de ferro saiu dele; senão, o mesmo. */
export function tempestadeSoNoFerro(map: MapData): MapData {
  if (map.ambiente?.tempestadeDeFerro === undefined || naAreiaDeFerro(map)) return map
  const { tempestadeDeFerro: _saiu, ...resto } = map.ambiente
  const { ambiente: _antes, ...semAmbiente } = map
  return Object.keys(resto).length === 0 ? semAmbiente : { ...map, ambiente: resto }
}

/** O mapa com esta tempestade, se a areia de ferro está nele. Se ela não estava no céu, começa `agora`. */
export const comATempestade = (map: MapData, tempestade: TempestadeDeFerro, agora = Date.now()): MapData =>
  naAreiaDeFerro(map) ? { ...map, ambiente: { ...map.ambiente, tempestadeDeFerro: comecandoAgora(map.ambiente?.tempestadeDeFerro, tempestade, agora) } } : map
