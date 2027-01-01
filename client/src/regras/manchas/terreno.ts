/**
 * O TERRENO ESCOLHIDO UM POR UM (01/01/2027): o risco do penhasco da costa, e o pedaço ligado do abismo por pincel e da parte alta do barranco, que moram
 * em quadrados. As rampas da parte alta vão com ela. Puro.
 */
import { comAbismoPintado } from '../../lib/abismoPintado'
import { comBarranco, geosDoBarranco } from '../../lib/barranco'
import { comPenhascos } from '../../lib/penhasco'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { relevoLigado } from '../../lib/relevo'
import { limitar } from '../../lib/texturas'
import type { AlturaDoBarranco, AlturaDoPenhasco, BrilhoDoAbismo, MapData, MaterialDoBarranco, RampaDeBarranco, RegionPoint, TracoDePenhasco } from '../../types/map'
import { distanciaAoTrecho } from '../cidade/contas'
import type { Casa } from '../gas'

export type OndeHaQuadrados = 'abismoPintado' | 'areaAlta'
/** O pedaço ligado: o quadrado `semente` diz qual. */
export interface ManchaDeQuadrados {
  readonly onde: OndeHaQuadrados
  readonly semente: Casa
}
/** Um risco do pincel de penhasco. */
export interface ManchaDePenhasco {
  readonly onde: 'penhascos'
  readonly id: string
}
export type ManchaDoTerreno = ManchaDeQuadrados | ManchaDePenhasco

export interface MudaNoTerreno {
  /** `null` = sem brilho. */
  readonly brilho?: BrilhoDoAbismo | null
  /** `null` = o material sai do chão pintado. */
  readonly material?: MaterialDoBarranco | null
  readonly alturaDaArea?: AlturaDoBarranco
  readonly alturaDoPenhasco?: AlturaDoPenhasco
  /** O raio do pincel, em px do mapa. */
  readonly raio?: number
}
interface TerrenoMexido {
  readonly map: MapData
  readonly mancha: ManchaDoTerreno | null
  readonly aviso: string | null
}

interface Quadriculado {
  readonly quadrado: number
  readonly origem: RegionPoint
  readonly quadrados: readonly { readonly x: number; readonly y: number; readonly piso?: number }[]
}
const JA_OCUPADO: Readonly<Record<OndeHaQuadrados, string>> = { abismoPintado: 'Ali já há outro buraco. Solte num lugar livre.', areaAlta: 'Ali já há outra parte alta. Solte num lugar livre.' }
const SEM_VAGA = 'Não há lugar livre ao lado para a cópia.'
/** A rampa fica na parede, na beira do quadrado: até isto do meio dele, ela é da parte alta. */
const PERTO_DA_BEIRA_EM_QUADRADOS = 1.6

const quadriculadoDe = (map: MapData, onde: OndeHaQuadrados): Quadriculado | undefined => (onde === 'abismoPintado' ? map.abismoPintado : map.barranco)
/** Um número só por quadrado, também nos de antes do zero. */
const chave = (x: number, y: number): number => (y + 500_000) * 1_000_000 + x + 500_000

function quadradoEm({ quadrado, origem }: Quadriculado, p: RegionPoint): Casa {
  return [Math.floor((p.x - origem.x) / quadrado), Math.floor((p.y - origem.y) / quadrado)]
}

/** Os quadrados do pedaço ligado, e o lado e o canto deles. `null` = não está mais no mapa. */
export function quadradosDaMancha(map: MapData, piso: number, { onde, semente }: ManchaDeQuadrados): { readonly casas: readonly Casa[]; readonly lado: number; readonly origem: RegionPoint } | null {
  const grade = quadriculadoDe(map, onde)
  if (grade === undefined) return null
  const faltam = new Set(grade.quadrados.filter((q) => pisoDe(q) === piso).map((q) => chave(q.x, q.y)))
  if (!faltam.delete(chave(semente[0], semente[1]))) return null
  const casas: Casa[] = [semente]
  // A lista cresce enquanto anda: o quadrado na diagonal também encosta, como o olho vê.
  for (let k = 0; k < casas.length; k += 1) {
    const [x, y] = casas[k]
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (faltam.delete(chave(x + dx, y + dy))) casas.push([x + dx, y + dy])
  }
  return { casas, lado: grade.quadrado, origem: grade.origem }
}

