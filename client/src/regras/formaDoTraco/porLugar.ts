/**
 * A PINTURA POR LUGAR: a zona oculta e a sala secreta são julgadas pincelada por pincelada. A área que começa fora e acaba dentro de uma delas vira uma
 * pincelada do lado de fora e outra de cada lugar, com a divisa onde o recorte corta um contorno (`lib/nevoa/recorteNaZona.ts`): a reta de onde a área
 * entra até onde sai. A que só atravessa o lugar, ou o tem inteiro dentro dela, segue uma só: cortada, ela desenharia o lugar. Puro.
 */
import { pointInRing } from '../../lib/floorContour'
import { cortesDoContorno, regionOutsideZones, zoneProbes, zonesRevealedByOutline } from '../../lib/nevoa/recorteNaZona'
import type { RegionPoint } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { celulasDaArea, type AreaDoTraco } from './formaDoTraco'
import { pinceladasQueEnchem, type ParteDaArea, type PinceladaDaArea } from './pinceladas'
import { comEstas, encherVoltas, quantasCelulas, soNasDuas } from './voltas'

export interface PinturaPorLugar {
  /** As do lado de fora de todo lugar fechado; sem corte, são todas. */
  readonly deFora: readonly PinceladaDaArea[]
  readonly deDentro: readonly PinceladaDaArea[]
}

interface ParteNoLugar extends ParteDaArea {
  readonly noLugar: boolean
}

/** As partes da área; `null` = nenhum lugar a parte. `lugares` em px de mundo. */
function partesPorLugar(area: AreaDoTraco, lugares: readonly RegionPoint[][], grid: number): ParteNoLugar[] | null {
  const volta = area.tipo === 'contorno' ? area.voltas[0] : undefined
  if (volta === undefined || lugares.length === 0) return null
  const anel = volta.map(([x, y]): RegionPoint => ({ x: x * grid, y: y * grid }))
  const emQuadrados = (pontos: readonly RegionPoint[]): Ponto[] => pontos.map((p): Ponto => [p.x / grid, p.y / grid])
  const dentroDe = (pontos: readonly RegionPoint[]) => (x: number, y: number): boolean => pointInRing({ x: x * grid, y: y * grid }, pontos)
  // O lugar que tem a área inteira dentro dele não a parte: ela toda já é dele.
  const entra = zonesRevealedByOutline(anel, zoneProbes(lugares)).filter((lugar) => regionOutsideZones(anel, [lugar]) !== null)
  if (entra.length === 0) return null
  const fora = regionOutsideZones(anel, entra) ?? []
  const [todas, celulasDeFora, noFora] = [celulasDaArea(area), encherVoltas([emQuadrados(fora)]), dentroDe(fora)]
  const divisas = cortesDoContorno(fora).map(emQuadrados)
  const partes = entra.reduce<ParteNoLugar[]>((antes, { ring }) => {
    const [celulas, neste, beira] = [encherVoltas([emQuadrados(ring)]), dentroDe(ring), emQuadrados([...ring, ring[0]])]
    return antes.flatMap((p): ParteNoLugar[] => [
      { celulas: soNasDuas(p.celulas, celulas), pertence: (x, y) => neste(x, y) && p.pertence(x, y), divisas: [...p.divisas, beira], noLugar: true },
      { celulas: comEstas(p.celulas, celulas, true), pertence: (x, y) => !neste(x, y) && p.pertence(x, y), divisas: [...p.divisas, beira], noLugar: p.noLugar },
    ])
  }, [{ celulas: comEstas(todas, celulasDeFora, true), pertence: (x, y) => !noFora(x, y), divisas, noLugar: false }])
  return [{ celulas: soNasDuas(todas, celulasDeFora), pertence: noFora, divisas, noLugar: false }, ...partes].filter((p) => quantasCelulas(p.celulas) > 0)
}

/** As pinceladas que enchem a área, com o que cai em zona oculta ou sala secreta à parte. O traço de pincel vai como a mão o fez. */
export function pinturaPorLugar(area: AreaDoTraco, lugares: readonly RegionPoint[][], grid: number): PinturaPorLugar {
  const partes = partesPorLugar(area, lugares, grid)
  if (partes === null) return { deFora: pinceladasQueEnchem(area), deDentro: [] }
  const deFora = partes.flatMap((p) => (p.noLugar ? [] : pinceladasQueEnchem(area, p)))
  // O mesmo pincel dos dois lados, quando cabe: é o que os deixa numa demão só na tela do mestre, sem emenda.
  return { deFora, deDentro: partes.flatMap((p) => (p.noLugar ? pinceladasQueEnchem(area, p, deFora[0]?.raio) : [])) }
}
