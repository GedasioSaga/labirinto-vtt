/**
 * O FORMATO 79 DO MAPA (31/12/2026): os raios numa área (`MapData.areasDeRaios`). O app de antes leria a cena sem elas e gravaria por cima, sem
 * aviso. Com o 79 ele abre só para leitura e avisa. Cena sem área grava igual ao que era.
 */
import { lerAreasDeRaios } from '../../regras/atmosfera/leituraDasAreas'
import type { MapData } from '../../types/map'
import { leitorTolerante } from '../fio/leitorTolerante'

export type MapaDoFormato79 = Pick<MapData, 'areasDeRaios'>

export const usaCampoDoFormato79 = ({ areasDeRaios }: MapaDoFormato79): boolean => areasDeRaios !== undefined

const opcionalDoMapa = leitorTolerante('arquivo:mapa')

export function areasDeRaiosDoArquivo(valor: unknown): MapaDoFormato79 {
  const areasDeRaios = opcionalDoMapa('areasDeRaios', valor, (v) => lerAreasDeRaios(v) ?? null)
  return areasDeRaios === undefined ? {} : { areasDeRaios }
}
