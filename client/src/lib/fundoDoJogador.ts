/** A IMAGEM DE FUNDO PARA OS JOGADORES (22/12/2026, item 27; `types/mapa/fundo.ts`): a leitura e a chave da cena. Pura. */
import type { MapData } from '../types/map'
import { ehNumeroFinito, isRecord } from './fio/validar'

/** Em %. Abaixo do mínimo a imagem sumiria com a chave ligada. */
export const FORCA_DO_FUNDO = { minimo: 10, maximo: 100, passo: 5 } as const // as const: os limites são literais, usados na régua e no fio

const forcaValida = (forca: number): number => Math.round(Math.min(FORCA_DO_FUNDO.maximo, Math.max(FORCA_DO_FUNDO.minimo, forca)))

/** Só `ligado === true` conta: um arquivo torto nunca mostra a imagem do mestre por engano. */
export function fundoDoJogadorDoArquivo(valor: unknown): Pick<MapData, 'fundoDoJogador'> {
  if (!isRecord(valor) || valor.ligado !== true) return {}
  const forca = ehNumeroFinito(valor.forca) ? forcaValida(valor.forca) : FORCA_DO_FUNDO.maximo
  return { fundoDoJogador: { ligado: true, ...(forca === FORCA_DO_FUNDO.maximo ? {} : { forca }) } }
}

/** O mapa com a imagem de fundo liberada ou não aos jogadores. Nada mudou: o MESMO mapa. */
export function comFundoDoJogador(map: MapData, ligado: boolean): MapData {
  if (ligado === (map.fundoDoJogador !== undefined)) return map
  if (ligado) return { ...map, fundoDoJogador: { ligado: true } }
  const { fundoDoJogador: _desligado, ...resto } = map
  return resto
}

/** O quanto a imagem aparece, em %. Desligada para os jogadores, ela está inteira na tela do mestre, como sempre. */
export const forcaDoFundo = (map: Pick<MapData, 'fundoDoJogador'>): number => map.fundoDoJogador?.forca ?? FORCA_DO_FUNDO.maximo

/** O mapa com a imagem mais forte ou mais fraca. Com a chave desligada, ou sem mudança: o MESMO mapa. */
export function comForcaDoFundo(map: MapData, forca: number): MapData {
  const nova = forcaValida(forca)
  if (map.fundoDoJogador === undefined || nova === forcaDoFundo(map)) return map
  return { ...map, ...fundoDoJogadorDoArquivo({ ligado: true, forca: nova }) }
}

/** A imagem que os jogadores podem receber, em pedaços. `null` = a cena só tem cor, ou a chave está desligada. */
export function fundoQueVaiAoJogador(map: Pick<MapData, 'background' | 'fundoDoJogador'>): string | null {
  return map.fundoDoJogador !== undefined && map.background.type === 'image' && map.background.src !== '' ? map.background.src : null
}
