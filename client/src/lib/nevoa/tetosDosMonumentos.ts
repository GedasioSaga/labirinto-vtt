/**
 * O TETO DOS MONUMENTOS NO RECORTE (P57): cada corpo de um prédio da capital fecha o que está debaixo dele como o teto de uma sala, e todos
 * os do mesmo prédio abrem juntos quando um olho dela está lá dentro. Puro.
 */
import { dentroDoContorno } from '../../regras/cidade/contas'
import { dentroDoPredio, prediosDoMapa, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { cantosDoLugar, lugarDaVista } from '../../regras/cidade/modelos'
import type { MapData, RegionPoint } from '../../types/map'
import type { CasaVista, CidadeDoMapa } from '../../types/mapa/cidade'
import { NESTING_TOLERANCE } from '../roomNesting'
import { boxOf, type ClosedRoof } from './caixas'
import { cidadeInteira } from './cidadeParaJogador'

const NENHUM: readonly ClosedRoof[] = []
const prontos = new WeakMap<readonly PredioDaObra[], readonly ClosedRoof[]>()

export function tetosDosMonumentos(map: Pick<MapData, 'grid' | 'cidade'>): readonly ClosedRoof[] {
  if (map.cidade === undefined) return NENHUM
  const predios = prediosDoMapa(map)
  if (predios.length === 0) return NENHUM
  const antes = prontos.get(predios)
  if (antes !== undefined) return antes
  const tetos = predios.flatMap((predio, i) => predio.contornos.flatMap((contorno, k): ClosedRoof[] => {
    const box = boxOf(contorno)
    if (box === null) return []
    const { minX, minY, maxX, maxY } = box
    return [{ id: `monumento:${i}:${k}`, points: [...contorno], broken: false, predio, minX: minX - NESTING_TOLERANCE, minY: minY - NESTING_TOLERANCE, maxX: maxX + NESTING_TOLERANCE, maxY: maxY + NESTING_TOLERANCE }]
  }))
  prontos.set(predios, tetos)
  return tetos
}

const NENHUM_TETO: ReadonlySet<ClosedRoof> = new Set()

/**
 * Os tetos dos prédios que ela ainda não viu como estão: o que o mestre virou, levou ou pôs longe dela. Eles escondem o que há dentro, mas
 * não apagam o que ela já explorou ali nem a porta que ela lembra: o mapa dela não conta que algo mudou. `vistas` = o que ela tem da cidade.
 */
export function tetosQueElaNaoViu(tetos: readonly ClosedRoof[], vistas: Iterable<CasaVista>, cidade: CidadeDoMapa | undefined, grade: number): ReadonlySet<ClosedRoof> {
  const deMonumento = tetos.filter((t) => t.predio !== undefined)
  if (deMonumento.length === 0 || cidade === undefined) return NENHUM_TETO
  const { casas: agora } = cidadeInteira(cidade)
  const corpos = [...vistas].filter((c) => c.o !== undefined && agora.get(c.id) === c).map((c) => cantosDoLugar(lugarDaVista(c)))
  const vistos = new Set(deMonumento.filter(({ points }) => {
    const [x, y] = [points.reduce((s, p) => s + p.x, 0), points.reduce((s, p) => s + p.y, 0)].map((soma) => soma / points.length / grade)
    return corpos.some((P) => dentroDoContorno(P, x, y))
  }).map((t) => t.predio))
  return new Set(deMonumento.filter((t) => !vistos.has(t.predio)))
}

const lembradosProntos = new WeakMap<ReadonlyMap<string, CasaVista>, { readonly cidade: CidadeDoMapa | undefined; readonly grade: number; readonly tetos: readonly RegionPoint[][] }>()
const SEM_TETOS: readonly RegionPoint[][] = []

/** Os telhados das partes de monumento que ela lembra e que mudaram ou saíram longe dela: para ela, continuam no lugar. */
export function tetosQueElaLembra(vistas: ReadonlyMap<string, CasaVista> | undefined, cidade: CidadeDoMapa | undefined, grade: number): readonly RegionPoint[][] {
  if (vistas === undefined) return SEM_TETOS
  const antes = lembradosProntos.get(vistas)
  if (antes !== undefined && antes.cidade === cidade && antes.grade === grade) return antes.tetos
  const agora = cidade === undefined ? undefined : cidadeInteira(cidade).casas
  const casasVistas = [...vistas.values()].filter((c) => c.o !== undefined && agora?.get(c.id) !== c)
  const tetos = casasVistas.length === 0 ? SEM_TETOS : prediosDoMapa({ grid: grade, gradeDasCasas: grade, casasVistas }).flatMap((predio) => predio.contornos.map((contorno) => [...contorno]))
  lembradosProntos.set(vistas, { cidade, grade, tetos })
  return tetos
}

export const olhosDentroDe = (predio: PredioDaObra, olhos: readonly RegionPoint[]): boolean => olhos.some((o) => dentroDoPredio(predio, o))
