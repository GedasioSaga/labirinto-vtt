/** O TAMANHO DAS FORMAS DO TERRENO na edição em massa: a zona, o lago, o abismo e o barranco crescem em volta do próprio meio. Pura. */
import type { Abismo, Agua, ConcealZone, RegionPoint, RiscoDeBarranco } from '../../types/map'

type Escala = (v: number, meio: number) => number
interface EmVolta {
  readonly ponto: (p: RegionPoint) => RegionPoint
  /** O anel corrido da terra e da areia: [x, y, x, y...]. */
  readonly anel: (xy: readonly number[]) => number[]
  readonly fator: number
}

const duasCasas = (v: number): number => Math.round(v * 100) / 100

/** `null` = não há o que mudar. A forma não fica menor que um quadrado: dali em diante ninguém mais a acharia no mapa. */
function emVoltaDoMeio(pontos: readonly RegionPoint[], pedido: number, grid: number): EmVolta | null {
  if (pontos.length === 0) return null
  const [xs, ys] = [pontos.map((p) => p.x), pontos.map((p) => p.y)]
  const pontas = (v: readonly number[]): readonly [number, number] => [v.reduce((a, b) => Math.min(a, b)), v.reduce((a, b) => Math.max(a, b))]
  const [[x0, x1], [y0, y1]] = [pontas(xs), pontas(ys)]
  const fator = pedido < 1 ? Math.max(pedido, Math.min(1, grid / Math.max(1, x1 - x0, y1 - y0))) : pedido
  if (fator === 1) return null
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2]
  const levar: Escala = (v, meio) => duasCasas(meio + (v - meio) * fator)
  return { fator, ponto: (p) => ({ x: levar(p.x, cx), y: levar(p.y, cy) }), anel: (xy) => xy.map((v, i) => levar(v, i % 2 === 0 ? cx : cy)) }
}

/** O lago e o mar, com a terra e a areia que há neles. */
export function aguaNoTamanho(agua: Agua, fator: number, grid: number): Agua {
  const em = emVoltaDoMeio(agua.pontos, fator, grid)
  if (em === null) return agua
  const { areia, bancos, ilhas } = agua
  return {
    ...agua,
    pontos: agua.pontos.map(em.ponto),
    ...(areia === undefined ? {} : { areia: areia.map((traco) => ({ ...traco, raio: duasCasas(traco.raio * em.fator), pontos: traco.pontos.map(em.ponto) })) }),
    ...(bancos === undefined ? {} : { bancos: bancos.map(em.anel) }),
    ...(ilhas === undefined ? {} : { ilhas: ilhas.map(em.anel) }),
  }
}

export function abismoNoTamanho(abismo: Abismo, fator: number, grid: number): Abismo {
  const em = emVoltaDoMeio(abismo.pontos, fator, grid)
  if (em === null) return abismo
  return { ...abismo, pontos: abismo.pontos.map(em.ponto), ...(abismo.ilhas === undefined ? {} : { ilhas: abismo.ilhas.map((ilha) => ilha.map(em.ponto)) }) }
}

export function riscoNoTamanho(risco: RiscoDeBarranco, fator: number, grid: number): RiscoDeBarranco {
  const em = emVoltaDoMeio(risco.pontos, fator, grid)
  return em === null ? risco : { ...risco, pontos: risco.pontos.map(em.ponto) }
}

/** O que o pincel já revelou fica no lugar: fora da zona menor, deixa de contar. */
export function zonaNoTamanho(zona: ConcealZone, fator: number, grid: number): ConcealZone {
  const em = emVoltaDoMeio(zona.points, fator, grid)
  return em === null ? zona : { ...zona, points: zona.points.map(em.ponto) }
}
