/**
 * O FORMATO 68 DO MAPA (31/12/2026): a atmosfera da cena (`MapData.atmosfera`). O app de antes leria a cena sem ela e gravaria por cima, sem aviso.
 * Com o 68 ele abre só para leitura e avisa. Cena sem atmosfera grava igual ao que era.
 */
import { lerAtmosferaPorHora } from '../../regras/atmosfera/leitura'
import type { MapData } from '../../types/map'
import { leitorTolerante } from '../fio/leitorTolerante'

export type MapaDoFormato68 = Pick<MapData, 'atmosfera'>

export const usaCampoDoFormato68 = ({ atmosfera }: MapaDoFormato68): boolean => atmosfera !== undefined

const opcionalDoMapa = leitorTolerante('arquivo:mapa')

export function atmosferaDoArquivo(valor: unknown): MapaDoFormato68 {
  const atmosfera = opcionalDoMapa('atmosfera', valor, (v) => lerAtmosferaPorHora(v) ?? null)
  return atmosfera === undefined ? {} : { atmosfera }
}
