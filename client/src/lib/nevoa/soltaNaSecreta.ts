/**
 * A PAREDE SOLTA NA SALA SECRETA FECHADA: a de dentro dela sem o `regionId`, como a do cômodo feito só com paredes e coberto por uma
 * Área secreta. O lugar é a única pista de que ela é da sala. A mesma régua para o recorte (`faseDasParedesTetosEVisao.ts`) e para o
 * que o mestre responde ao lado dele (`escondidoDela.ts`).
 *
 * A que corre na BEIRA da sala, ou só entra nela, segue a régua da zona oculta (`paredesForaDaZona.ts`): fica a que também é parede
 * de um lugar que a jogadora vê, com a porta que tiver, sai a que só fecha a sala, e a comprida vai até a beira (30/12/2026). A parede de
 * uma Sala que ela conhece e que entra na secreta faz o que o contorno dela fez lá (`formaNoLugar.ts`): inteiro, vai inteira; cortado, vai
 * até o corte, com uma parede lisa no fim dele (`fecham`).
 */
import type { MapData, Region, Wall } from '../../types/map'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { mostly, wallSamples } from './amostras'
import type { BoxedRing } from './caixas'
import { FOLGA_DE_FORA } from './chaoSobOTeto'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import { faseDasZonasOcultas } from './faseDasZonasOcultas'
import { formaNoLugar } from './formaNoLugar'
import { dentroDaReta } from './paredesDaPortaSecreta'
import { pedacosQuePassam, reguaDasParedes } from './paredesForaDaZona'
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
  /** Os pedaços da parede curva que só passa pela sala: não são dela. */
  readonly passam: ReadonlySet<string>
  /** As paredes lisas em que acabam as Salas cortadas na entrada da secreta. */
  readonly fecham: readonly Wall[]
}

const TODAS_COMO_SAO: SoltasDaSecreta = { somem: new Set(), aparadas: new Map(), passam: new Set(), fecham: [] }
const guardadas = cortesPorLista<Wall, SoltasDaSecreta>()
const lugaresFechados = (fechadas: readonly Region[]): Region[] => fechadas.filter((r) => isUsablePolygon(r.points))
const chaveDoLugar = (map: MapData, lugares: readonly Region[], salasDela: readonly Region[]): string =>
  [map.grid, chaveDosObjetos(lugares.map((r) => r.points)), chaveDosObjetos(salasDela)].join('|')

/** A da Sala que mora no lugar (`foi`), desenhada um pouco maior do que ele: sai com ela, também do lado de fora. */
const daSalaQueFoi = (w: Wall, foi: ReadonlySet<string>, lugares: readonly Region[], folga: number): boolean =>
  w.regionId !== undefined && foi.has(w.regionId) && (wallStepSamples(w) ?? wallSamples(w)).every((p) => lugares.some(({ points }) => pointInPolygonInclusive(p, points, folga)))

/** A parede de dentro que passa um pouco das paredes da sala, como a divisória riscada à mão, mora nela. */
function moraNaSala(w: Wall, lugares: readonly Region[], folga: number): boolean {
  const amostras = wallStepSamples(w) ?? wallSamples(w)
  return lugares.some(({ points }) => amostras.every((p) => pointInPolygonInclusive(p, points, folga)) && mostly(amostras, (p) => pointInPolygonInclusive(p, points) && !pointOnPolygonBorder(p, points)))
}

/** As `soltas` cortadas, com as outras paredes de `walls` em volta. */
function cortadas(map: MapData, walls: readonly Wall[], soltas: Wall[], lugares: readonly Region[], salasDela: readonly Region[]): SoltasDaSecreta {
  const dela = new Set(salasDela.map((r) => r.id))
  const doLugar = walls.filter((w) => w.regionId === undefined || dela.has(w.regionId))
  const comoZonas = lugares.map((r) => ({ id: r.id, name: '', points: r.points, revealed: false }))
  const zonas = faseDasZonasOcultas({ map: { ...map, concealZones: comoZonas }, revealedToPlayer: () => false })
  const passam = new Set([...pedacosQuePassam(doLugar, zonas.inConcealZone)].flatMap(([id, lugar]) => (lugar === 'meio' ? [id] : [])))
  const regions = [...salasDela]
  const salas = formaNoLugar(lugares, zonas.inConcealZone, map.grid).salas(regions)
  const ficou = new Set(salas.map((r) => r.id))
  const foi = new Set(regions.filter((r) => !ficou.has(r.id)).map((r) => r.id))
  const folga = map.grid * FOLGA_DE_FORA
  const deFora = soltas.filter((w) => passam.has(w.id) || !(moraNaSala(w, lugares, folga) || daSalaQueFoi(w, foi, lugares, folga)))
  const regua = reguaDasParedes({ walls: doLugar, regions, grid: map.grid }, zonas, salas)
  const cortadasNela = regua.cortar(deFora)
  const ficam = new Map(cortadasNela.map((w) => [w.id, w]))
  const aparadas = new Map<string, Wall>()
  for (const w of soltas) {
    const fica = ficam.get(w.id)
    if (fica !== undefined && fica !== w) aparadas.set(w.id, fica)
  }
  return { somem: new Set(soltas.filter((w) => !ficam.has(w.id)).map((w) => w.id)), aparadas, passam, fecham: regua.fechos(cortadasNela).map((f) => f.parede) }
}

