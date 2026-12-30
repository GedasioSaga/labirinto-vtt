import type { MapData, Pin, Token } from '../../types/map'
import type { AlcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { veiculoDaPorta } from '../../lib/veiculo/mapaDeDentro'
import { isNearVehicle, passengerIdsOf, vehicleDrivenBy } from '../../lib/vehicle'
import { alcancaPino } from '../alcance'
import { estaNoAr } from './noAr'

/**
 * A PORTA DO PRÓPRIO VEÍCULO (V1, 26/12/2026): passar por ela é ir para dentro, e não viajar com ele. É a exceção das duas
 * regras do veículo: quem dirige passa só com a ficha (o veículo fica onde está), e quem vai de passageiro passa sem
 * descer. A mesma conta no mestre (`net/sessao/viagensNaSessao.ts`, no mapa inteiro) e no cartão da jogadora
 * (`lib/pinTravelers.ts`, pela marca `doVeiculo` que o recorte põe no pino).
 */

/** A marca de fio da porta: de `ownIds`, só as fichas que vão no veículo dela, as que encostam nele, e o próprio veículo, se é dela. `undefined` = pino comum. */
export function marcaDaPorta(map: MapData, pin: Pin, ownIds: ReadonlySet<string>): Pin['doVeiculo'] {
  const veiculo = veiculoDaPorta(map, pin)
  if (veiculo === null) return undefined
  const minhas = passengerIdsOf(map, veiculo.id).filter((id) => ownIds.has(id))
  // Com ele no ar, quem está no chão não alcança a porta: só quem já vai a bordo passa por ela.
  const perto = estaNoAr(veiculo) ? [] : map.tokens.filter((t) => ownIds.has(t.id) && t.id !== veiculo.id && !minhas.includes(t.id) && isNearVehicle(map, veiculo, t)).map((t) => t.id)
  return { minhas, ...(perto.length > 0 ? { perto } : {}), ...(ownIds.has(veiculo.id) ? { meu: veiculo.id } : {}) }
}

/** O pino do recorte com a marca da porta; `doMestre` = o mesmo pino no mapa inteiro. Pino comum = o mesmo objeto. */
export function comPortaDoVeiculo(paraEla: Pin, map: MapData, doMestre: Pin, minhas: readonly Pick<Token, 'id'>[]): Pin {
  const doVeiculo = marcaDaPorta(map, doMestre, new Set(minhas.map((t) => t.id)))
  return doVeiculo === undefined ? paraEla : { ...paraEla, doVeiculo }
}

type PinoDaPassagem = Pick<Pin, 'x' | 'y' | 'escadaId' | 'doVeiculo'>

/** A ficha vai no veículo de que `pin` é a porta. */
export function vaiNoVeiculoDaPorta(pin: Pick<Pin, 'doVeiculo'>, tokenId: string): boolean {
  return pin.doVeiculo?.minhas.includes(tokenId) === true
}

/** A ficha É o veículo de que `pin` é a porta: ela não passa por ele, nem é uma das caixas do "Quem passa?". */
export function ehOVeiculoDaPorta(pin: Pick<Pin, 'doVeiculo'>, tokenId: string): boolean {
  return pin.doVeiculo?.meu === tokenId
}

/** O alcance da passagem: o do pino, ou estar a bordo do veículo de que ele é a porta, ou encostar nele (no navio grande, os dois ficam longe dela). */
export function alcancaAPassagem(token: Token, pin: PinoDaPassagem, grid: number, pelosObjetos?: AlcancePeloObjeto): boolean {
  if (ehOVeiculoDaPorta(pin, token.id)) return false
  return vaiNoVeiculoDaPorta(pin, token.id) || pin.doVeiculo?.perto?.includes(token.id) === true || alcancaPino(token, pin, grid, pelosObjetos)
}

/** O veículo que `tokenId` leva junto por `pin`: o que ela dirige, menos quando o pino é a porta dele. `null` = passa só a ficha. */
export function veiculoQuePassa(map: MapData, pin: Pin, tokenId: string): Token | null {
  const veiculo = vehicleDrivenBy(map, tokenId)
  return veiculo === null || veiculoDaPorta(map, pin)?.id === veiculo.id ? null : veiculo
}
