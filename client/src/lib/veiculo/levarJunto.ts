import type { MapData, Token } from '../../types/map'
import { comAsPontes } from '../../regras/relevo/altura'
import { temCorpo } from '../../regras/veiculo/corpo'
import { carrierIdOf, followStep } from '../carry'
import { carryAttachedLights } from '../lightAttachment'
import { setTokenPosition } from '../mapFactory'
import { carryAttachedPins } from '../pinAttach'
import { mapaDoPiso, pisoDe } from '../pisos'
import { leaveVehiclesLeftBehind, passengerIdsOf, vehicleOf } from '../vehicle'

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
 * senão, refaz o passo das que levam, com tudo junto. O passageiro que anda por conta própria desce, como no arrasto. Cada uma
 * fica por cima ou por baixo da ponte do relevo conforme a altura de onde veio (`comAsPontes`).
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
  if (levam.length === 0) return comAsPontes(antes, depois)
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
  return ordem.reduce((map, t) => setTokenPosition(map, t.id, t.x, t.y), comAsPontes(antes, parado))
}

/** Quem vai junto com as fichas `ids`, e com qual delas: os passageiros de cada veículo e a ficha que cada uma leva (`levadoPor`). */
export function quemVaiCom(map: MapData, ids: ReadonlySet<string>): Map<string, string> {
  const juntas = new Map<string, string>()
  for (const t of map.tokens) {
    if (t.veiculo === undefined || !ids.has(t.id)) continue
    for (const id of passengerIdsOf(map, t.id)) if (!ids.has(id)) juntas.set(id, t.id)
  }
  for (const t of map.tokens) {
    const quem = carrierIdOf(t)
    if (quem !== null && !ids.has(t.id) && !juntas.has(t.id) && (ids.has(quem) || juntas.has(quem))) juntas.set(t.id, quem)
  }
  return juntas
}

interface Passo {
  dx: number
  dy: number
}

/** Onde a ficha fica quando quem a leva anda (dx, dy): no mesmo passo, se nada a barra. O corpo do veículo já conferiu por quem senta nele. */
export function passoDeQuemVaiJunto(map: MapData, ficha: Token, quemLeva: Token, { dx, dy }: Passo): Token {
  if (temCorpo(quemLeva) && carrierIdOf(ficha) !== quemLeva.id) return { ...ficha, x: ficha.x + dx, y: ficha.y + dy }
  return followStep(mapaDoPiso(map, pisoDe(ficha)), ficha, dx, dy)
}

/**
 * O MESMO, PARA QUEM O TREM LEVA OU EMPURRA (28/12/2026): a tocha e o pino vão com a ficha. Ninguém aqui andou, então a que tem corpo não
 * vira, e quem está no vagão com o veículo dele não desce. Quem o trem não levou não vai atrás do veículo (a jogadora não segue um trem
 * que não vê): fica e desce dele. `depois` tem as fichas de `antes`, na mesma ordem.
 */
export function comOQueOTremLeva(antes: MapData, depois: MapData): MapData {
  const passos = new Map<string, Passo>()
  antes.tokens.forEach((era, i) => {
    const { x, y } = depois.tokens[i]
    if (era.x !== x || era.y !== y) passos.set(era.id, { dx: x - era.x, dy: y - era.y })
  })
  let map = depois
  for (const [id, { dx, dy }] of passos) map = carryAttachedPins({ ...map, lights: carryAttachedLights(map.lights, new Set([id]), dx, dy) }, id, dx, dy)
  return leaveVehiclesLeftBehind(antes, map, new Set(passos.keys()))
}
