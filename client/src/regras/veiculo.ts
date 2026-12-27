import type { MapData, TokenAboard } from '../types/map'
import { driverOf, vehicleCarrying, vehicleOf } from '../lib/vehicle'

/**
 * VEÍCULO — a passageira que vai a bordo sem dirigir não anda nem atravessa
 * sozinha: desce primeiro. A mesma conta no mestre (`net/hostSession.ts`, no
 * mapa inteiro) e no jogador (`lib/pinTravelers.ts`, pela marca `aBordo` que
 * o recorte põe na ficha do dono, `lib/fogFilter.ts`). Antes:
 * `ridesWithoutDriving` no mestre e `vaiSemDirigir(token)` no jogador (o nome
 * novo não repete o antigo: assim o `rg` acha só o que sobrou de cópia).
 */

/** A marca de bordo da ficha `tokenId` no mapa inteiro: `undefined` = a pé. Sai no recorte só a marca, nem lugares nem a lista. */
export function marcaABordo(map: MapData, tokenId: string): TokenAboard | undefined {
  const carrier = vehicleCarrying(map, tokenId)
  if (carrier === null) return undefined
  const motorista = driverOf(map, carrier.id) === tokenId
  return motorista && vehicleOf(carrier)?.soNaAgua === true ? { motorista, soNaAgua: true } : { motorista }
}

/** A ficha vai a bordo e NÃO é a motorista (o mestre recusa com `a_bordo`). */
export function vaiABordoSemDirigir(marca: TokenAboard | undefined): boolean {
  return marca !== undefined && marca.motorista !== true
}
