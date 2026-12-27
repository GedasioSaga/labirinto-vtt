/**
 * A MARCA DO "TERRENO DIFÍCIL" no mapa do MESTRE (27/12/2026): triângulos finos espalhados pela área que custa mais. Antes o custo só
 * aparecia ao arrastar uma ficha por cima. Geometria pura; quem desenha é `pixi/drawTerrenoDificil.ts`. A jogadora não recebe a
 * marca: ela lê o custo no número do arrasto.
 */
import { pointInRing } from '../../lib/floorContour'
import type { Region, RegionPoint } from '../../types/map'
import { caixaDosPontos } from './porCasa'

/** As três pontas de um triângulo, em px do mundo. */
export type MarcaDeTerreno = readonly [RegionPoint, RegionPoint, RegionPoint]

/** Casas entre uma marca e a próxima. Casas ímpares: as pares são das setas da esteira (`lib/conveyorMarks.ts`), na mesma sala. */
const PASSO_EM_CASAS = 2
/** Meia largura e meia altura do triângulo, em fração da casa. */
const MEIO_EM_CASAS = 0.16
/** Teto de marcas por área: passou disso, elas se afastam em vez de parar no meio da área. */
export const MARCAS_POR_AREA_MAX = 400

function marcaEm(centro: RegionPoint, grid: number): MarcaDeTerreno {
  const m = grid * MEIO_EM_CASAS
  return [
    { x: centro.x, y: centro.y - m },
    { x: centro.x + m, y: centro.y + m },
    { x: centro.x - m, y: centro.y + m },
  ]
}

function marcasDaArea(pontos: RegionPoint[], grid: number): MarcaDeTerreno[] {
  const { minX, minY, maxX, maxY } = caixaDosPontos(pontos)
  const [col0, lin0] = [Math.floor(minX / grid), Math.floor(minY / grid)]
  const [colunas, linhas] = [Math.ceil(maxX / grid) - col0, Math.ceil(maxY / grid) - lin0]
  const passo = Math.max(PASSO_EM_CASAS, Math.ceil(Math.sqrt((colunas * linhas) / MARCAS_POR_AREA_MAX)))
  const marcas: MarcaDeTerreno[] = []
  const por = (deColuna: number, deLinha: number, deQuanto: number): void => {
    for (let l = deLinha; l < linhas; l += deQuanto) {
      for (let c = deColuna; c < colunas; c += deQuanto) {
        const marca = marcaEm({ x: (col0 + c + 0.5) * grid, y: (lin0 + l + 0.5) * grid }, grid)
        if (marca.every((ponta) => pointInRing(ponta, pontos))) marcas.push(marca)
      }
    }
  }
  por(1, 1, passo)
  // O corredor de uma casa de largura não tem casa ímpar. Se nem assim coube (área torta), vale a primeira casa em que couber.
  if (marcas.length === 0) por(0, 0, passo)
  if (marcas.length === 0) {
    por(0, 0, 1)
    marcas.splice(1)
  }
  return marcas
}

/** As marcas de toda área com custo das `regioes` à vista do mestre. */
export function marcasDoTerrenoDificil(regioes: readonly Region[], grid: number): MarcaDeTerreno[] {
  if (!(grid > 0)) return []
  return regioes.flatMap((r) => (r.custoDeAndar === undefined || r.points.length < 3 ? [] : marcasDaArea(r.points, grid)))
}
