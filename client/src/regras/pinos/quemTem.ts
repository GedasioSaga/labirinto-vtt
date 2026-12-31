/**
 * QUEM TEM a perícia ou o item que o pino pede: as fichas da cena com um cartão desse nome na aba Perícias ou com a coisa na mochila. É achado
 * na hora de servir a mesa e nunca vai para o arquivo; quem não tem nem fica sabendo que o pino existe.
 */
import { carriedItemsOf } from '../../lib/items'
import type { Personagem } from '../../lib/personagem'
import type { MapData, Token } from '../../types/map'
import { mesmaCoisa } from './quemVe'

const ABA_DAS_PERICIAS = 'pericias'

const fichaTem = (ficha: Token, personagem: Personagem | undefined, pede: string): boolean =>
  carriedItemsOf(ficha).some(({ nome }) => mesmaCoisa(nome, pede)) ||
  (personagem?.mochila ?? []).some(({ nome }) => mesmaCoisa(nome, pede)) ||
  (personagem?.abas[ABA_DAS_PERICIAS] ?? []).some(({ nome }) => mesmaCoisa(nome, pede))

const feitos = new WeakMap<MapData, { personagens: readonly Personagem[]; mapa: MapData }>()
const NINGUEM: readonly Personagem[] = []

/** O mapa com `regra.podem` escrito nos pinos que pedem algo. Sem nenhum, é o mesmo mapa. */
export function comQuemTem(map: MapData, personagens: readonly Personagem[] = NINGUEM): MapData {
  if (!map.pins.some(({ regra }) => regra?.pedeTer !== undefined)) return map
  const feito = feitos.get(map)
  if (feito?.personagens === personagens) return feito.mapa
  const porId = new Map(personagens.map((p) => [p.id, p]))
  const mapa: MapData = {
    ...map,
    pins: map.pins.map((pin) => {
      const pede = pin.regra?.pedeTer
      if (pede === undefined) return pin
      const podem = map.tokens.filter((t) => fichaTem(t, t.characterId === null ? undefined : porId.get(t.characterId), pede)).map(({ id }) => id)
      return { ...pin, regra: { ...pin.regra, podem } }
    }),
  }
  feitos.set(map, { personagens, mapa })
  // Servir de novo o mapa já pronto não refaz a conta.
  feitos.set(mapa, { personagens, mapa })
  return mapa
}
