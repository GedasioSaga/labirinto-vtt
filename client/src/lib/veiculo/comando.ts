import type { MapData, Prop, Token } from '../../types/map'
import { gatherSpots } from '../gatherParty'
import { distanciaAoObjeto } from '../itemNoMapa'
import { objetoBarraPassagem } from '../obstaculosDeObjeto'
import { withPlayerVisibleTokens } from '../pinTravel'
import { mapaDoPiso, pisoDe } from '../pisos'
import { cenasDeDentro, mapaDeDentro, type CenaDaAventura } from './mapaDeDentro'

/**
 * "DAQUI SE PILOTA" (V2 dos veículos, 26/12/2026): o objeto do mapa de dentro (o timão, o painel) em que o mestre ligou
 * `comando`. Quem encosta nele pega o volante e vai com a ficha para fora; quem larga volta para o lado dele.
 */

/** O objeto como veio do disco: só o `true` fica. */
export function lerComando(prop: Prop): Prop {
  if (!('comando' in prop) || prop.comando === true) return prop
  const { comando: _torto, ...resto } = prop
  return resto
}

/** O mapa com "Daqui se pilota" ligado ou não na peça. Já é assim: o mesmo mapa. */
export function comComando(map: MapData, propId: string, liga: boolean): MapData {
  const prop = map.props.find((p) => p.id === propId)
  if (prop === undefined || (prop.comando === true) === liga) return map
  const { comando: _antes, ...resto } = prop
  return { ...map, props: map.props.map((p) => (p.id === propId ? (liga ? { ...resto, comando: true } : resto) : p)) }
}

/** Um objeto de onde se pilota, e a cena de dentro em que ele está. */
export interface ComandoNaCena<C extends CenaDaAventura = CenaDaAventura> {
  cena: C
  prop: Prop
}

/** De onde se pilota o veículo `token`, que está em `sceneId`: primeiro os da cena da porta, depois os do resto de dentro. */
export function comandosDoVeiculo<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, token: Token): ComandoNaCena<C>[] {
  const convesId = mapaDeDentro(cenas, sceneId, token)?.cena.sceneId
  if (convesId === undefined) return []
  const dentro = cenasDeDentro(cenas, sceneId, token)
  const deLa = cenas.filter((c) => c.sceneId !== null && dentro.has(c.sceneId))
  return [...deLa.filter((c) => c.sceneId === convesId), ...deLa.filter((c) => c.sceneId !== convesId)].flatMap((cena) => cena.map.props.filter((p) => p.comando === true).map((prop) => ({ cena, prop })))
}

/** A casa livre mais perto do objeto, do mesmo lado da parede, para quem volta de fora. `null` = nenhuma: ela fica no veículo. */
export function casaJuntoDoComando(map: MapData, prop: Prop, ficha: Token, tamanho: number): { x: number; y: number } | null {
  const planta = mapaDoPiso(map, pisoDe(prop))
  const queBarram = planta.props.filter(objetoBarraPassagem)
  const livre = (p: { x: number; y: number }): boolean => distanciaAoObjeto(prop, p) > 0 && queBarram.every((outro) => distanciaAoObjeto(outro, p) > 0)
  return gatherSpots(withPlayerVisibleTokens(planta), prop, [tamanho], new Set([ficha.id]), [], livre)[0] ?? null
}
