import type { MapData, Prop, Token } from '../../types/map'
import { gatherSpots, type ChaoDaReuniao } from '../gatherParty'
import { distanciaAoObjeto } from '../itemNoMapa'
import { objetoBarraPassagem } from '../obstaculosDeObjeto'
import { objetoEscondidoDosJogadores } from '../nevoa/escondidoDosJogadores'
import { arrivalSpot, withPlayerVisibleTokens } from '../pinTravel'
import { mapaDoPiso, pisoDe } from '../pisos'
import { tamanhoAoEntrar } from '../tamanhoAoEntrar'
import { cenasDeDentro, mapaDeDentro, type CenaDaAventura } from './mapaDeDentro'

/**
 * "DAQUI SE PILOTA" (V2 dos veículos, 26/12/2026): o objeto do mapa de dentro (o timão, o painel) em que o mestre ligou
 * `comando`. Quem encosta nele pega o volante e vai com a ficha para fora. Quem deixa o volante volta para onde estava antes de
 * pegar (`lugarDeVolta`): de dentro, para o lado do objeto; de fora, segue em cima do veículo.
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

/** A cena de dentro como a dona de quem volta a tem na tela, com ela em `onde`. `null` = sem dona (o NPC) ou sem sala: a cena inteira. */
export type ChaoDeQuemVolta = (map: MapData, onde: { x: number; y: number; piso?: number }) => ChaoDaReuniao | null

/** A casa livre mais perto do objeto, do mesmo lado da parede, para quem volta de fora. `null` = nenhuma. */
function casaJuntoDoComando(map: MapData, prop: Prop, ficha: Token, tamanho: number, chao: ChaoDaReuniao | null): { x: number; y: number } | null {
  const planta = mapaDoPiso(chao?.mapa ?? map, pisoDe(prop))
  const naoVe = chao === null ? () => false : objetoEscondidoDosJogadores(planta)
  const queBarram = planta.props.filter((p) => objetoBarraPassagem(p) && !naoVe(p))
  const livre = (p: { x: number; y: number }): boolean => distanciaAoObjeto(prop, p) > 0 && queBarram.every((outro) => distanciaAoObjeto(outro, p) > 0) && chao?.cortada(prop, p) !== true
  return gatherSpots(withPlayerVisibleTokens(planta), prop, [tamanho], new Set([ficha.id]), [], livre)[0] ?? null
}

/**
 * De onde `ficha`, que está em `cena`, pega o volante: o objeto mais perto dela ali, senão um das outras cenas de dentro, senão
 * o pino da saída (o mestre pôs na direção quem estava lá dentro, sem objeto nenhum). `undefined` = o veículo não tem mapa de dentro.
 */
export function deOndePegou<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, veiculo: Token, cena: CenaDaAventura, ficha: Token): string | undefined {
  const comandos = comandosDoVeiculo(cenas, sceneId, veiculo)
  const daqui = comandos.filter((c) => c.cena.sceneId === cena.sceneId).sort((a, b) => distanciaAoObjeto(a.prop, ficha) - distanciaAoObjeto(b.prop, ficha))
  return (daqui[0] ?? comandos[0])?.prop.id ?? mapaDeDentro(cenas, sceneId, veiculo)?.saida.id
}

/** Onde `ficha` assenta quando deixa o volante, na cena de dentro. */
export interface LugarDeVolta<C extends CenaDaAventura = CenaDaAventura> {
  cena: C
  x: number
  y: number
  piso: number
}

/**
 * QUEM DEIXA O VOLANTE VOLTA PARA ONDE ESTAVA (decisão de 26/12/2026): larga, passa, o mestre a tira, ou outra pessoa pega o
 * lugar de quem caiu. `null` = ela veio de fora (ou não há mais mapa de dentro): segue em cima do veículo, como passageira, e na
 * ordem da luta. O objeto de onde ela pegou sumiu, ou está cercado: vale outro de onde se pilota, e por fim a porta. A casa é a que o
 * mapa da tela dela dá (`chaoDe`).
 */
export function lugarDeVolta<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, veiculo: Token, ficha: Token, chaoDe: ChaoDeQuemVolta = () => null): LugarDeVolta<C> | null {
  const usado = veiculo.veiculo?.motoristaVeioDe
  if (usado === undefined) return null
  const comandos = comandosDoVeiculo(cenas, sceneId, veiculo)
  for (const { cena, prop } of [...comandos.filter((c) => c.prop.id === usado), ...comandos.filter((c) => c.prop.id !== usado)]) {
    const casa = casaJuntoDoComando(cena.map, prop, ficha, tamanhoAoEntrar(cena.map, ficha), chaoDe(cena.map, { x: prop.x, y: prop.y, piso: pisoDe(prop) }))
    if (casa !== null) return { cena, ...casa, piso: pisoDe(prop) }
  }
  const la = mapaDeDentro(cenas, sceneId, veiculo)
  if (la === null) return null
  const piso = la.saida.piso ?? 0
  const chao = chaoDe(la.cena.map, { x: la.saida.x, y: la.saida.y, piso })
  const casa = arrivalSpot(chao?.mapa ?? la.cena.map, la.saida, tamanhoAoEntrar(la.cena.map, ficha), ficha.id, (p) => chao?.cortada(la.saida, p) !== true)
  return { cena: la.cena, ...casa, piso }
}
