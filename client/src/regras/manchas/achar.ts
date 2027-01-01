/**
 * ACHAR UMA MANCHA PINTADA (01/01/2027): a textura, a neblina, o clima e o gás debaixo do dedo, de cima para baixo. Cada gesto do pincel (ou cada
 * área feita por forma, que são várias pinceladas do mesmo gesto) é uma mancha; o gás, que mora em casas, é o pedaço ligado. O que a borracha já
 * tirou ali não responde. Puro.
 */
import { visibleDrawings, visibleRegions } from '../../lib/layers'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { formaDoBalde } from '../../lib/baldeDeTextura'
import { pointInRing } from '../../lib/floorContour'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { PinceladaDeAmbiente, PinceladaDeNeblina } from '../../types/mapa/ambiente'
import type { GasDaCena } from '../../types/mapa/gas'
import { distanciaAoTrecho } from '../cidade/contas'
import { casaDoPonto, casasDoPiso, lerBits, temBit, type Casa } from '../gas'
import { penhascoDaMancha, quadradosDaMancha, terrenoEm, type ManchaDoTerreno } from './terreno'

export type ListaDaMancha = 'texturas' | 'neblinaPintada' | 'ambientePintado'
/** As pinceladas de um gesto só. */
export interface ManchaPintada {
  readonly onde: ListaDaMancha
  readonly ids: readonly string[]
}
/** O pedaço ligado de um gás: a casa `semente` diz qual. */
export interface ManchaDeGas {
  readonly onde: 'gas'
  readonly gas: string
  readonly semente: Casa
}
export type Mancha = ManchaPintada | ManchaDeGas | ManchaDoTerreno
export type OndeHaMancha = Mancha['onde']

type Pincelada = PinceladaDeTextura | PinceladaDeNeblina | PinceladaDeAmbiente
/** A que põe cor no mapa. A da casa da cidade anda com a casa, e a da sala é da sala. */
export type PinceladaPintada = Extract<PinceladaDeTextura, { tipo: 'pincel' | 'balde' }> | PinceladaDeNeblina | PinceladaDeAmbiente

/** Do que está por cima na tela para o que está embaixo. */
export const DE_CIMA_PARA_BAIXO: readonly OndeHaMancha[] = ['ambientePintado', 'neblinaPintada', 'gas', 'penhascos', 'abismoPintado', 'areaAlta', 'texturas']
/** A borracha com esta força ou mais não deixa nada à vista. */
const APAGA_DE_VEZ = 0.9

/** As partes de uma área feita por forma levam o número do gesto e um sufixo. */
export const gestoDe = (id: string): string => id.split('~', 1)[0]

export function ehPintada(t: Pincelada): t is PinceladaPintada {
  return t.tipo === 'pincel' || (t.tipo === 'balde' && t.planta === undefined)
}

function noCaminho(pontos: readonly RegionPoint[], raio: number, p: RegionPoint): boolean {
  if (pontos.length === 1) return Math.hypot(p.x - pontos[0].x, p.y - pontos[0].y) <= raio
  return pontos.some((b, i) => i > 0 && distanciaAoTrecho(p.x, p.y, pontos[i - 1].x, pontos[i - 1].y, b.x, b.y) <= raio)
}

/** O contorno do que o balde enche, hoje. `null` = a forma não está mais no mapa. */
export function contornoDoBalde(doPiso: MapData, t: Extract<PinceladaDeTextura, { alvo: unknown }>): readonly RegionPoint[] | null {
  return formaDoBalde(t.alvo, visibleRegions(doPiso.regions, doPiso), visibleDrawings(doPiso.drawings, doPiso))?.contorno ?? null
}

/** O passo está neste ponto? */
function cobre(doPiso: MapData, t: Pincelada, p: RegionPoint): boolean {
  if ('pontos' in t) return noCaminho(t.pontos, t.raio, p)
  if (t.tipo === 'sala') {
    const sala = doPiso.regions.find((r) => r.id === t.regiao)
    return sala !== undefined && pointInRing(p, sala.points)
  }
  const forma = formaDoBalde(t.alvo, visibleRegions(doPiso.regions, doPiso), visibleDrawings(doPiso.drawings, doPiso))
  if (forma === null || !pointInRing(p, forma.contorno)) return false
  // O desenho do mestre por cima da área segue à vista: ali a textura não aparece.
  return !forma.recortes.some((r) => r.tipo === 'area' && pointInRing(p, r.pontos))
}

/** Os gestos desta lista que se veem neste ponto, o de cima primeiro. */
function gestosEm(doPiso: MapData, lista: readonly Pincelada[], p: RegionPoint): string[] {
  const gestos: string[] = []
  const apagado = new Set<string>()
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    const t = lista[i]
    // Cada efeito do clima tem a borracha dele.
    const efeito = 'efeito' in t ? t.efeito : ''
    if (apagado.has(efeito) || (ehPintada(t) && gestos.includes(gestoDe(t.id))) || !cobre(doPiso, t, p)) continue
    if (ehPintada(t)) gestos.push(gestoDe(t.id))
    else if (t.tipo !== 'borracha' || t.forca >= APAGA_DE_VEZ) apagado.add(efeito)
  }
  return gestos
}

/** A lista da mancha no andar. */
export function pinceladasDe(map: MapData, piso: number, onde: ListaDaMancha): readonly Pincelada[] {
  const todas: readonly Pincelada[] = map[onde] ?? []
  return todas.filter((t) => pisoDe(t) === piso)
}