const noRisco = ({ pontos, raio }: TracoDePenhasco, p: RegionPoint): boolean =>
  pontos.length === 1 ? Math.hypot(p.x - pontos[0].x, p.y - pontos[0].y) <= raio : pontos.some((b, i) => i > 0 && distanciaAoTrecho(p.x, p.y, pontos[i - 1].x, pontos[i - 1].y, b.x, b.y) <= raio)

/** O que há deste tipo debaixo do ponto, o de cima primeiro. O penhasco só aparece com o relevo da cena ligado. */
export function terrenoEm(map: MapData, piso: number, p: RegionPoint, onde: ManchaDoTerreno['onde']): readonly ManchaDoTerreno[] {
  if (onde === 'penhascos') {
    const achados: ManchaDePenhasco[] = []
    for (const t of relevoLigado(map) ? (map.penhascos ?? []).filter((x) => pisoDe(x) === piso).reverse() : []) {
      if (!noRisco(t, p)) continue
      if (t.modo === 'apagar') break
      achados.push({ onde, id: t.id })
    }
    return achados
  }
  const grade = quadriculadoDe(map, onde)
  if (grade === undefined) return []
  const semente = quadradoEm(grade, p)
  return grade.quadrados.some((q) => q.x === semente[0] && q.y === semente[1] && pisoDe(q) === piso) ? [{ onde, semente }] : []
}

export const penhascoDaMancha = (map: MapData, piso: number, { id }: ManchaDePenhasco): TracoDePenhasco | null => map.penhascos?.find((t) => t.id === id && pisoDe(t) === piso) ?? null

/* ------------------------------------------------------------ quadrados */

/** As rampas na beira destes quadrados. As dos riscos ficam. */
function rampasDela(map: MapData, piso: number, casas: readonly Casa[]): readonly RampaDeBarranco[] {
  const b = map.barranco
  if (b === undefined || b.rampas.length === 0) return []
  const daArea = new Set(geosDoBarranco(b, piso, map.grid).filter((g) => g.tipo === 'area').flatMap((g) => g.vaos.map((v) => v.rampaId)))
  const perto = PERTO_DA_BEIRA_EM_QUADRADOS * b.quadrado
  return b.rampas.filter((r) => daArea.has(r.id) && casas.some(([x, y]) => Math.hypot(b.origem.x + (x + 0.5) * b.quadrado - r.x, b.origem.y + (y + 0.5) * b.quadrado - r.y) <= perto))
}

interface Passo {
  readonly dc: number
  readonly dl: number
  /** As casas que ficam no lugar de antes (a cópia). */
  readonly fica: boolean
}

/** O mapa com estes quadrados, e as rampas deles, em outro lugar. */
function comQuadradosEm(map: MapData, piso: number, m: ManchaDeQuadrados, casas: readonly Casa[], { dc, dl, fica }: Passo, novoId: () => string): MapData {
  const dela = new Set(casas.map(([x, y]) => chave(x, y)))
  const ehDela = (q: { readonly x: number; readonly y: number; readonly piso?: number }): boolean => pisoDe(q) === piso && dela.has(chave(q.x, q.y))
  const naNova = <T extends { readonly x: number; readonly y: number; readonly piso?: number }>(lista: readonly T[]): T[] => {
    const levados = lista.filter(ehDela).map((q) => ({ ...q, x: q.x + dc, y: q.y + dl }))
    return [...(fica ? lista : lista.filter((q) => !ehDela(q))), ...levados]
  }
  if (m.onde === 'abismoPintado') return map.abismoPintado === undefined ? map : comAbismoPintado(map, { ...map.abismoPintado, quadrados: naNova(map.abismoPintado.quadrados) })
  const b = map.barranco
  if (b === undefined) return map
  const rampas = rampasDela(map, piso, casas)
  const levadas = rampas.map((r) => ({ ...r, ...(fica ? { id: novoId() } : {}), x: r.x + dc * b.quadrado, y: r.y + dl * b.quadrado }))
  const ids = new Set(fica ? [] : rampas.map((r) => r.id))
  return comBarranco(map, { ...b, quadrados: naNova(b.quadrados), rampas: [...b.rampas.filter((r) => !ids.has(r.id)), ...levadas] })
}