/** As paredes na beira das salas secretas `fechadas`, ou que entram nelas, menos as delas. `salasDela`: as que ela pode conhecer. */
export function soltasDaSecreta(map: MapData, fechadas: readonly Region[], salasDela: readonly Region[]): SoltasDaSecreta {
  const lugares = lugaresFechados(fechadas)
  if (lugares.length === 0) return TODAS_COMO_SAO
  return guardadas(map.walls, chaveDoLugar(map, lugares, salasDela), (walls) => {
    const dela = new Set(salasDela.map((r) => r.id))
    const soltas = walls.filter((w) => w.regionId === undefined || dela.has(w.regionId))
    return soltas.length === 0 ? TODAS_COMO_SAO : cortadas(map, walls, soltas, lugares, salasDela)
  })
}

const lembradasProntas = new WeakMap<Wall, { readonly walls: readonly Wall[]; readonly chave: string; readonly fica: Wall | null }>()

/** A parede como ela a lembra (a de antes de o mestre mexer, ou a que ele apagou), pela mesma régua. `null` = não vai. */
export function lembradaForaDaSecreta(map: MapData, fechadas: readonly Region[], salasDela: readonly Region[], lembrada: Wall): Wall | null {
  // A da Sala que ela não pode conhecer já não vai; a da que o mestre apagou longe dela ainda é dela.
  if (map.regions.some((r) => r.id === lembrada.regionId) && !salasDela.some((r) => r.id === lembrada.regionId)) return lembrada
  const lugares = lugaresFechados(fechadas)
  if (lugares.length === 0) return lembrada
  const chave = chaveDoLugar(map, lugares, salasDela)
  const pronta = lembradasProntas.get(lembrada)
  if (pronta?.walls === map.walls && pronta.chave === chave) return pronta.fica
  const { somem, aparadas } = cortadas(map, [...map.walls.filter((w) => w.id !== lembrada.id), lembrada], [lembrada], lugares, salasDela)
  const fica = somem.has(lembrada.id) ? null : (aparadas.get(lembrada.id) ?? lembrada)
  lembradasProntas.set(lembrada, { walls: map.walls, chave, fica })
  return fica
}

/** O que ela já conhece das paredes de lá, pelo id: as em que esbarrou e as portas que viu como porta. */
export interface ParedesQueElaConhece {
  readonly paredesEsbarradas?: ReadonlySet<string>
  readonly portasVistas?: { readonly has: (id: string) => boolean }
}

/** A parede que na tela dela vai como está, sem o corte. */
export const vaiComoEsta = (w: Wall, { paredesEsbarradas, portasVistas }: ParedesQueElaConhece): boolean => paredesEsbarradas?.has(w.id) === true || (w.door !== null && portasVistas?.has(w.id) === true)

/** As paredes com as aparadas no lugar das inteiras, menos as que ela conhece, e com o fim das Salas cortadas. Nenhuma: a mesma lista. */
export function comAsAparadas(walls: Wall[], { aparadas, fecham }: SoltasDaSecreta, dela: ParedesQueElaConhece = {}): Wall[] {
  if (aparadas.size + fecham.length === 0) return walls
  return [...walls.map((w) => (vaiComoEsta(w, dela) ? w : (aparadas.get(w.id) ?? w))), ...fecham]
}

const NENHUMA: ReadonlySet<Wall> = new Set()

/**
 * As de `conhecidas` (`paredesComoElaConhece`) que são o lado solto em que ela esbarrou: estão na tela dela, e o lugar não as esconde
 * mais. Pela referência, porque a parede do mestre, com a porta e a cara de verdade, continua escondida. Vão junto os pedaços da parede
 * curva que só passa pela sala, e o fim das Salas cortadas.
 */
export function soltasNaTelaDela(walls: readonly Wall[], conhecidas: readonly Wall[], esbarradas: ReadonlySet<string> | undefined, soltaLaDentro: (w: Wall) => boolean, { passam, fecham }: SoltasDaSecreta): ReadonlySet<Wall> {
  const segurou = esbarradas === undefined || conhecidas === walls ? [] : walls.filter((w) => esbarradas.has(w.id) && soltaLaDentro(w))
  if (segurou.length + fecham.length === 0 && passam.size === 0) return NENHUMA
  const doMestre = new Set(walls)
  return new Set([...conhecidas.filter((c) => passam.has(c.id) || (!doMestre.has(c) && segurou.some((w) => dentroDaReta(w, c) || dentroDaReta(c, w)))), ...fecham])
}
