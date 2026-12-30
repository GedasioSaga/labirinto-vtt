import type { MapData, Token, TokenVehicle } from '../types/map'
import type { MelhoriaDoVeiculo, VooDoVeiculo } from '../types/mapa/fichas'
import { followStep } from './carry'
import { carryAttachedLights, moveTokenCarryingLights } from './lightAttachment'
import { carryPinsByTokenSteps } from './pinAttach'
import { mapaDoPiso, pisoDe } from './pisos'
import { tokenSizeInSquares } from './tokenSize'
import { estaCaido } from '../regras/veiculo/caido'
import { assentosDoCorpo, casasAteOCorpo, temCorpo, type FichaComCorpo } from '../regras/veiculo/corpo'
import { porOndeEmbarca } from '../regras/veiculo/embarque'
import { estaNoAr, mapaDoPassoDoVeiculo } from '../regras/veiculo/noAr'
import { rotacaoNoDestino } from '../regras/veiculo/passoDoCorpo'
import { lerQueda } from '../regras/veiculo/queda'
import { lerGuindaste } from '../regras/veiculo/guindaste'
import { comMudancaNaViagem, lerViagem, type EscolhasDaViagem } from '../regras/veiculo/viagem'

/**
 * VEÍCULO COM LUGARES (cesto, bote, vagonete) — regras puras, compartilhadas
 * pelo editor do mestre (`mapFactory.setTokenPosition`), pelo disco
 * (`lib/mapFile.ts`), pela travessia entre cenas (`adventureStore`) e pelo
 * painel da ficha. Sem DOM, sem store.
 *
 * O veículo é uma ficha com `veiculo`; os passageiros são outras fichas DA
 * MESMA CENA, guardadas pelo id na lista dele. Quem está a bordo anda junto
 * com o veículo, sem atravessar parede (barrado, fica e desce); andar sozinho
 * é descer. Veículo não embarca em veículo.
 */

export const VEHICLE_SEATS_MIN = 1
/** Teto de lugares: um bote grande leva o grupo inteiro (4 a 7) e sobra; arquivo editado à mão não incha o mapa. */
export const VEHICLE_SEATS_MAX = 20
/** Lugares de quem acabou de ligar o veículo: o cesto do pedido leva dois. */
export const VEHICLE_SEATS_DEFAULT = 2
/** Casas a mais por passo que o mestre pode dar a quem voa. */
export const PASSO_DO_VOO_MAX = 20
/** Teto do id de ficha lido do disco: id do app é curto; texto enorme é lixo. */
const PASSENGER_ID_MAX_LENGTH = 128

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSeatCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= VEHICLE_SEATS_MIN && value <= VEHICLE_SEATS_MAX
}

/** O que o veículo tem além dos lugares e de quem vai nele: passa de uma versão dele para a outra (subir, descer, trocar os lugares). */
type RestoDoVeiculo = Pick<TokenVehicle, 'melhorias' | 'entrada' | 'contaTripulacao' | 'motorista' | 'motoristaVeioDe' | 'soNaAgua' | 'viagem' | 'voo'>

/**
 * A marca de quem dirige que ainda vale com `ids` a bordo. Quem dirigia saiu: com mapa de dentro o volante fica VAGO, porque
 * quem vai de passageiro no convés não vira piloto sem querer; sem ele, a marca sai e volta a valer o primeiro a bordo.
 * Sem ninguém a bordo não há marca: o próximo a subir dirige.
 */
function motoristaQueVale(motorista: string | null | undefined, ids: readonly string[], temMapaDeDentro: boolean): string | null | undefined {
  if (motorista === undefined || ids.length === 0) return undefined
  if (motorista === null || ids.includes(motorista)) return motorista
  return temMapaDeDentro ? null : undefined
}

/** Monta o veículo já limpo: lista sem vazio nem repetição, cortada nos lugares; lista vazia não é gravada. */
function buildVehicle(lugares: number, passageiros: readonly string[], resto: RestoDoVeiculo = {}): TokenVehicle {
  const ids = [...new Set(passageiros.filter((id) => id !== ''))].slice(0, lugares)
  const { melhorias = [], entrada, contaTripulacao } = resto
  const motorista = motoristaQueVale(resto.motorista, ids, entrada !== undefined)
  return {
    lugares,
    ...(ids.length > 0 ? { passageiros: ids } : {}),
    ...(melhorias.length > 0 ? { melhorias: [...melhorias] } : {}),
    ...(entrada === undefined ? {} : { entrada }),
    ...(contaTripulacao === true ? { contaTripulacao } : {}),
    ...(motorista === undefined ? {} : { motorista }),
    // De onde ela veio só vale com ela no volante: quem o larga, ou desce, não deixa a volta para o próximo.
    ...(typeof motorista === 'string' && resto.motoristaVeioDe !== undefined ? { motoristaVeioDe: resto.motoristaVeioDe } : {}),
    ...(resto.soNaAgua === true ? { soNaAgua: true } : {}),
    ...(resto.viagem === undefined ? {} : { viagem: resto.viagem }),
    ...(resto.voo === undefined ? {} : { voo: resto.voo }),
  }
}