const limitesDas = (casas: readonly Casa[]): readonly [number, number, number, number] =>
  casas.reduce<readonly [number, number, number, number]>(([x0, y0, x1, y1], [x, y]) => [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)], [Infinity, Infinity, -Infinity, -Infinity])

/** O primeiro e o último quadrado que cabem no mapa, de lado e de alto. */
function bordasDoMapa(map: MapData, lado: number, origem: RegionPoint): readonly [number, number, number, number] {
  return [Math.ceil(-origem.x / lado), Math.ceil(-origem.y / lado), Math.floor((map.width * map.grid - origem.x) / lado) - 1, Math.floor((map.height * map.grid - origem.y) / lado) - 1]
}

function livreEm(map: MapData, piso: number, m: ManchaDeQuadrados, casas: readonly Casa[], [dc, dl]: Casa, semEla: boolean): boolean {
  const dela = new Set(semEla ? casas.map(([x, y]) => chave(x, y)) : [])
  const ocupados = new Set((quadriculadoDe(map, m.onde)?.quadrados ?? []).filter((q) => pisoDe(q) === piso && !dela.has(chave(q.x, q.y))).map((q) => chave(q.x, q.y)))
  return casas.every(([x, y]) => !ocupados.has(chave(x + dc, y + dl)))
}

const nada = (): string => ''

export function levarTerreno(map: MapData, piso: number, m: ManchaDoTerreno, dx: number, dy: number): TerrenoMexido {
  if (m.onde === 'penhascos') {
    const t = penhascoDaMancha(map, piso, m)
    if (t === null) return { map, mancha: null, aviso: null }
    const levado = { ...t, pontos: t.pontos.map(({ x, y }) => ({ x: x + dx, y: y + dy })) }
    // Por último na lista: um apagado antigo do lugar novo não some com ele.
    return { map: comPenhascos(map, [...(map.penhascos ?? []).filter((x) => x.id !== m.id), levado]), mancha: m, aviso: null }
  }
  const dela = quadradosDaMancha(map, piso, m)
  if (dela === null) return { map, mancha: null, aviso: null }
  const [x0, y0, x1, y1] = limitesDas(dela.casas)
  const [bx0, by0, bx1, by1] = bordasDoMapa(map, dela.lado, dela.origem)
  const dc = limitar(Math.round(dx / dela.lado), Math.min(0, bx0 - x0), Math.max(0, bx1 - x1))
  const dl = limitar(Math.round(dy / dela.lado), Math.min(0, by0 - y0), Math.max(0, by1 - y1))
  if (dc === 0 && dl === 0) return { map, mancha: m, aviso: null }
  if (dc > 1e9 && !livreEm(map, piso, m, dela.casas, [dc, dl], true)) return { map, mancha: m, aviso: JA_OCUPADO[m.onde] }
  return { map: comQuadradosEm(map, piso, m, dela.casas, { dc, dl, fica: false }, nada), mancha: { ...m, semente: [m.semente[0] + dc, m.semente[1] + dl] }, aviso: null }
}

export function copiarTerreno(map: MapData, piso: number, m: ManchaDoTerreno, novoId: () => string): TerrenoMexido {
  if (m.onde === 'penhascos') {
    const t = penhascoDaMancha(map, piso, m)
    if (t === null) return { map, mancha: null, aviso: null }
    const copia = { ...t, id: novoId(), pontos: t.pontos.map(({ x, y }) => ({ x: x + map.grid, y: y + map.grid })) }
    return { map: comPenhascos(map, [...(map.penhascos ?? []), copia]), mancha: { ...m, id: copia.id }, aviso: null }
  }
  const dela = quadradosDaMancha(map, piso, m)
  if (dela === null) return { map, mancha: null, aviso: null }
  const [x0, y0, x1, y1] = limitesDas(dela.casas)
  const [bx0, by0, bx1, by1] = bordasDoMapa(map, dela.lado, dela.origem)
  const [largo, alto] = [x1 - x0 + 2, y1 - y0 + 2]
  const lados: readonly Casa[] = [[largo, 0], [0, alto], [-largo, 0], [0, -alto]]
  const lugar = lados.find(([dc, dl]) => x0 + dc >= bx0 && y0 + dl >= by0 && x1 + dc <= bx1 && y1 + dl <= by1 && livreEm(map, piso, m, dela.casas, [dc, dl], false))
  if (lugar === undefined) return { map, mancha: m, aviso: SEM_VAGA }
  const [dc, dl] = lugar
  return { map: comQuadradosEm(map, piso, m, dela.casas, { dc, dl, fica: true }, novoId), mancha: { ...m, semente: [m.semente[0] + dc, m.semente[1] + dl] }, aviso: null }
}

