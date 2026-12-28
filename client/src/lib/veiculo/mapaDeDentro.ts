import type { MapData, Pin, Token } from '../../types/map'
import { buildPin } from '../mapFactory'
import { leadsTo, travelExitsOf } from '../pinTravel'
import { comPiso, pisoDe } from '../pisos'
import { tokenSizeInSquares } from '../tokenSize'
import { comEntrada, vehicleOf } from '../vehicle'

/**
 * O MAPA DE DENTRO DO VEÍCULO (veículos, V1, 26/12/2026), puro. O veículo guarda só o id da porta (`veiculo.entrada`): um
 * pino de viagem preso a ele, que anda com ele e atravessa com ele (`pinosQueViajam.ts`). A cena de dentro é a do par desse
 * pino, descoberta aqui a cada pergunta e nunca gravada uma segunda vez: por isso nunca fica velha.
 */

/** Uma cena da aventura, como estas contas a leem: o editor e a sessão a têm. */
export interface CenaDaAventura {
  sceneId: string | null
  map: MapData
}

/** O pino é a porta do veículo `token`: o que a `entrada` diz, ainda preso a ele e ainda de viagem. */
function ehAPorta(pin: Pin, token: Token): boolean {
  return pin.kind === 'viagem' && pin.presoA === token.id && vehicleOf(token)?.entrada === pin.id
}

/** A porta do veículo nesta cena; `null` = ficha comum, sem mapa de dentro, ou a porta foi apagada. */
export function portaDoVeiculo(map: MapData, token: Token): Pin | null {
  if (token.veiculo?.entrada === undefined) return null
  return map.pins.find((pin) => ehAPorta(pin, token)) ?? null
}

/** O veículo de que `pin` é a porta; `null` = pino comum. */
export function veiculoDaPorta(map: MapData, pin: Pin): Token | null {
  if (pin.presoA === undefined || pin.kind !== 'viagem') return null
  const token = map.tokens.find((t) => t.id === pin.presoA)
  return token !== undefined && ehAPorta(pin, token) ? token : null
}

/** A cena de dentro e a porta vista de lá. */
export interface MapaDeDentro<C extends CenaDaAventura = CenaDaAventura> {
  cena: C & { sceneId: string }
  /** O pino de fora, preso ao veículo. */
  porta: Pin
  /** O pino de dentro, por onde se sai. */
  saida: Pin
}

/** O mapa de dentro do veículo `token`, que está em `sceneId`. `null` = não tem, ou a porta não leva a lugar nenhum. */
export function mapaDeDentro<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, token: Token): MapaDeDentro<C> | null {
  const daqui = cenas.find((c) => c.sceneId === sceneId)
  const porta = daqui === undefined ? null : portaDoVeiculo(daqui.map, token)
  if (porta === null || sceneId === null) return null
  for (const { destino } of travelExitsOf(porta)) {
    // O par na mesma cena é um atalho, não um mapa de dentro.
    if (destino.sceneId === sceneId) continue
    const cena = cenas.find((c) => c.sceneId === destino.sceneId)
    const saida = cena?.map.pins.find((p) => p.id === destino.pinId)
    if (cena !== undefined && saida !== undefined && leadsTo(saida, { sceneId, pinId: porta.id })) return { cena: { ...cena, sceneId: destino.sceneId }, porta, saida }
  }
  return null
}

/** As cenas que se alcançam de `inicio` pelos pinos de viagem, sem passar pelos pinos de `fechados` nem entrar em `fora`. */
function alcancadas(cenas: readonly CenaDaAventura[], inicio: string, fechados: ReadonlySet<Pin>, fora: ReadonlySet<string>): Set<string> {
  const vistas = new Set([inicio])
  const fila = [inicio]
  for (let id = fila.pop(); id !== undefined; id = fila.pop()) {
    for (const pin of cenas.find((c) => c.sceneId === id)?.map.pins ?? []) {
      if (fechados.has(pin)) continue
      for (const { destino } of travelExitsOf(pin)) {
        if (vistas.has(destino.sceneId) || fora.has(destino.sceneId)) continue
        vistas.add(destino.sceneId)
        fila.push(destino.sceneId)
      }
    }
  }
  return vistas
}

/**
 * TODAS as cenas de dentro do veículo: a do par da porta e as que se alcançam dela sem sair dele (o porão, a cabine).
 * "Sem sair" = sem passar pela porta e sem entrar numa cena que também se alcança por fora, partindo de onde o veículo está.
 * Vazio = sem mapa de dentro.
 */
export function cenasDeDentro(cenas: readonly CenaDaAventura[], sceneId: string | null, token: Token): ReadonlySet<string> {
  const dentro = mapaDeDentro(cenas, sceneId, token)
  if (dentro === null || sceneId === null) return new Set()
  const porta = new Set([dentro.porta, dentro.saida])
  const conves = dentro.cena.sceneId
  const deFora = alcancadas(cenas, sceneId, porta, new Set([conves]))
  return alcancadas(cenas, conves, porta, deFora)
}

