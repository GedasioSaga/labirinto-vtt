/**
 * ONDE A CAVERNA PRONTA NASCE: no meio do mapa, se ele a comporta; onde o mestre pôs menos coisa, se já há alguma; e, sem lugar para ela, o
 * mapa cresce. Cresce só para a direita e para baixo: nada do que está posto sai do lugar. Pura.
 */
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import type { MapData } from '../../../types/map'
import type { Ponto } from '../../cidade/contas'
import { CELULAS, medidaDaMalha } from '../malha'
import { reservasDoMapa } from '../reservas'
import { ladosDaPronta } from './escolhas'

export interface LugarDaPronta {
  readonly canto: Ponto
  /** O tamanho do mapa com ela, em quadrados. */
  readonly largura: number
  readonly altura: number
}

/** O que a conta da pronta lê do mapa: mudou um destes no meio, ela recomeça. As fichas ficam de fora: elas andam o tempo todo. */
export const oQueAContaLe: readonly (keyof MapData)[] = ['width', 'height', 'grid', 'walls', 'regions', 'floor', 'aguas', 'cavernas', 'props', 'pins', 'stairs', 'drawings', 'cidade', 'abismos', 'penhascos', 'trilhos', 'pocas']

/** O que o clique vai fazer com o tamanho do mapa. */
export function oQueVaiAcontecer({ width, height }: MapData, lugar: LugarDaPronta | null): string {
  if (lugar === null) return 'Não há lugar para ela: o mapa já está no maior tamanho.'
  const { largura, altura } = lugar
  return largura === width && altura === height ? `O mapa continua com ${width} x ${height} quadrados.` : `O mapa vai de ${width} x ${height} para ${largura} x ${altura} quadrados.`
}

/** Com mais que isto do lugar ocupado, sobra pouco para cavar: melhor o mapa crescer. */
const OCUPADO_DEMAIS = 0.3

/** `map` sem a caverna que vai sair. `null` = nem o maior mapa a comporta. */
export function lugarDaPronta(map: MapData, piso: number, tamanho: number): LugarDaPronta | null {
  const { w, h } = ladosDaPronta(tamanho)
  const [largura, altura] = [Math.max(map.width, w), Math.max(map.height, h)]
  if (largura > MAP_SIDE_MAX || altura > MAP_SIDE_MAX) return null
  const medida = medidaDaMalha(map, map.grid)
  const reservas = reservasDoMapa(map, piso, map.grid, medida)
  const ocupado = ([x, y]: Ponto): number => {
    let n = 0
    for (let j = y * CELULAS; j < Math.min(medida.A, (y + h) * CELULAS); j += 1) for (let i = x * CELULAS; i < Math.min(medida.L, (x + w) * CELULAS); i += 1) if (reservas[j * medida.L + i] !== 0) n += 1
    return n / (w * h * CELULAS * CELULAS)
  }
  const [sobraX, sobraY] = [largura - w, altura - h]
  // O meio vem primeiro: em empate, fica ele.
  const cantos = [0.5, 0, 1].flatMap((v) => [0.5, 0, 1].map((u): Ponto => [Math.floor(sobraX * u), Math.floor(sobraY * v)]))
  let melhor = { canto: cantos[0], n: Infinity }
  for (const canto of cantos) {
    const n = ocupado(canto)
    if (n < melhor.n) melhor = { canto, n }
  }
  if (melhor.n <= OCUPADO_DEMAIS) return { canto: melhor.canto, largura, altura }
  if (map.width + w <= MAP_SIDE_MAX) return { canto: [map.width, 0], largura: map.width + w, altura }
  if (map.height + h <= MAP_SIDE_MAX) return { canto: [0, map.height], largura, altura: map.height + h }
  return { canto: melhor.canto, largura, altura }
}
