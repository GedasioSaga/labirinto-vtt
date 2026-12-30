import type { MapData, TokenAboard } from '../types/map'
import { driverOf, passengerIdsOf, vehicleCarrying, vehicleDrivenBy, vehicleOf } from '../lib/vehicle'
import { temCorpo } from './veiculo/corpo'

/**
 * VEÍCULO — a passageira que vai a bordo sem dirigir não anda nem atravessa
 * sozinha: desce primeiro. A mesma conta no mestre (`net/hostSession.ts`, no
 * mapa inteiro) e no jogador (`lib/pinTravelers.ts`, pela marca `aBordo` que
 * o recorte põe na ficha do dono, `lib/fogFilter.ts`). Antes:
 * `ridesWithoutDriving` no mestre e `vaiSemDirigir(token)` no jogador (o nome
 * novo não repete o antigo: assim o `rg` acha só o que sobrou de cópia).
 */

/**
 * A marca de bordo da ficha `tokenId` no mapa inteiro: `undefined` = a pé. Sai no recorte só a marca, nem lugares nem a lista. Quem
 * dirige leva o que a mão dela precisa para dar a conta do mestre: se ele só anda na água e como ele anda.
 */
export function marcaABordo(map: MapData, tokenId: string): TokenAboard | undefined {
  const carrier = vehicleCarrying(map, tokenId)
  if (carrier === null) return undefined
  const motorista = driverOf(map, carrier.id) === tokenId
  if (!motorista) return { motorista }
  const { jeito, altura } = carrier.movimento ?? {}
  return {
    motorista,
    ...(vehicleOf(carrier)?.soNaAgua === true ? { soNaAgua: true } : {}),
    ...(jeito === undefined && altura === undefined ? {} : { movimento: { ...(jeito === undefined ? {} : { jeito }), ...(altura === undefined ? {} : { altura }) } }),
  }
}

/**
 * VEÍCULO DE DISCO (27/12/2026): quem anda junto com a ficha que o dirige, ele e quem vai nele, só entre as que a jogadora já vê
 * (`naTelaDela`). Quem ela não vê não entra, nem conta: a lista não diz que falta alguém. O veículo com corpo não precisa dela:
 * a tela acha quem está sentado em cima dele (`veiculo/naTela.ts`). `undefined` = ninguém.
 */
export function quemAndaComEla(map: MapData, tokenId: string, naTelaDela: ReadonlySet<string>): string[] | undefined {
  const veiculo = vehicleDrivenBy(map, tokenId)
  if (veiculo === null || temCorpo(veiculo)) return undefined
  const junto = [veiculo.id, ...passengerIdsOf(map, veiculo.id)].filter((id) => id !== tokenId && naTelaDela.has(id))
  return junto.length === 0 ? undefined : junto
}

/** A ficha vai a bordo e NÃO é a motorista (o mestre recusa com `a_bordo`). */
export function vaiABordoSemDirigir(marca: TokenAboard | undefined): boolean {
  return marca !== undefined && marca.motorista !== true
}
