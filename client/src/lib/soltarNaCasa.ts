import type { Point } from '../pixi/world'
import type { MapData, Token } from '../types/map'
import { comAsCasasDeParede, type MapaComCasas } from '../regras/cidade/paredes'
import { paredesComVaoDasPortas } from '../regras/vaoDaPorta'
import { isTokenPathClear } from './collision'
import { pisoDe } from './pisoDaEntidade'

/**
 * SOLTAR O ITEM NUMA CASA (inventário no painel, pedido do dono de 04/12/2026, "Onde soltar, perto"):
 * o jogador arrasta o item da grade e solta no mapa; ele cai na casa onde soltou, se ela for a da
 * própria ficha ou uma das 8 vizinhas. A mesma régua na tela (as casas acesas durante o arrasto) e no
 * host, que confere de novo com o mapa inteiro (`mochila.soltar`, net/protocoloDaMochila.ts).
 */

/** Uma casa da grade quadrada: coluna e linha, a partir de 0. */
export interface CasaDoMapa {
  col: number
  row: number
}

/** Até quantas casas da borda da ficha dá para soltar: 1 (as 8 vizinhas e a da própria ficha). */
export const CASAS_PARA_SOLTAR = 1

/** O aviso de quem soltou longe: a tela mostra e o host responde o mesmo. */
export const SOLTE_PERTO = 'Solte perto da sua ficha.'

/** Folga do arredondamento: a borda da ficha em cima da linha da grade não invade a casa do lado. */
const FOLGA = 1e-6

type FichaQueSolta = Pick<Token, 'x' | 'y' | 'size' | 'piso'>
type MapaDoSoltar = Pick<MapData, 'width' | 'height' | 'grid' | 'walls'> & MapaComCasas

/** O meio da casa, em px do mundo: onde o item cai. */
export function centroDaCasaDoMapa(casa: CasaDoMapa, grid: number): Point {
  return { x: (casa.col + 0.5) * grid, y: (casa.row + 0.5) * grid }
}

/** A casa que contém o ponto do mundo. */
export function casaDoPontoDoMapa(ponto: Point, grid: number): CasaDoMapa {
  return { col: Math.floor(ponto.x / grid), row: Math.floor(ponto.y / grid) }
}

/** As casas que o corpo da ficha cobre (a de tamanho 2 cobre 4), como faixa de colunas e de linhas. */
function casasDaFicha(ficha: FichaQueSolta, grid: number): { col0: number; col1: number; row0: number; row1: number } {
  const raio = (grid / 2) * Math.max(1, ficha.size)
  return {
    col0: Math.floor((ficha.x - raio) / grid + FOLGA),
    col1: Math.ceil((ficha.x + raio) / grid - FOLGA) - 1,
    row0: Math.floor((ficha.y - raio) / grid + FOLGA),
    row1: Math.ceil((ficha.y + raio) / grid - FOLGA) - 1,
  }
}

/** A casa é da ficha ou encosta nela (até `CASAS_PARA_SOLTAR`, contando a diagonal). */
export function casaPertoDaFicha(ficha: FichaQueSolta, casa: CasaDoMapa, grid: number): boolean {
  const { col0, col1, row0, row1 } = casasDaFicha(ficha, grid)
  const dc = casa.col < col0 ? col0 - casa.col : casa.col > col1 ? casa.col - col1 : 0
  const dr = casa.row < row0 ? row0 - casa.row : casa.row > row1 ? casa.row - row1 : 0
  return Math.max(dc, dr) <= CASAS_PARA_SOLTAR
}

/**
 * Por que o item NÃO pode cair nesta casa, ou `null` quando pode: dentro do mapa, perto da ficha, e
 * sem parede que barra (nem porta fechada) entre o meio da ficha e o meio da casa — o item não
 * atravessa parede, como a ficha não atravessa.
 */
export function motivoParaNaoSoltar(map: MapaDoSoltar, ficha: FichaQueSolta, casa: CasaDoMapa): string | null {
  const { col, row } = casa
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= map.width || row >= map.height) return 'Essa casa fica fora do mapa.'
  if (!casaPertoDaFicha(ficha, casa, map.grid)) return SOLTE_PERTO
  if (!isTokenPathClear({ x: ficha.x, y: ficha.y }, centroDaCasaDoMapa(casa, map.grid), comAsCasasDeParede(paredesComVaoDasPortas(map.walls), map, pisoDe(ficha), ficha), map.grid)) return 'Tem uma parede no caminho.'
  return null
}

/** As casas onde o item pode cair agora: as que a tela acende durante o arrasto. */
export function casasParaSoltar(map: MapaDoSoltar, ficha: FichaQueSolta): CasaDoMapa[] {
  const { col0, col1, row0, row1 } = casasDaFicha(ficha, map.grid)
  const casas: CasaDoMapa[] = []
  for (let row = row0 - CASAS_PARA_SOLTAR; row <= row1 + CASAS_PARA_SOLTAR; row++) {
    for (let col = col0 - CASAS_PARA_SOLTAR; col <= col1 + CASAS_PARA_SOLTAR; col++) {
      if (motivoParaNaoSoltar(map, ficha, { col, row }) === null) casas.push({ col, row })
    }
  }
  return casas
}