/** O voo como vem do disco: só o que foge da fábrica fica. */
function lerVoo(value: unknown): VooDoVeiculo | undefined {
  if (!isRecord(value)) return undefined
  const { passo } = value
  const casas = typeof passo === 'number' && Number.isInteger(passo) && passo > 0 && passo <= PASSO_DO_VOO_MAX ? { passo } : {}
  const queda = lerQueda(value.queda)
  const guindaste = lerGuindaste(value.guindaste)
  const voo: VooDoVeiculo = { ...casas, ...(value.soOMestre === true ? { soOMestre: true } : {}), ...(queda === undefined ? {} : { queda }), ...(guindaste === undefined ? {} : { guindaste }) }
  return Object.keys(voo).length === 0 ? undefined : voo
}

/** Teto do que uma melhoria soma e de quantas um veículo guarda: arquivo editado à mão não vira um barco que atravessa o mapa. */
const SOMA_DA_MELHORIA_MAX = 20
const MELHORIAS_DO_VEICULO_MAX = 16

function lerMelhorias(value: unknown): MelhoriaDoVeiculo[] {
  if (!Array.isArray(value)) return []
  const soma = (campo: unknown): number | undefined => (typeof campo === 'number' && Number.isInteger(campo) && campo >= 0 && campo <= SOMA_DA_MELHORIA_MAX ? campo : undefined)
  return value.slice(0, MELHORIAS_DO_VEICULO_MAX).flatMap((bruta: unknown): MelhoriaDoVeiculo[] => {
    if (!isRecord(bruta) || typeof bruta.id !== 'string' || typeof bruta.de !== 'string' || bruta.id.length > PASSENGER_ID_MAX_LENGTH || bruta.de.length > PASSENGER_ID_MAX_LENGTH) return []
    const casas = soma(bruta.casas)
    const lugares = soma(bruta.lugares)
    return [{ id: bruta.id, de: bruta.de, ...(casas === undefined ? {} : { casas }), ...(lugares === undefined ? {} : { lugares }) }]
  })
}

/**
 * `Token.veiculo` como vem do disco. Lugares fora da faixa (ou não inteiro)
 * = AUSENTE: a ficha volta a ser comum. Lista torta vira vazia; na lista, só
 * texto curto e não vazio fica, sem repetição e até os lugares.
 */
export function readTokenVehicle(value: unknown): TokenVehicle | undefined {
  if (!isRecord(value) || !isSeatCount(value.lugares)) return undefined
  const lista = Array.isArray(value.passageiros) ? value.passageiros : []
  const ids = lista.filter((id): id is string => typeof id === 'string' && id.length <= PASSENGER_ID_MAX_LENGTH)
  const { entrada, motorista, motoristaVeioDe } = value
  const viagem = lerViagem(value.viagem)
  const voo = lerVoo(value.voo)
  const ehId = (id: unknown): id is string => typeof id === 'string' && id !== '' && id.length <= PASSENGER_ID_MAX_LENGTH
  return buildVehicle(value.lugares, ids, {
    melhorias: lerMelhorias(value.melhorias),
    ...(ehId(entrada) ? { entrada } : {}),
    ...(value.contaTripulacao === true ? { contaTripulacao: true } : {}),
    ...(motorista === null || (typeof motorista === 'string' && motorista.length <= PASSENGER_ID_MAX_LENGTH) ? { motorista } : {}),
    ...(ehId(motoristaVeioDe) ? { motoristaVeioDe } : {}),
    ...(value.soNaAgua === true ? { soNaAgua: true } : {}),
    ...(viagem === undefined ? {} : { viagem }),
    ...(voo === undefined ? {} : { voo }),
  })
}

/** O veículo da ficha, lido e sem a própria ficha na lista; `null` = ficha comum. */
export function vehicleOf(token: Token): TokenVehicle | null {
  const vehicle = readTokenVehicle(token.veiculo)
  if (vehicle === undefined) return null
  return buildVehicle(vehicle.lugares, (vehicle.passageiros ?? []).filter((id) => id !== token.id), vehicle)
}

