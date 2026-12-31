/**
 * O FORMATO 76 DO MAPA (31/12/2026): a cena "Mapa do mundo" (`MapData.mundo`). O app de antes abriria uma cena vazia e gravaria por cima,
 * e o continente inteiro sumiria. Com o 76 ele abre só para leitura e avisa. Cena sem mundo grava igual ao que era.
 */
import { lerMundoDaCena } from '../../regras/mundo/leitura'
import type { MapData } from '../../types/map'
import { leitorTolerante } from '../fio/leitorTolerante'

export type MapaDoFormato76 = Pick<MapData, 'mundo'>

export const usaCampoDoFormato76 = ({ mundo }: MapaDoFormato76): boolean => mundo !== undefined

const opcionalDoMapa = leitorTolerante('arquivo:mapa')

export function mundoDoArquivo(valor: unknown): MapaDoFormato76 {
  const mundo = opcionalDoMapa('mundo', valor, (v) => lerMundoDaCena(v) ?? null)
  return mundo === undefined ? {} : { mundo }
}
