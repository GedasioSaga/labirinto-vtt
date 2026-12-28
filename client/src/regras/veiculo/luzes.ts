/**
 * AS LUZES DO VEÍCULO (28/12/2026): ligar, desligar e a força do giroflex da viatura que virou ficha. A escolha mora no objeto
 * guardado (`Token.corpo.objeto.luminoso`), a mesma do objeto parado: ao virar objeto de novo ela continua como estava. Pura.
 */
import { comAparenciaDoMovel, mesmaAparenciaDoMovel } from '../../lib/doMobilia/mudancasDoMovel'
import type { MapData } from '../../types/map'
import type { LuminosoDoObjeto } from '../../types/mapa/objetos'
import { temCorpo } from './corpo'

/** O mapa com as luzes do veículo mudadas. Nada mudou, ou a ficha não nasceu de um objeto: o MESMO mapa. */
export function comLuzesDoVeiculo(map: MapData, tokenId: string, mudanca: LuminosoDoObjeto): MapData {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined || !temCorpo(token)) return map
  const objeto = comAparenciaDoMovel(token.corpo.objeto, { luminoso: mudanca })
  if (mesmaAparenciaDoMovel(token.corpo.objeto, objeto)) return map
  return { ...map, tokens: map.tokens.map((t) => (t === token ? { ...token, corpo: { ...token.corpo, objeto } } : t)) }
}