/**
 * Quem está a bordo do veículo `vehicleId` AGORA, na ordem do embarque: só
 * fichas que estão nesta cena e não são veículo. Id que sobrou de ficha
 * apagada ou que saiu da cena não ocupa lugar.
 */
export function passengerIdsOf(map: MapData, vehicleId: string): string[] {
  const vehicleToken = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = vehicleToken === undefined ? null : vehicleOf(vehicleToken)
  if (vehicle === null) return []
  return (vehicle.passageiros ?? []).filter((id) => {
    const passenger = map.tokens.find((t) => t.id === id)
    return passenger !== undefined && vehicleOf(passenger) === null
  })
}

/** As fichas a bordo, na ordem do embarque: é o grupo que atravessa junto com o veículo. */
export function passengersOf(map: MapData, vehicleId: string): Token[] {
  return passengerIdsOf(map, vehicleId).flatMap((id) => map.tokens.filter((t) => t.id === id))
}

/** O veículo que leva a ficha `tokenId` nesta cena; `null` = ela anda a pé. */
export function vehicleCarrying(map: MapData, tokenId: string): Token | null {
  return map.tokens.find((t) => t.id !== tokenId && passengerIdsOf(map, t.id).includes(tokenId)) ?? null
}

/**
 * MOTORISTA: quem pegou o volante (`veiculo.motorista`) e ainda está a bordo.
 * Sem marca, quem embarcou primeiro (`passengerIdsOf`, na ordem do embarque):
 * quando ele desce, a lista anda e o próximo vira motorista. É ele que, pelo
 * movimento do jogador, leva o veículo e todos a bordo (`driveTarget`).
 * `null` = ninguém a bordo, volante vago ou ficha comum. O DESTRUÍDO não tem volante: quem está nele é passageiro, e só o mestre o move.
 */
export function driverOf(map: MapData, vehicleId: string): string | null {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const veiculo = token?.veiculo
  if (token === undefined || veiculo === undefined || estaCaido(token)) return null
  // A lista de AGORA: quem saiu da cena sem passar pelo "Descer" já não segura o volante.
  const aBordo = passengerIdsOf(map, vehicleId)
  const marcado = motoristaQueVale(veiculo.motorista, aBordo, veiculo.entrada !== undefined)
  return marcado === undefined ? (aBordo[0] ?? null) : marcado
}

/**
 * Dá o volante a `tokenId`, que já está a bordo, ou o deixa vago (`null`). Quem não está a bordo, ou o que já é assim: o mesmo
 * mapa. `veioDe`: ela acabou de sair do mapa de dentro, e é para lá que volta (`TokenVehicle.motoristaVeioDe`).
 */
export function comMotorista(map: MapData, vehicleId: string, tokenId: string | null, veioDe?: string): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  const aBordo = passengerIdsOf(map, vehicleId)
  if (vehicle === null || (tokenId !== null && !aBordo.includes(tokenId))) return map
  if (driverOf(map, vehicleId) === tokenId) return map
  return withVehicle(map, vehicleId, buildVehicle(vehicle.lugares, aBordo, { ...vehicle, motorista: tokenId, motoristaVeioDe: veioDe }))
}

/**
 * PEGAR O VOLANTE DE FORA (V2, 26/12/2026): `tokenId`, que quem chama já pôs em cima do veículo, embarca sem conferir distância
 * nem lugar (quem vem do mapa de dentro já ocupava o dele) e dirige. Já a bordo: só o volante.
 */
export function aBordoNoVolante(map: MapData, vehicleId: string, tokenId: string, veioDe?: string): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  const quem = map.tokens.find((t) => t.id === tokenId)
  if (vehicle === null || quem === undefined || tokenId === vehicleId || vehicleOf(quem) !== null) return map
  const aBordo = passengerIdsOf(map, vehicleId)
  if (aBordo.includes(tokenId)) return comMotorista(map, vehicleId, tokenId, veioDe)
  // Cheio de gente por fora: ela vai na frente da lista, e é o último que embarcou que desce (`buildVehicle` corta nos lugares).
  return withVehicle(leaveVehicle(map, tokenId), vehicleId, buildVehicle(vehicle.lugares, aBordo.length < vehicle.lugares ? [...aBordo, tokenId] : [tokenId, ...aBordo], { ...vehicle, motorista: tokenId, motoristaVeioDe: veioDe }))
}

/**
 * Para onde vai o VEÍCULO quando o motorista `driverId` pede (x, y): o veículo
 * anda o MESMO deslocamento, mantendo o afastamento de todos a bordo
 * (`moveTokenWithVehicle` faz o resto). `null` = a ficha não é motorista de
 * veículo nenhum nesta cena.
 */