export function apagarTerreno(map: MapData, piso: number, m: ManchaDoTerreno): MapData {
  if (m.onde === 'penhascos') return comPenhascos(map, (map.penhascos ?? []).filter((t) => t.id !== m.id))
  const casas = quadradosDaMancha(map, piso, m)?.casas ?? []
  const dela = new Set(casas.map(([x, y]) => chave(x, y)))
  const fica = (q: { readonly x: number; readonly y: number; readonly piso?: number }): boolean => pisoDe(q) !== piso || !dela.has(chave(q.x, q.y))
  if (m.onde === 'abismoPintado') return map.abismoPintado === undefined ? map : comAbismoPintado(map, { ...map.abismoPintado, quadrados: map.abismoPintado.quadrados.filter(fica) })
  if (map.barranco === undefined) return map
  const rampas = new Set(rampasDela(map, piso, casas).map((r) => r.id))
  return comBarranco(map, { ...map.barranco, quadrados: map.barranco.quadrados.filter(fica), rampas: map.barranco.rampas.filter((r) => !rampas.has(r.id)) })
}

/** O campo que volta ao de sempre sai do arquivo. */
function comCampo<T extends object, K extends keyof T>(t: T, campo: K, valor: T[K] | null | undefined): T {
  if (valor === undefined || (valor ?? undefined) === t[campo]) return t
  const copia = { ...t }
  if (valor === null) delete copia[campo]
  else copia[campo] = valor
  return copia
}

export function mudarTerreno(map: MapData, piso: number, m: ManchaDoTerreno, { brilho, material, alturaDaArea, alturaDoPenhasco, raio }: MudaNoTerreno): MapData {
  if (m.onde === 'penhascos') {
    const muda = (t: TracoDePenhasco): TracoDePenhasco => comCampo(raio === undefined || raio === t.raio ? t : { ...t, raio }, 'altura', alturaDoPenhasco === 'medio' ? null : alturaDoPenhasco)
    const lista = (map.penhascos ?? []).map((t) => (t.id === m.id ? muda(t) : t))
    return lista.every((t, i) => t === map.penhascos?.[i]) ? map : comPenhascos(map, lista)
  }
  const dela = new Set((quadradosDaMancha(map, piso, m)?.casas ?? []).map(([x, y]) => chave(x, y)))
  const ehDela = (q: { readonly x: number; readonly y: number; readonly piso?: number }): boolean => pisoDe(q) === piso && dela.has(chave(q.x, q.y))
  if (m.onde === 'abismoPintado') {
    const pintado = map.abismoPintado
    if (pintado === undefined) return map
    const quadrados = pintado.quadrados.map((q) => (ehDela(q) ? comCampo(q, 'brilho', brilho) : q))
    return quadrados.every((q, i) => q === pintado.quadrados[i]) ? map : comAbismoPintado(map, { ...pintado, quadrados })
  }
  const b = map.barranco
  if (b === undefined) return map
  const quadrados = b.quadrados.map((q) => {
    if (!ehDela(q)) return q
    const novo = comCampo(q, 'material', material)
    return alturaDaArea === undefined || novo.alturas.every((a) => a === alturaDaArea) ? novo : { ...novo, alturas: novo.alturas.map(() => alturaDaArea) }
  })
  return quadrados.every((q, i) => q === b.quadrados[i]) ? map : comBarranco(map, { ...b, quadrados })
}
