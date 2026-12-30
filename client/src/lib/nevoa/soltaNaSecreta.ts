/**
 * A PAREDE SOLTA NA SALA SECRETA FECHADA: a de dentro dela sem o `regionId`, como a do cômodo feito só com paredes e coberto por uma
 * Área secreta. O lugar é a única pista de que ela é da sala. A mesma régua para o recorte (`faseDasParedesTetosEVisao.ts`) e para o
 * que o mestre responde ao lado dele (`escondidoDela.ts`).
 *
 * A que corre na BEIRA da sala, ou só entra nela, segue a régua da zona oculta (`paredesForaDaZona.ts`): fica a que também é parede
 * de um lugar que a jogadora vê, sai a que só fecha a sala, e a comprida vai até a beira (30/12/2026).
 */
import type { MapData, Region, Wall } from '../../types/map'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { wallSamples } from './amostras'
import type { BoxedRing } from './caixas'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { dentroDaReta } from './paredesDaPortaSecreta'
import { reguaDasParedes } from './paredesForaDaZona'
import { wallStepSamples } from './pincelNoChao'
import { isUsablePolygon } from './salaSecreta'

/** A parede inteira dentro ou na borda de uma das salas, com algum trecho estritamente dentro: a que só corre na borda não conta. */
export function dentroDaSecretaFechada(aneis: readonly BoxedRing[], w: Wall): boolean {
  if (aneis.length === 0) return false
  const minX = Math.min(w.x1, w.x2)
  const maxX = Math.max(w.x1, w.x2)
  const minY = Math.min(w.y1, w.y2)
  const maxY = Math.max(w.y1, w.y2)
  return aneis.some((b) => {
    if (minX < b.minX || maxX > b.maxX || minY < b.minY || maxY > b.maxY) return false
    const samples = wallStepSamples(w) ?? wallSamples(w)
    return samples.every((p) => pointInPolygonInclusive(p, b.ring)) && samples.some((p) => !pointOnPolygonBorder(p, b.ring))
  })
}

export interface SoltasDaSecreta {
  /** Os ids das que não vão para a tela dela. */
  readonly somem: ReadonlySet<string>
  /** As que vão com outra ponta ou outra cara, pelo id. */
  readonly aparadas: ReadonlyMap<string, Wall>
}

const TODAS_COMO_SAO: SoltasDaSecreta = { somem: new Set(), aparadas: new Map() }
const guardadas = cortesPorLista<Wall, SoltasDaSecreta>()

/** As paredes sem Sala na beira das salas secretas `fechadas`, ou que entram nelas. `salasDela`: as que ela pode conhecer. */
export function soltasDaSecreta(map: MapData, fechadas: readonly Region[], salasDela: readonly Region[]): SoltasDaSecreta {
  const lugares = fechadas.filter((r) => isUsablePolygon(r.points))
  if (lugares.length === 0) return TODAS_COMO_SAO
  const chave = [map.grid, chaveDosObjetos(lugares.map((r) => r.points)), chaveDosObjetos(salasDela)].join('|')
  return guardadas(map.walls, chave, (walls) => {
    const soltas = walls.filter((w) => w.regionId === undefined)
    if (soltas.length === 0) return TODAS_COMO_SAO
    const dela = new Set(salasDela.map((r) => r.id))
    const doLugar = walls.filter((w) => w.regionId === undefined || dela.has(w.regionId))
    const comoZonas = lugares.map((r) => ({ id: r.id, name: '', points: r.points, revealed: false }))
    const zonas = faseDasZonasOcultas({ map: { ...map, concealZones: comoZonas }, revealedToPlayer: () => false })
    const ficam = new Map(reguaDasParedes({ walls: doLugar, regions: [...salasDela], grid: map.grid }, zonas).cortar(soltas).map((w) => [w.id, w]))
    const aparadas = new Map<string, Wall>()
    for (const w of soltas) {
      const fica = ficam.get(w.id)
      if (fica !== undefined && fica !== w) aparadas.set(w.id, fica)
    }
    return { somem: new Set(soltas.filter((w) => !ficam.has(w.id)).map((w) => w.id)), aparadas }
  })
}

/** As paredes com as aparadas no lugar das inteiras, menos as em que ela esbarrou. Nenhuma: a mesma lista. */
export function comAsAparadas(walls: Wall[], { aparadas }: SoltasDaSecreta, esbarradas?: ReadonlySet<string>): Wall[] {
  if (aparadas.size === 0) return walls
  return walls.map((w) => (w.regionId !== undefined || esbarradas?.has(w.id) === true ? w : (aparadas.get(w.id) ?? w)))
}

const NENHUMA: ReadonlySet<Wall> = new Set()

/**
 * As de `conhecidas` (`paredesComoElaConhece`) que são o lado solto em que ela esbarrou: estão na tela dela, e o lugar não as esconde
 * mais. Pela referência, porque a parede do mestre, com a porta e a cara de verdade, continua escondida.
 */
export function soltasNaTelaDela(walls: readonly Wall[], conhecidas: readonly Wall[], esbarradas: ReadonlySet<string> | undefined, soltaLaDentro: (w: Wall) => boolean): ReadonlySet<Wall> {
  if (esbarradas === undefined || conhecidas === walls) return NENHUMA
  const segurou = walls.filter((w) => esbarradas.has(w.id) && soltaLaDentro(w))
  if (segurou.length === 0) return NENHUMA
  const doMestre = new Set(walls)
  return new Set(conhecidas.filter((c) => !doMestre.has(c) && segurou.some((w) => dentroDaReta(w, c) || dentroDaReta(c, w))))
}