export function driveTarget(map: MapData, driverId: string, x: number, y: number): { vehicleId: string; x: number; y: number } | null {
  const driver = map.tokens.find((t) => t.id === driverId)
  const vehicle = vehicleCarrying(map, driverId)
  if (driver === undefined || vehicle === null || driverOf(map, vehicle.id) !== driverId) return null
  // V3: no veículo com corpo quem dirige senta no meio dele, então o lugar que ela pede é o do veículo.
  if (vehicle.corpo !== undefined) return { vehicleId: vehicle.id, x, y }
  return { vehicleId: vehicle.id, x: vehicle.x + (x - driver.x), y: vehicle.y + (y - driver.y) }
}

/**
 * O veículo que a ficha `tokenId` DIRIGE nesta cena (`driverOf`). É ele que
 * atravessa o pino que ela pede, com todos a bordo. `null` = a pé, ou
 * passageira que não dirige.
 */
export function vehicleDrivenBy(map: MapData, tokenId: string): Token | null {
  const vehicle = vehicleCarrying(map, tokenId)
  return vehicle !== null && driverOf(map, vehicle.id) === tokenId ? vehicle : null
}

/**
 * ATALHO NA MESMA CENA: o veículo SALTA para (x, y) levando todos a bordo, cada
 * um no mesmo afastamento. Não confere o trajeto de ninguém: é a passagem que
 * leva (como a travessia entre cenas), não um passo — conferir derrubaria do
 * veículo quem a parede entre os dois pinos "barrasse". Veículo vazio ou ficha
 * comum: só ela anda. O pino preso em quem salta (a porta do navio) salta junto.
 */
export function hopVehicle(map: MapData, vehicleId: string, x: number, y: number): MapData {
  const vehicle = map.tokens.find((t) => t.id === vehicleId)
  if (vehicle === undefined) return map
  const saltam = new Set([vehicleId, ...passengerIdsOf(map, vehicleId)])
  return carryPinsByTokenSteps(moveTokensWithVehicles(map, saltam, x - vehicle.x, y - vehicle.y), map.tokens, saltam)
}

function withVehicle(map: MapData, tokenId: string, vehicle: TokenVehicle): MapData {
  return assentarNoCorpo({ ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, veiculo: vehicle } : t)) }, tokenId)
}

/**
 * O VEÍCULO COM CORPO (V3, 26/12/2026): cada um a bordo no banco dele, com a tocha e o pino presos. Quem dirige fica no meio, e
 * os outros em volta (`assentosDoCorpo`): subir, descer, trocar de motorista e virar arrumam todos. Cesto e navio de disco: o
 * mesmo mapa, cada um onde está.
 */
export function assentarNoCorpo(map: MapData, vehicleId: string): MapData {
  const veiculo = map.tokens.find((t) => t.id === vehicleId)
  if (veiculo === undefined || !temCorpo(veiculo)) return map
  const motorista = driverOf(map, vehicleId)
  const outros = passengerIdsOf(map, vehicleId).filter((id) => id !== motorista)
  const assentos = assentosDoCorpo(veiculo, map.grid, outros.length)
  const lugar = new Map(outros.map((id, i) => [id, assentos[i] ?? veiculo]))
  if (motorista !== null) lugar.set(motorista, veiculo)
  return [...lugar].reduce((atual, [id, { x, y }]) => {
    const antes = atual.tokens.find((t) => t.id === id)
    if (antes === undefined || (antes.x === x && antes.y === y)) return atual
    return carryPinsByTokenSteps(moveTokenCarryingLights(atual, id, x, y), [antes], new Set([id]))
  }, map)
}

/**
 * O passo do veículo com corpo: ele vira para onde anda (`rotacaoNoDestino`), o farol e a porta presos nele giram junto, e quem
 * vai a bordo senta de novo. Ninguém fica para trás: quem confere a parede é o corpo inteiro, antes (`passoDoCorpo`).
 * A tela de quem dirige faz a mesma conta com o carro na mão (`regras/veiculo/naTela.ts`). `rumo`: para onde ele ficou olhando
 * no fim do arrasto dela (`regras/veiculo/trilha.ts`); ausente = o do passo reto.
 */
