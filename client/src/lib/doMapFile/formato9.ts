/**
 * O FORMATO 9 DO MAPA (23/12/2026): o som do YouTube na sala e no objeto (`som.fonte` = `youtube:<id>`). A 0.6.59, que
 * conhece até o 8, leria a fonte como torta e gravaria por cima sem o som; com o 9 ela abre o mapa só para leitura.
 * Mapa sem som do YouTube grava como antes.
 *
 * O rastro "Sempre deixa" da ficha (`Token.rastroSempre`) também: a 0.6.59 o apagaria ao salvar. "Segue a cena" não grava
 * campo e "Nunca deixa" é o `semRastro` que ela já conhece: os dois gravam como antes.
 *
 * O aviso de que dá para usar (`usaAvisoDeUso`, no objeto, na alavanca ou na chave da cena) também: a 0.6.59 conhece o 8 e o
 * apagaria ao salvar. "Nada" e "Seguir a Cena" sem a chave da cena gravam como antes.
 */
import { usaAvisoDeUso } from '../../regras/avisoDeUso'
import { rastroDaFicha } from '../../regras/rastros'
import type { MapData } from '../../types/map'
import { videoDaFonte } from '../sons/youtube/refDoYoutube'

export type MapaDoFormato9 = Pick<MapData, 'props' | 'regions' | 'tokens' | 'avisosDeUso' | 'pins'>

/** O mapa usa algum campo que o app do formato 8 perderia ao gravar? */
export function usaCampoDoFormato9(map: MapaDoFormato9): boolean {
  const { props, regions, tokens } = map
  if (usaAvisoDeUso(map)) return true
  return [...props, ...regions].some((lugar) => videoDaFonte(lugar.som?.fonte) !== null) || tokens.some((ficha) => rastroDaFicha(ficha) === 'sempre')
}