/** As pinceladas da mancha, na ordem em que se pintam. */
export function pinceladasDaMancha(map: MapData, piso: number, { onde, ids }: ManchaPintada): readonly PinceladaPintada[] {
  const dela = new Set(ids)
  return pinceladasDe(map, piso, onde).filter(ehPintada).filter((t) => dela.has(t.id))
}

/** As casas ligadas a esta, no mesmo gás do andar; `null` = ali não há esse gás. */
export function casasLigadas(gas: GasDaCena, id: string, piso: number, [c0, l0]: Casa): readonly Casa[] | null {
  const g = gas.gases.find((x) => x.id === id)
  const doPiso = g === undefined ? undefined : casasDoPiso(g, piso)
  const { colunas, linhas } = gas
  if (doPiso === undefined || c0 < 0 || l0 < 0 || c0 >= colunas || l0 >= linhas) return null
  const bits = lerBits(doPiso.bits, colunas * linhas)
  const primeira = l0 * colunas + c0
  if (!temBit(bits, primeira)) return null
  const vistas = new Uint8Array(colunas * linhas)
  vistas[primeira] = 1
  const fila = [primeira]
  // A fila cresce enquanto anda: a casa na diagonal também encosta, como o olho vê.
  for (let k = 0; k < fila.length; k += 1) {
    const [c, l] = [fila[k] % colunas, Math.floor(fila[k] / colunas)]
    for (let dl = -1; dl <= 1; dl += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const [nc, nl] = [c + dc, l + dl]
        const i = nl * colunas + nc
        if (nc < 0 || nl < 0 || nc >= colunas || nl >= linhas || vistas[i] === 1 || !temBit(bits, i)) continue
        vistas[i] = 1
        fila.push(i)
      }
    }
  }
  return fila.map((i): Casa => [i % colunas, Math.floor(i / colunas)])
}

function gasesEm(gas: GasDaCena | undefined, piso: number, p: RegionPoint): ManchaDeGas[] {
  if (gas === undefined || gas.casa <= 0) return []
  const [c, l] = casaDoPonto(p, gas.casa)
  if (c < 0 || l < 0 || c >= gas.colunas || l >= gas.linhas) return []
  // A nuvem do frasco some sozinha: não é do pincel.
  return [...gas.gases].reverse().flatMap((g): ManchaDeGas[] => {
    const doPiso = g.nuvem === undefined ? casasDoPiso(g, piso) : undefined
    return doPiso !== undefined && temBit(lerBits(doPiso.bits, gas.colunas * gas.linhas), l * gas.colunas + c) ? [{ onde: 'gas', gas: g.id, semente: [c, l] }] : []
  })
}

/** As manchas debaixo do ponto, a de cima primeiro. `quais`: só as da ferramenta que está na mão. */
export function manchasEm(map: MapData, piso: number, p: RegionPoint, quais: readonly OndeHaMancha[] = DE_CIMA_PARA_BAIXO): readonly Mancha[] {
  const doPiso = mapaDoPiso(map, piso)
  return DE_CIMA_PARA_BAIXO.filter((onde) => quais.includes(onde)).flatMap((onde): Mancha[] => {
    if (onde === 'gas') return gasesEm(map.gas, piso, p)
    // O Terreno escondido esconde a textura, o penhasco, o abismo e o barranco.
    if (onde !== 'neblinaPintada' && onde !== 'ambientePintado' && !contextoDeCamadas(map).mestreVe('terreno')) return []
    if (onde === 'penhascos' || onde === 'abismoPintado' || onde === 'areaAlta') return [...terrenoEm(map, piso, p, onde)]
    const lista = pinceladasDe(map, piso, onde)
    return gestosEm(doPiso, lista, p).map((gesto) => ({ onde, ids: lista.filter((t) => ehPintada(t) && gestoDe(t.id) === gesto).map((t) => t.id) }))
  })
}

/** A mancha como está no mapa agora (um Ctrl+Z pode ter tirado um pedaço, ou ela inteira). A mesma, se nada mudou. */
export function manchaDeAgora(map: MapData, piso: number, m: Mancha): Mancha | null {
  if (m.onde === 'gas') return map.gas !== undefined && casasLigadas(map.gas, m.gas, piso, m.semente) !== null ? m : null
  if (m.onde === 'penhascos') return penhascoDaMancha(map, piso, m) === null ? null : m
  if (!('ids' in m)) return quadradosDaMancha(map, piso, m) === null ? null : m
  const ids = pinceladasDaMancha(map, piso, m).map((t) => t.id)
  return ids.length === 0 ? null : ids.length === m.ids.length ? m : { ...m, ids }
}

export const mesmaMancha = (a: Mancha, b: Mancha, map: MapData, piso: number): boolean => {
  if (a.onde === 'gas' && b.onde === 'gas') return a.gas === b.gas && map.gas !== undefined && (casasLigadas(map.gas, a.gas, piso, a.semente) ?? []).some(([c, l]) => c === b.semente[0] && l === b.semente[1])
  if (a.onde === 'penhascos' && b.onde === 'penhascos') return a.id === b.id
  if (a.onde !== b.onde) return false
  if ('ids' in a && 'ids' in b) return a.ids[0] === b.ids[0]
  return 'semente' in a && a.onde !== 'gas' && 'semente' in b && (quadradosDaMancha(map, piso, a)?.casas ?? []).some(([x, y]) => x === b.semente[0] && y === b.semente[1])
}