export function andarComOCorpo(map: MapData, veiculo: Token & FichaComCorpo, x: number, y: number, rumo?: number): MapData {
  // No ar a parede de baixo não o impede de virar.
  const rotation = rumo ?? rotacaoNoDestino(mapaDoPassoDoVeiculo(map, veiculo), veiculo, { x, y })
  const giro = ((rotation - (veiculo.rotation ?? 0)) * Math.PI) / 180
  const [cos, sin] = [Math.cos(giro), Math.sin(giro)]
  const junto = <T extends { x: number; y: number }>(peca: T): T => {
    const dx = peca.x - veiculo.x
    const dy = peca.y - veiculo.y
    return { ...peca, x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos }
  }
  const doVeiculo = (id: string | undefined): boolean => id === veiculo.id
  return assentarNoCorpo(
    {
      ...map,
      tokens: map.tokens.map((t) => (t.id === veiculo.id ? { ...t, x, y, rotation } : t)),
      lights: map.lights.some((l) => doVeiculo(l.attachedTokenId)) ? map.lights.map((l) => (doVeiculo(l.attachedTokenId) ? junto(l) : l)) : map.lights,
      pins: map.pins.some((p) => doVeiculo(p.presoA)) ? map.pins.map((p) => (doVeiculo(p.presoA) ? junto(p) : p)) : map.pins,
    },
    veiculo.id,
  )
}

/** Quem saiu do veículo com corpo abre o banco: os outros se ajeitam. */
const arrumarOsBancos = (map: MapData): MapData => map.tokens.filter((t) => temCorpo(t) && t.veiculo !== undefined).reduce((atual, t) => assentarNoCorpo(atual, t.id), map)

/** PUZZLE DO BARCO: os lugares e as melhorias novas do veículo; quem passou do número de lugares desce, como em `setVehicleSeats`. */
export function comMelhorias(map: MapData, vehicleId: string, lugares: number, melhorias: readonly MelhoriaDoVeiculo[]): MapData {
  const seats = Math.min(VEHICLE_SEATS_MAX, Math.max(VEHICLE_SEATS_MIN, lugares))
  const token = map.tokens.find((t) => t.id === vehicleId)
  const atual = token === undefined ? null : vehicleOf(token)
  return withVehicle(map, vehicleId, buildVehicle(seats, passengerIdsOf(map, vehicleId), { ...atual, melhorias: [...melhorias] }))
}

/** As casas que o veículo dirigido pela ficha soma ao passo dela (vela maior, remos, a velocidade de quem voa); 0 = a pé, passageira ou barco comum. */
export function passoDoVeiculo(map: MapData, tokenId: string): number {
  const veiculo = vehicleDrivenBy(map, tokenId)
  if (veiculo === null) return 0
  const { melhorias = [], voo } = vehicleOf(veiculo) ?? {}
  return melhorias.reduce((soma, { casas = 0 }) => soma + casas, voo?.passo ?? 0)
}

/**
 * Tira a ficha da lista de todo veículo da cena. Ninguém a levava: o MESMO mapa.
 * Se era ela quem dirigia, ver `motoristaQueVale`: com mapa de dentro, o volante fica vago.
 */
export function leaveVehicle(map: MapData, tokenId: string): MapData {
  let changed = false
  const tokens = map.tokens.map((t) => {
    const vehicle = t.veiculo === undefined ? null : vehicleOf(t)
    if (vehicle === null || !(vehicle.passageiros ?? []).includes(tokenId)) return t
    changed = true
    const motorista = vehicle.entrada !== undefined && driverOf(map, t.id) === tokenId ? { motorista: null } : {}
    return { ...t, veiculo: buildVehicle(vehicle.lugares, (vehicle.passageiros ?? []).filter((id) => id !== tokenId), { ...vehicle, ...motorista }) }
  })
  return changed ? arrumarOsBancos({ ...map, tokens }) : map
}

/**
 * Quantas casas LIVRES cabem entre a borda do veículo e a da ficha que
 * embarca: encostada (0) ou com uma casa de folga. Mais longe que isso ela
 * não sobe — o mestre traz a ficha para perto antes, como na mesa.
 */
export const VEHICLE_BOARD_REACH_CELLS = 1
/** Folga, em casas, para ficha solta fora da grade não perder o embarque por um pixel. */
const BOARD_REACH_EPSILON_CELLS = 0.01

/**
 * A ficha `token` está perto do veículo `vehicle` para embarcar: no mesmo
 * piso e com no máximo `VEHICLE_BOARD_REACH_CELLS` casas entre as bordas das
 * duas (distância de xadrez, a diagonal conta como do lado). Os tamanhos
 * contam: num bote de 2 casas a folga começa na borda dele, não no centro.
 */
