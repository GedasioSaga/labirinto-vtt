import type { MapData, Token } from '../../types/map'
import { setTokenPosition } from '../mapFactory'
import { vehicleOf } from '../vehicle'

/**
 * QUEM ANDA SOZINHO LEVA O QUE É DELE (veículos, V1, 26/12/2026). A patrulha, a rotina e a vida de NPC mudavam só o x e o y
 * da ficha: a carroça em patrulha largava os passageiros, a tocha e a porta para trás. Um lugar só para as três: quem leva
 * alguma coisa (ou vai a bordo de um veículo) anda por `setTokenPosition`, a porta de todo passo de UMA ficha.
 */

/** Os ids das fichas que não andam sós: levam passageiro, luz, pino ou ficha, ou estão a bordo de alguém. */
function fichasComCarga(map: MapData): ReadonlySet<string> {
  const ids = new Set<string>()
  for (const { attachedTokenId } of map.lights) if (attachedTokenId !== undefined) ids.add(attachedTokenId)
  for (const { presoA } of map.pins) if (presoA !== undefined) ids.add(presoA)
  for (const token of map.tokens) {
    if (typeof token.levadoPor === 'string') ids.add(token.levadoPor)
    // O que tem corpo vira ao andar, mesmo vazio.
    if (token.corpo !== undefined) ids.add(token.id)
    if (token.veiculo === undefined) continue
    const passageiros = vehicleOf(token)?.passageiros ?? []
    if (passageiros.length > 0) ids.add(token.id)
    for (const id of passageiros) ids.add(id)
  }
  return ids
}

/**
 * `depois` é o mapa com as fichas já no lugar novo, calculado de `antes` por quem as anda (só x, y e o que mais ele mudou
 * nelas). Devolve `depois` quando nenhuma das que andaram leva nada, que é o caso de sempre e o do relógio de 200 ms;
 * senão, refaz o passo das que levam, com tudo junto. O passageiro que anda por conta própria desce, como no arrasto.
 */
export function levandoOQueEDelas(antes: MapData, depois: MapData): MapData {
  if (antes === depois) return depois
  const eram = new Map(antes.tokens.map((t): [string, Token] => [t.id, t]))
  const andaram = depois.tokens.filter((t) => {
    const era = eram.get(t.id)
    return era !== undefined && (era.x !== t.x || era.y !== t.y)
  })
  if (andaram.length === 0) return depois
  const comCarga = fichasComCarga(antes)
  const levam = andaram.filter((t) => comCarga.has(t.id))
  if (levam.length === 0) return depois
  // Elas voltam ao lugar de antes e andam uma por uma, o veículo antes de quem vai nele: o passageiro que também tem o
  // próprio passo neste tique anda depois, e desce.
  const voltam = new Map(levam.map((t): [string, Token] => [t.id, t]))
  const parado: MapData = {
    ...depois,
    tokens: depois.tokens.map((t) => {
      const era = voltam.has(t.id) ? eram.get(t.id) : undefined
      return era === undefined ? t : { ...t, x: era.x, y: era.y }
    }),
  }
  const ordem = [...levam].sort((a, b) => Number(vehicleOf(b) !== null) - Number(vehicleOf(a) !== null))
  return ordem.reduce((map, t) => setTokenPosition(map, t.id, t.x, t.y), parado)
}
