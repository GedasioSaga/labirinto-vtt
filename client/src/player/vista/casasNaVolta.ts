/**
 * AS CASAS EM CIMA DA VOLTA DE LUZ (29/12/2026): quem vai no túnel enxerga uma volta curta, e a casa que mora em cima dela, desenhada por cima
 * da pedra, tapava metade do vagão. Um furo do tamanho da volta deixava o resto do telhado cortando a pedra: a casa que a toca sai inteira,
 * com o beiral e o andar de cima; a que não toca fica.
 */
import { segmentsIntersect } from '../../lib/collision'
import { pointInRing } from '../../lib/floorContour'
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { roomHasRoof } from '../../lib/roomOps'
import { rotationTrig } from '../../lib/roomRotation'
import { caixasSeTocam, type Caixa } from '../../lib/texturas'
import { casasDoMapa } from '../../regras/cidade/paredes'
import { predioDaSala } from '../../regras/predio'
import type { MapData, Prop, Region, RegionPoint } from '../../types/map'
import { FOLGA_DA_FOTO } from './telhadosNaCena'

type Anel = RegionPoint[]
/** Quanto a construção passa acima da caixa dela na vista 3/4, em casas (a mesma conta de `lib/mobilia/construcaoComFichaAtras.ts`). */
const SUBIDA_DA_CONSTRUCAO = 2

const retangulo = (x0: number, y0: number, x1: number, y1: number): Anel => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]

function caixaDe(anel: Anel): Caixa {
  const [xs, ys] = [anel.map((p) => p.x), anel.map((p) => p.y)]
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

/** O contorno e uma faixa em volta de cada lado dele: juntos, são a casa com o beiral. */
function comBeiral(contorno: Anel): Anel[] {
  const lados = contorno.flatMap((a, i) => {
    const b = contorno[(i + 1) % contorno.length]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
    if (!(comprimento > 0)) return []
    const [ux, uy] = [((b.x - a.x) / comprimento) * FOLGA_DA_FOTO, ((b.y - a.y) / comprimento) * FOLGA_DA_FOTO]
    return [[
      { x: a.x - ux - uy, y: a.y - uy + ux },
      { x: b.x + ux - uy, y: b.y + uy + ux },
      { x: b.x + ux + uy, y: b.y + uy - ux },
      { x: a.x - ux + uy, y: a.y - uy - ux },
    ]]
  })
  return [contorno, ...lados]
}

function seTocam(a: Anel, b: Anel): boolean {
  if (!caixasSeTocam(caixaDe(a), caixaDe(b))) return false
  if (pointInRing(a[0], b) || pointInRing(b[0], a)) return true
  return a.some((p, i) => b.some((q, j) => segmentsIntersect(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length])))
}

function daSala(sala: Region, map: MapData): Anel[] {
  const predio = predioDaSala(sala, map.walls, map.grid, map.predios)
  if (predio === null) return comBeiral(sala.points)
  const { x, y, largura, altura } = predio.caixa
  return [...comBeiral(sala.points), ...comBeiral(retangulo(x * map.grid, y * map.grid, (x + largura) * map.grid, (y + altura) * map.grid))]
}

function daConstrucao(prop: Prop, map: MapData): Anel[] {
  const { sin, cos } = rotationTrig(prop.rotation ?? 0)
  const meiaLargura = (Math.abs(cos) * prop.width + Math.abs(sin) * prop.height) / 2
  const meiaAltura = (Math.abs(sin) * prop.width + Math.abs(cos) * prop.height) / 2
  const subida = tresQuartosAtivo(prop, map.vistaDosMoveis) ? SUBIDA_DA_CONSTRUCAO * map.grid : 0
  return comBeiral(retangulo(prop.x - meiaLargura, prop.y - meiaAltura - subida, prop.x + meiaLargura, prop.y + meiaAltura))
}

/** As casas leves da cidade perto da volta. Sem beiral: o telhado cabe no lote, e a folga cortaria a vizinha encostada. */
function daCidade(map: MapData, olhares: readonly Anel[]): Anel[][] {
  const indice = casasDoMapa(map)?.indice
  if (indice === undefined) return []
  const perto = olhares.flatMap((anel) => {
    const { minX, minY, maxX, maxY } = caixaDe(anel)
    return indice.perto([minX, minY, maxX, maxY])
  })
  return [...new Set(perto)].map(({ cantos }) => [cantos.map(([x, y]) => ({ x, y }))])
}

/** Os anéis que cobrem cada casa e cada construção que encosta na volta que ela enxerga no túnel. `salas`: as que aparecem na tela dela. */
export function casasNaVolta(map: MapData, salas: readonly Region[], volta: readonly Anel[]): Anel[] {
  const olhares = volta.filter((anel) => anel.length >= 3)
  const casas = [
    ...salas.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => daSala(r, map)),
    ...map.props.filter((p) => ehConstrucao(p.mobilia)).map((p) => daConstrucao(p, map)),
    ...daCidade(map, olhares),
  ]
  return casas.filter((casa) => casa.some((parte) => olhares.some((anel) => seTocam(parte, anel)))).flat()
}
