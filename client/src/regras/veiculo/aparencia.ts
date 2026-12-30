/**
 * A APARÊNCIA DO VEÍCULO (30/12/2026): as luzes, os materiais, os efeitos, a versão e as escolhas do dirigível, com o veículo andando. A escolha
 * mora no objeto guardado (`Token.corpo.objeto`), a mesma do objeto parado: ao virar objeto de novo ela continua como estava. Pura.
 */
import { comAparenciaDoMovel, mesmaAparenciaDoMovel, movelComOutraVersao, type AparenciaDoMovelPatch } from '../../lib/doMobilia/mudancasDoMovel'
import type { MapData, Prop, Token } from '../../types/map'
import { estaCaido } from './caido'
import { temCorpo } from './corpo'
import { comNivel } from './noAr'

/** O mapa com o objeto guardado mudado. Nada mudou, ou a ficha não nasceu de um objeto: o MESMO mapa. */
function comObjeto(map: MapData, tokenId: string, mudar: (objeto: Prop) => Prop): MapData {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined || !temCorpo(token)) return map
  const objeto = mudar(token.corpo.objeto)
  if (objeto === token.corpo.objeto) return map
  const novo: Token = { ...token, corpo: { ...token.corpo, objeto } }
  return { ...map, tokens: map.tokens.map((t) => (t === token ? novo : t)) }
}

export const comAparenciaDoVeiculo = (map: MapData, tokenId: string, patch: AparenciaDoMovelPatch): MapData =>
  comObjeto(map, tokenId, (antes) => {
    const depois = comAparenciaDoMovel(antes, patch)
    return mesmaAparenciaDoMovel(antes, depois) ? antes : depois
  })

/** O veículo em outra versão (novo, gasto, avariado, destruído). O tamanho é o da ficha: a troca não mexe nele. O que voa, destruído, cai no chão no mesmo passo. */
export function comVersaoDoVeiculo(map: MapData, tokenId: string, versao: string): MapData {
  const trocado = comObjeto(map, tokenId, (antes) => movelComOutraVersao(antes, versao, map.grid))
  const token = trocado.tokens.find((t) => t.id === tokenId)
  return token !== undefined && estaCaido(token) ? comNivel(trocado, tokenId, 'pousado') : trocado
}
