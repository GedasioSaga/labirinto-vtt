/** A IMAGEM DE FUNDO PARA OS JOGADORES (22/12/2026, item 27; `types/mapa/fundo.ts`): a leitura e a chave da cena. Pura. */
import type { MapData } from '../types/map'
import { isRecord } from './fio/validar'

/** Só `ligado === true` conta: um arquivo torto nunca mostra a imagem do mestre por engano. */
export function fundoDoJogadorDoArquivo(valor: unknown): Pick<MapData, 'fundoDoJogador'> {
  return isRecord(valor) && valor.ligado === true ? { fundoDoJogador: { ligado: true } } : {}
}

/** O mapa com a imagem de fundo liberada ou não aos jogadores. Nada mudou: o MESMO mapa. */
export function comFundoDoJogador(map: MapData, ligado: boolean): MapData {
  if (ligado === (map.fundoDoJogador !== undefined)) return map
  if (ligado) return { ...map, fundoDoJogador: { ligado: true } }
  const { fundoDoJogador: _desligado, ...resto } = map
  return resto
}