export function isNearVehicle(map: Pick<MapData, 'grid'>, vehicle: Token, token: Token): boolean {
  if (pisoDe(vehicle) !== pisoDe(token)) return false
  if (temCorpo(vehicle)) return casasAteOCorpo(vehicle, map.grid, token) - tokenSizeInSquares(token) / 2 <= VEHICLE_BOARD_REACH_CELLS + BOARD_REACH_EPSILON_CELLS
  const centers = Math.max(Math.abs(token.x - vehicle.x), Math.abs(token.y - vehicle.y)) / map.grid
  const gap = centers - (tokenSizeInSquares(vehicle) + tokenSizeInSquares(token)) / 2
  return gap <= VEHICLE_BOARD_REACH_CELLS + BOARD_REACH_EPSILON_CELLS
}

/** A ficha alcança o veículo para subir: encostada nele, no chão; no ar, pela escada de corda ou pela torre de atracar (`regras/veiculo/embarque.ts`). */
export function alcancaOEmbarque(map: Pick<MapData, 'grid' | 'props'>, vehicle: Token, token: Token): boolean {
  return estaNoAr(vehicle) ? porOndeEmbarca(map, vehicle, token) !== null : isNearVehicle(map, vehicle, token)
}

/** Por que o embarque não aconteceu. */
export type BoardRefusal = 'cheio' | 'longe' | 'sem-veiculo' | 'sem-ficha' | 'propria' | 'e-veiculo'

export type BoardResult = { ok: true; map: MapData } | { ok: false; motivo: BoardRefusal }

/**
 * Põe a ficha `tokenId` a bordo do veículo `vehicleId`. Recusa com o motivo,
 * sem mexer no mapa: veículo cheio, ficha longe do veículo (`alcancaOEmbarque`),
 * ficha que não é veículo, a própria ficha, outro veículo, ficha que não está
 * na cena. Quem já está a bordo: o mesmo mapa, mesmo longe (mapa de arquivo).
 * Quem estava noutro veículo desce dele antes (um lugar por ficha).
 */
export function boardVehicle(map: MapData, vehicleId: string, tokenId: string): BoardResult {
  const vehicleToken = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = vehicleToken === undefined ? null : vehicleOf(vehicleToken)
  if (vehicleToken === undefined || vehicle === null) return { ok: false, motivo: 'sem-veiculo' }
  if (tokenId === vehicleId) return { ok: false, motivo: 'propria' }
  const passenger = map.tokens.find((t) => t.id === tokenId)
  if (passenger === undefined) return { ok: false, motivo: 'sem-ficha' }
  if (vehicleOf(passenger) !== null) return { ok: false, motivo: 'e-veiculo' }
  const aboard = passengerIdsOf(map, vehicleId)
  if (aboard.includes(tokenId)) return { ok: true, map }
  if (!alcancaOEmbarque(map, vehicleToken, passenger)) return { ok: false, motivo: 'longe' }
  if (aboard.length >= vehicle.lugares) return { ok: false, motivo: 'cheio' }
  return { ok: true, map: withVehicle(leaveVehicle(map, tokenId), vehicleId, buildVehicle(vehicle.lugares, [...aboard, tokenId], vehicle)) }
}

/**
 * Liga o veículo com `lugares` (levado para a faixa), troca os lugares, ou
 * desliga com `null` — quem estava a bordo fica onde está, a pé. Baixar os
 * lugares abaixo de quem está a bordo desce os últimos que embarcaram. A
 * ficha que estava a bordo de outro veículo desce antes de virar veículo.
 */
export function setVehicleSeats(map: MapData, tokenId: string, lugares: number | null): MapData {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined) return map
  if (lugares === null) {
    if (!('veiculo' in token)) return map
    return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? withoutVehicleField(t) : t)) }
  }
  const seats = Math.min(VEHICLE_SEATS_MAX, Math.max(VEHICLE_SEATS_MIN, Math.round(lugares)))
  const current = vehicleOf(token) === null ? [] : passengerIdsOf(map, tokenId)
  return withVehicle(leaveVehicle(map, tokenId), tokenId, buildVehicle(seats, current, vehicleOf(token) ?? {}))
}

/** O veículo com a porta do mapa de dentro (`entrada` = id do pino preso); `null` tira. Ficha comum: o mesmo mapa. */
export function comEntrada(map: MapData, vehicleId: string, entrada: string | null): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  if (vehicle === null || vehicle.entrada === (entrada ?? undefined)) return map
  const { entrada: _antes, ...resto } = vehicle
  return withVehicle(map, vehicleId, entrada === null ? resto : { ...resto, entrada })
}

