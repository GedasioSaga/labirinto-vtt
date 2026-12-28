import type { MapData, Region, RegionPoint } from '../../types/map'
import type { RetanguloGirado } from '../posicaoValida'
import { distanciaAoSegmento, noPoligono } from './gradeDaSala'

/*
 * AS JANELAS LIVRES (27/12/2026, a casa com as paredes do dono): a casa da frente de cada janela do cômodo fica sem móvel,
 * como a frente da porta. Só quando o pedido manda (`PedidoDoInterior.janelasLivres`): o Mobiliar de sempre encosta o
 * armário e a cama embaixo da janela. O tapete pode ir ali, como embaixo de quem está de pé. Pura.
 */

/** A janela é deste cômodo se as pontas dela ficam a até isto da borda, em casas. */
const PERTO_DA_BORDA = 0.3
/** Quanto fica livre na frente da janela, em casas. */
const FRENTE = 1

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

/** A faixa na frente de cada janela da borda da sala, do lado de dentro. */
export function frentesDasJanelas(map: Pick<MapData, 'walls' | 'grid'>, sala: Region): RetanguloGirado[] {
  const naBorda = (p: RegionPoint): boolean => sala.points.some((a, i) => distanciaAoSegmento(p, a, sala.points[(i + 1) % sala.points.length]) <= PERTO_DA_BORDA * map.grid)
  return map.walls.flatMap((w) => {
    if (w.janela !== true || w.door !== null || pisoDe(w) !== pisoDe(sala)) return []
    const largura = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (largura === 0 || !naBorda({ x: w.x1, y: w.y1 }) || !naBorda({ x: w.x2, y: w.y2 })) return []
    const [nx, ny] = [-(w.y2 - w.y1) / largura, (w.x2 - w.x1) / largura]
    const meio = (sinal: number): RegionPoint => ({ x: (w.x1 + w.x2) / 2 + (nx * sinal * FRENTE * map.grid) / 2, y: (w.y1 + w.y2) / 2 + (ny * sinal * FRENTE * map.grid) / 2 })
    const dentro = [meio(1), meio(-1)].find((p) => noPoligono(p, sala.points, 0))
    if (dentro === undefined) return []
    return [{ ...dentro, largura, altura: FRENTE * map.grid, giro: (Math.atan2(w.y2 - w.y1, w.x2 - w.x1) * 180) / Math.PI }]
  })
}