/** Um veículo e a cena em que ele está. */
export interface VeiculoNaCena<C extends CenaDaAventura = CenaDaAventura> {
  cena: C
  token: Token
}

/** Os veículos com porta, em todas as cenas: quase sempre nenhum. */
export function veiculosComPorta<C extends CenaDaAventura>(cenas: readonly C[]): VeiculoNaCena<C>[] {
  return cenas.flatMap((cena) => cena.map.tokens.filter((t) => t.veiculo?.entrada !== undefined).map((token) => ({ cena, token })))
}

/** Quem está dentro do veículo, com a cena de cada um, na ordem das cenas. Os veículos de dentro (o bote no convés) não contam. */
export function fichasDentro<C extends CenaDaAventura>(cenas: readonly C[], sceneId: string | null, token: Token): { token: Token; cena: C }[] {
  const dentro = cenasDeDentro(cenas, sceneId, token)
  if (dentro.size === 0) return []
  return cenas.flatMap((cena) => (cena.sceneId !== null && dentro.has(cena.sceneId) ? cena.map.tokens.filter((t) => vehicleOf(t) === null).map((t) => ({ token: t, cena })) : []))
}

/**
 * As fichas que perderiam a saída com a cena `sceneId` apagada: as de dentro dos veículos e dos metrôs que estão nela, e as de todo o
 * interior de que ela é a entrada (o porão, com o convés apagado). É o que segura o "Apagar cena", junto com as da própria cena.
 */
export function fichasPresasACena(cenas: readonly CenaDaAventura[], sceneId: string): ReadonlySet<string> {
  const presas = new Set<string>()
  for (const { cena, token } of veiculosComPorta(cenas)) {
    const dentro = cenasDeDentro(cenas, cena.sceneId, token)
    if (cena.sceneId !== sceneId && mapaDeDentro(cenas, cena.sceneId, token)?.cena.sceneId !== sceneId) continue
    for (const outra of cenas) if (outra.sceneId !== null && dentro.has(outra.sceneId)) for (const t of outra.map.tokens) presas.add(t.id)
  }
  // O METRÔ com mapa de dentro: não há pino, e quem diz onde é o lado de dentro é o trem.
  for (const { dentro } of cenas.find((c) => c.sceneId === sceneId)?.map.trens ?? []) {
    if (dentro !== undefined) for (const t of cenas.find((c) => c.sceneId === dentro)?.map.tokens ?? []) presas.add(t.id)
  }
  return presas
}

/** Parte do raio da ficha em que a porta nasce: em cima da borda do disco, embaixo e à direita. */
const LUGAR_DA_PORTA = 0.7

/** O texto da porta de fora e o da de dentro, no cartão do jogador. */
export const NOME_DA_ENTRADA = 'Entrada'
export const NOME_DA_SAIDA = 'Saída'

/** A porta nova do veículo: um pino de viagem livre, preso nele, na borda da ficha, já ligado ao par de dentro. */
export function portaNova(map: Pick<MapData, 'grid'>, token: Token, id: string, destino: { sceneId: string; pinId: string }): Pin {
  const raio = (tokenSizeInSquares(token) * map.grid) / 2
  const onde = { x: token.x + raio * LUGAR_DA_PORTA, y: token.y + raio * LUGAR_DA_PORTA }
  return comPiso({ ...buildPin(id, onde, 'viagem'), description: NOME_DA_ENTRADA, passagem: 'livre', presoA: token.id, destino }, pisoDe(token))
}

/**
 * O mapa com a porta no veículo. Serve para TODO passo do desfazer da cena, porque criar o mapa de dentro não é um passo do
 * Ctrl+Z: em cada passo a porta fica ao lado de onde o veículo estava nele. No passo em que ele ainda não existia (ou não era
 * veículo), entra como está agora: tirado por um Ctrl+Z, ele deixaria a cena de dentro sem saída.
 */
export function comAPortaNoVeiculo(map: MapData, agora: Token, porta: Pin): MapData {
  const la = map.tokens.find((t) => t.id === agora.id)
  const veiculo = la === undefined || vehicleOf(la) === null ? agora : la
  const tokens = la === undefined ? [...map.tokens, veiculo] : map.tokens.map((t) => (t.id === agora.id ? veiculo : t))
  const noLugar = comPiso({ ...porta, x: porta.x + veiculo.x - agora.x, y: porta.y + veiculo.y - agora.y }, pisoDe(veiculo))
  return comEntrada({ ...map, tokens, pins: [...map.pins.filter((p) => p.id !== porta.id), noLugar] }, agora.id, porta.id)
}