/** "Só anda na água" (`regras/veiculo/naAgua.ts`). Desligado, a chave sai. */
export function comSoNaAgua(map: MapData, vehicleId: string, preso: boolean): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  if (vehicle === null || (vehicle.soNaAgua === true) === preso) return map
  const { soNaAgua: _antes, ...resto } = vehicle
  return withVehicle(map, vehicleId, preso ? { ...resto, soNaAgua: true } : resto)
}

/** A viagem do mapa de dentro (`regras/veiculo/viagem.ts`): o que voltou à fábrica sai do arquivo. */
export function comViagem(map: MapData, vehicleId: string, mudanca: Partial<EscolhasDaViagem>): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  if (vehicle === null) return map
  const { viagem: antes, ...resto } = vehicle
  const viagem = comMudancaNaViagem(antes, mudanca)
  if (JSON.stringify(viagem) === JSON.stringify(antes)) return map
  return withVehicle(map, vehicleId, viagem === undefined ? resto : { ...resto, viagem })
}

/** O que o cartão muda no voo: cada campo é trocado inteiro. */
export type MudancaNoVoo = Pick<VooDoVeiculo, 'passo' | 'queda' | 'guindaste'> & { soOMestre?: boolean }

/** O voo do veículo (as casas a mais por passo, quem muda a altura e o resto do cartão): o que voltou à fábrica sai do arquivo. */
export function comVoo(map: MapData, vehicleId: string, mudanca: MudancaNoVoo): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  if (vehicle === null) return map
  const { voo: antes, ...resto } = vehicle
  const voo = lerVoo({ ...antes, ...mudanca })
  if (JSON.stringify(voo) === JSON.stringify(lerVoo(antes))) return map
  return withVehicle(map, vehicleId, voo === undefined ? resto : { ...resto, voo })
}

/** "Contar a tripulação": os NPCs dentro também ocupam lugar. Desligado, a chave sai. */
export function comTripulacaoContada(map: MapData, vehicleId: string, conta: boolean): MapData {
  const token = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = token === undefined ? null : vehicleOf(token)
  if (vehicle === null || (vehicle.contaTripulacao === true) === conta) return map
  const { contaTripulacao: _antes, ...resto } = vehicle
  return withVehicle(map, vehicleId, conta ? { ...resto, contaTripulacao: true } : resto)
}

/** A ficha sem o campo `veiculo` (sem deixar a chave com `undefined` no JSON). */
export function withoutVehicleField(token: Token): Token {
  if (!('veiculo' in token)) return token
  const { veiculo: _veiculo, ...rest } = token
  return rest
}

/**
 * O passageiro `rider` consegue andar (dx, dy) junto com o veículo em `map`
 * (o mapa ANTES do passo)? A mesma regra da ficha levada (`followStep`, que é
 * a do passo do jogador sem posse, vez nem ocupação): parede, porta fechada ou
 * secreta, fora do chão e fora do mapa barram. PISOS: só a planta do piso
 * dele (`mapaDoPiso`). Validar só o passo do veículo deixava quem vai a bordo
 * atravessar a parede do corredor e enxergar de dentro de uma sala que
 * ninguém alcançou — ou pousar numa sala secreta.
 */
function riderFollows(map: MapData, rider: Token, dx: number, dy: number): boolean {
  const stepped = followStep(mapaDoPiso(map, pisoDe(rider)), rider, dx, dy)
  return stepped.x === rider.x + dx && stepped.y === rider.y + dy
}

/**
 * Põe a ficha em (x, y) com a regra do veículo: o VEÍCULO leva quem está a
 * bordo (e as tochas presas neles) pelo mesmo deslocamento — quem a parede
 * barra (`riderFollows`) fica onde está e desce; o PASSAGEIRO que anda
 * sozinho desce. Ficha comum: só ela e a tocha dela, como sempre. `rumo` só vale para o veículo com corpo (`andarComOCorpo`).
 */
export function moveTokenWithVehicle(map: MapData, tokenId: string, x: number, y: number, rumo?: number): MapData {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined) return map
  if (temCorpo(token)) return token.x === x && token.y === y && (rumo === undefined || rumo === token.rotation) ? map : andarComOCorpo(map, token, x, y, rumo)
  const aboard = vehicleOf(token) === null ? [] : passengerIdsOf(map, tokenId)
  if (aboard.length === 0) {
    const moved = moveTokenCarryingLights(map, tokenId, x, y)
    return token.x === x && token.y === y ? moved : leaveVehicle(moved, tokenId)
  }
  const dx = x - token.x
  const dy = y - token.y
  const moving = withRiders(map, new Set([tokenId]), dx, dy)
  const next: MapData = {
    ...map,
    tokens: map.tokens.map((t) => {
      if (t.id === tokenId) return { ...t, x, y }
      return moving.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t
    }),
    lights: carryAttachedLights(map.lights, moving, dx, dy),
  }
  return leaveVehiclesLeftBehind(map, next, moving)
}

