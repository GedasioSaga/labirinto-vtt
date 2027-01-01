/**
 * A LOJA NA PORTA DA CASA: o ponto do mapa em que se compra. A casa guarda qual é o dela (`Casa.ponto`), e ele anda e gira com a casa. Sem
 * ponto guardado, vale o de loja que o mestre pôs encostado na parede. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Pin } from '../../types/map'
import { comprimento, type Ponto } from '../cidade/contas'
import { ehLoja } from '../loja/regrasDoPino'
import type { Casa } from './tipos'

/** Da parede até o ponto que já é a loja desta casa, e da parede da frente até o que nasce: em casas do mapa. */
const [ENCOSTADO, DIANTE] = [1, 0.75]
type NoMapa = Pick<MapData, 'cidade' | 'grid'>
const gradeDe = ({ cidade, grid }: NoMapa): number => cidade?.grade ?? grid

/** O ponto visto da casa: de lado, e da porta para a frente. Em quadrados da cidade. */
function daPorta({ x, y, giro, d }: Casa, [px, py]: Ponto): Ponto {
  const [co, si, dx, dy] = [Math.cos(giro), Math.sin(giro), px - x, py - y]
  return [dx * co + dy * si, dy * co - dx * si - d / 2]
}
function noMapa({ x, y, giro, d }: Casa, [lado, frente]: Ponto): Ponto {
  const [co, si, longe] = [Math.cos(giro), Math.sin(giro), frente + d / 2]
  return [x + lado * co - longe * si, y + lado * si + longe * co]
}
/** Quanto o ponto está longe da parede da casa; 0 = dentro dela. Em quadrados da cidade. */
function longeDaCasa(casa: Casa, ponto: Ponto): number {
  const [lado, frente] = daPorta(casa, ponto)
  return comprimento(Math.max(0, Math.abs(lado) - casa.w / 2), Math.max(0, Math.abs(frente + casa.d / 2) - casa.d / 2))
}
const longeDoPino = (map: NoMapa, casa: Casa, { x, y }: Pin): number => longeDaCasa(casa, [x / gradeDe(map), y / gradeDe(map)])
const estaEncostado = (map: NoMapa, casa: Casa, pin: Pin): boolean => pisoDe(pin) === 0 && longeDoPino(map, casa, pin) * gradeDe(map) <= ENCOSTADO * map.grid

/** O ponto de loja desta casa: o dela ou, sem ele, o encostado mais perto. `null` = ainda não há. */
export function lojaDaPorta(map: Pick<MapData, 'cidade' | 'grid' | 'pins'>, casa: Casa): Pin | null {
  const lojas = map.pins.filter(ehLoja)
  const dela = lojas.find((p) => p.id === casa.ponto)
  if (dela !== undefined) return dela
  return lojas.filter((p) => estaEncostado(map, casa, p)).sort((a, b) => longeDoPino(map, casa, a) - longeDoPino(map, casa, b)).at(0) ?? null
}
/** Onde nasce a loja de uma casa: diante da porta. Em pontos do mapa. */
export function dianteDaPorta(map: NoMapa, casa: Casa): { readonly x: number; readonly y: number } {
  const grade = gradeDe(map)
  const [x, y] = noMapa(casa, [0, (DIANTE * map.grid) / grade])
  return { x: x * grade, y: y * grade }
}

const comPonto = (map: Pick<MapData, 'cidade'>): ReadonlyMap<string, Casa> => new Map((map.cidade?.construtor?.dados.tabelas.casas ?? []).flatMap((c) => (c.ponto === undefined ? [] : [[c.ponto, c] as const]))) // as const: o par vira entrada do Map
/** O mapa com a loja de cada casa que andou, girou ou cresceu no mesmo lugar da porta dela. A que o mestre levou para longe da casa fica onde ele pôs. */
export function comAsLojasNaPorta(antes: MapData, depois: MapData): MapData {
  const agora = comPonto(depois)
  if (agora.size === 0) return depois
  const eram = comPonto(antes)
  const grade = gradeDe(depois)
  let mudou = false
  const pins = depois.pins.map((pin) => {
    const [era, casa] = [eram.get(pin.id), agora.get(pin.id)]
    if (era === undefined || casa === undefined || !estaEncostado(antes, era, pin)) return pin
    if (era.x === casa.x && era.y === casa.y && era.giro === casa.giro && era.d === casa.d) return pin
    const [x, y] = noMapa(casa, daPorta(era, [pin.x / grade, pin.y / grade]))
    mudou = true
    return { ...pin, x: x * grade, y: y * grade }
  })
  return mudou ? { ...depois, pins } : depois
}