/**
 * Anda o GRUPO de fichas `tokenIds` por (dx, dy) com a regra do veículo — o
 * caminho das setas e do arrasto da seleção (`lib/areaSelection.ts`), que
 * mexem em várias fichas de uma vez. O veículo do grupo leva quem está a
 * bordo, esteja ou não no grupo, e cada um anda UMA vez; o passageiro que anda
 * sem o seu veículo desce dele. As tochas presas em quem andou vão junto,
 * menos as de `skipLights` (já movidas pela seleção).
 */
export function moveTokensWithVehicles(
  map: MapData,
  tokenIds: ReadonlySet<string>,
  dx: number,
  dy: number,
  skipLights?: ReadonlySet<string>,
): MapData {
  if (dx === 0 && dy === 0) return map
  const moving = withRiders(map, tokenIds, dx, dy)
  if (moving.size === 0) return map
  const next: MapData = {
    ...map,
    tokens: map.tokens.map((t) => (moving.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t)),
    lights: carryAttachedLights(map.lights, moving, dx, dy, skipLights),
  }
  return leaveVehiclesLeftBehind(map, next, moving)
}

/**
 * O grupo que anda (dx, dy) junto em `map` (o mapa ANTES do passo): as fichas
 * `tokenIds` que existem na cena e quem está a bordo de cada veículo entre
 * elas. O passageiro que também está em `tokenIds` anda (quem o mandou foi o
 * mestre); o que só vai a bordo anda se o trajeto DELE é livre
 * (`riderFollows`) — barrado, fica de fora e desce (`leaveVehiclesLeftBehind`).
 */
export function withRiders(map: MapData, tokenIds: ReadonlySet<string>, dx: number, dy: number): Set<string> {
  const moving = new Set<string>()
  const still = dx === 0 && dy === 0
  for (const token of map.tokens) {
    if (!tokenIds.has(token.id)) continue
    moving.add(token.id)
    for (const rider of passengersOf(map, token.id)) {
      // Sentado no veículo com corpo ele vai sempre: quem confere a parede é o corpo inteiro.
      if (still || tokenIds.has(rider.id) || temCorpo(token) || riderFollows(map, rider, dx, dy)) moving.add(rider.id)
    }
  }
  return moving
}

/**
 * Depois que o grupo `moving` andou (`before` é o mapa de ANTES do passo):
 * desce do veículo o passageiro que andou sem ele, e o que ficou para trás
 * quando o veículo andou (a parede o barrou). Ninguém desceu: `next`.
 */
export function leaveVehiclesLeftBehind(before: MapData, next: MapData, moving: ReadonlySet<string>): MapData {
  let result = next
  for (const id of moving) {
    const carrier = vehicleCarrying(before, id)
    if (carrier !== null && !moving.has(carrier.id)) result = leaveVehicle(result, id)
    for (const rider of passengerIdsOf(before, id)) {
      if (!moving.has(rider)) result = leaveVehicle(result, rider)
    }
  }
  return result
}

/** Uma ficha da cena como o painel do veículo a mostra. */
export interface VehicleSeatOption {
  id: string
  nome: string
  aBordo: boolean
  /** Dá para marcar ou desmarcar: quem está a bordo sempre; quem está fora, só perto do veículo e com lugar livre. */
  disponivel: boolean
  /** Fora do veículo e longe dele (`alcancaOEmbarque`): o painel diz por que não sobe. */
  longe: boolean
}

/**
 * As fichas do painel do veículo: as da cena, na ordem do mapa, menos o
 * próprio veículo e os outros veículos (não embarcam).
 */
export function vehicleSeatOptions(map: MapData, vehicleId: string): VehicleSeatOption[] {
  const vehicleToken = map.tokens.find((t) => t.id === vehicleId)
  const vehicle = vehicleToken === undefined ? null : vehicleOf(vehicleToken)
  if (vehicleToken === undefined || vehicle === null) return []
  const aboard = passengerIdsOf(map, vehicleId)
  const cheio = aboard.length >= vehicle.lugares
  return map.tokens
    .filter((t) => t.id !== vehicleId && vehicleOf(t) === null)
    .map((t) => {
      const aBordo = aboard.includes(t.id)
      const longe = !aBordo && !alcancaOEmbarque(map, vehicleToken, t)
      return { id: t.id, nome: t.name.trim() === '' ? 'Ficha sem nome' : t.name, aBordo, disponivel: aBordo || (!cheio && !longe), longe }
    })
}
