/**
 * A PINTURA FEITA POR ÁREA (01/01/2027): a textura, a neblina e o clima guardam só um caminho com raio, e a área cheia é um vaivém. Pela
 * ponta do caminho, como um risco, ela não teria beira. Aqui o vaivém volta a ser a área que o mestre fez, e a zona oculta ou a sala
 * secreta que ele põe, cresce ou muda de lugar depois a corta na divisa, do mesmo jeito que corta a pintada depois
 * (`regras/formaDoTraco/porLugar.ts`). E a que ela vê em parte vai com um pincel que não muda com o tamanho da área (`comPincelDaGrade`). O mapa do mestre não muda. Puro.
 */
import type { RegionPoint } from '../../types/map'
import { comprimento, distanciaAoTrecho, type Ponto } from '../../regras/cidade/contas'
import { folgaDaBeira, pinceladasNaGrade, pinceladasQueEnchem } from '../../regras/formaDoTraco/pinceladas'
import { pinturaPorLugar } from '../../regras/formaDoTraco/porLugar'
import { aplicarTraco, type Grade } from '../agua/pincel'
import { marchingSquares, pointInRing, signedArea } from '../floorContour'
import { type Conhecido, talvezConhecido } from '../conhecidoPorCaixa'
import { boxOf } from './caixas'
import { regionOutsideZones, zonesRevealedByOutline, type ZoneProbe } from './recorteNaZona'

export interface Pintura {
  readonly id: string
  readonly pontos: RegionPoint[]
  readonly raio: number
}

/** O vaivém passa de raio em raio, e volta pela beira: as casas da largura do pincel que ele visita são poucas para o tanto que ele anda. */
const CASAS_DO_RISCO = 0.75
/** Até quanto a área só encosta no lugar, em casas: o contorno dela é refeito do caminho, e não sai exato. */
const ENCOSTA = 0.25
/** O quanto a beira refeita pode estar fora do lugar, em casas. */
const TREMOR = 0.02

/** Quantas partes da casa tem a conta do contorno, e o teto de contas: a pintura do mapa inteiro é contada mais larga. */
const PARTES_DA_CASA = 8
const CONTAS_NO_MAXIMO = 1_000_000
/** O contorno vai em décimos de px: o resto é sobra da conta, e mudaria com o que há longe dali. */
const DECIMOS = 10
/** O ponto que sai da reta entre os dois vizinhos menos que isto, em px, não diz nada. */
const NA_RETA_PX = 0.15
const emDecimos = ({ x, y }: RegionPoint): RegionPoint => ({ x: Math.round(x * DECIMOS) / DECIMOS, y: Math.round(y * DECIMOS) / DECIMOS })

function ehAreaCheia({ pontos, raio }: Pintura): boolean {
  const lado = raio * 2
  const casas = new Set<string>()
  let andou = 0
  for (let i = 0; i < pontos.length; i += 1) {
    const [a, b] = [pontos[Math.max(0, i - 1)], pontos[i]]
    const anda = comprimento(b.x - a.x, b.y - a.y)
    andou += anda
    // O risco depressa deixa pontos longe um do outro: conta também por onde ele passou entre os dois.
    const n = Math.max(1, Math.ceil(anda / raio))
    for (let k = 1; k <= n; k += 1) casas.add(`${Math.floor((a.x + ((b.x - a.x) * k) / n) / lado)},${Math.floor((a.y + ((b.y - a.y) * k) / n) / lado)}`)
  }
  return casas.size > 1 && casas.size * lado < CASAS_DO_RISCO * andou
}

/** Sem o meio das retas. Cada ponto é julgado só pelos dois vizinhos dele: o lado de fora sai o mesmo, seja qual for o de dentro. */
const semOMeioDasRetas = (anel: readonly RegionPoint[]): RegionPoint[] =>
  anel.filter((p, i) => {
    const [a, b] = [anel[(i + anel.length - 1) % anel.length], anel[(i + 1) % anel.length]]
    return distanciaAoTrecho(p.x, p.y, a.x, a.y, b.x, b.y) > NA_RETA_PX
  })

/** As voltas do que o pincel cobre, a de fora primeiro e depois os buracos, pela grade do mapa: a mesma beira cai sempre nos mesmos pontos. */
function voltasDoCaminho(pontos: readonly RegionPoint[], raio: number, grid: number): RegionPoint[][] {
  const caixa = boxOf(pontos)
  if (caixa === null) return []
  let passo = grid / PARTES_DA_CASA
  while (((caixa.maxX - caixa.minX + 2 * raio) / passo) * ((caixa.maxY - caixa.minY + 2 * raio) / passo) > CONTAS_NO_MAXIMO) passo *= 2
  // Uma moldura de duas contas em volta de tudo: todo anel fecha.
  const [i0, j0] = [Math.floor((caixa.minX - raio) / passo) - 2, Math.floor((caixa.minY - raio) / passo) - 2]
  const g: Grade = { x0: i0 * passo, y0: j0 * passo, passo, cols: Math.ceil((caixa.maxX + raio) / passo) + 3 - i0, rows: Math.ceil((caixa.maxY + raio) / passo) + 3 - j0 }
  const valores = new Float32Array(g.cols * g.rows).fill(2 * passo)
  aplicarTraco(valores, g, pontos, raio, true)
  return marchingSquares(valores, g.cols, g.rows, g.x0, g.y0, passo)
    .map((anel) => ({ anel, area: Math.abs(signedArea(anel)) }))
    .sort((a, b) => b.area - a.area)
    .map(({ anel }) => semOMeioDasRetas(anel.map(emDecimos)))
    .filter((anel) => anel.length >= 3)
}

const voltas = new WeakMap<readonly RegionPoint[], readonly RegionPoint[][]>()
/** As voltas da área que esta pintura enche, em px: a de fora e os buracos. Nenhuma = é um risco. */
function voltasDaPintura(t: Pintura, grid: number): readonly RegionPoint[][] {
  const prontas = voltas.get(t.pontos)
  if (prontas !== undefined) return prontas
  const novas = ehAreaCheia(t) ? voltasDoCaminho(t.pontos, folgaDaBeira(t.raio / grid) * grid, grid) : []
  voltas.set(t.pontos, novas)
  return novas
}

/** O contorno da área que esta pintura enche, em px; `null` = é um risco. */
export const contornoDaPintura = (t: Pintura, grid: number): RegionPoint[] | null => voltasDaPintura(t, grid)[0] ?? null

/** O anel a partir do ponto mais alto: a volta começa no mesmo lugar, seja qual for o lado de dentro. */
function doPontoMaisAlto(anel: readonly RegionPoint[]): RegionPoint[] {
  const k = anel.reduce((melhor, p, i) => (p.y < anel[melhor].y || (p.y === anel[melhor].y && p.x < anel[melhor].x) ? i : melhor), 0)
  return [...anel.slice(k), ...anel.slice(0, k)]
}

const ehPintura = <T extends object>(t: T): t is T & Pintura => 'pontos' in t && 'raio' in t
/** A beira refeita treme um fio com o pincel que a pintou: a marca mais perto é a mesma para todos. */
const MARCAS_DA_CASA = 50
const naMarca = (v: number): number => Math.round(v * MARCAS_DA_CASA) / MARCAS_DA_CASA

const naGrade = new WeakMap<readonly RegionPoint[], readonly Omit<Pintura, 'id'>[]>()
/**
 * As pintadas por área com o pincel contado do mapa, para o corte do que ela conhece: o raio, as fileiras e os pontos da que ela vê em parte são os mesmos,
 * seja qual for o tamanho dela. O risco vai como foi feito, e a longe de tudo o que ela conhece não faz conta: o corte a tira.
 */
export function comPincelDaGrade<T extends { readonly id: string }>(lista: readonly T[] | undefined, grid: number, conhece: Conhecido): T[] | undefined {
  return lista?.flatMap((t): T[] => {
    if (!ehPintura(t)) return [t]
    const caixa = boxOf(t.pontos)
    if (caixa === null || !talvezConhecido(conhece, { minX: caixa.minX - t.raio, maxX: caixa.maxX + t.raio, minY: caixa.minY - t.raio, maxY: caixa.maxY + t.raio })) return [t]
    let pedacos = naGrade.get(t.pontos)
    if (pedacos === undefined) {
      const [fora, ...buracos] = voltasDaPintura(t, grid).map((anel) => doPontoMaisAlto(anel).map(({ x, y }): Ponto => [naMarca(x / grid), naMarca(y / grid)]))
      pedacos = fora === undefined ? [] : pinceladasNaGrade(fora, buracos, t.raio / grid, TREMOR).map(({ pontos, raio }) => ({ raio: raio * grid, pontos: pontos.map(([x, y]) => ({ x: x * grid, y: y * grid })) }))
      naGrade.set(t.pontos, pedacos)
    }
    return pedacos.length === 0 ? [t] : pedacos.map((pedaco, k) => ({ ...t, ...pedaco, id: k === 0 ? t.id : `${t.id}~${k}` }))
  })
}

/** Conta do que é reta, em px. */
const QUASE_NADA = 1e-6
/** O corte devolve um ponto a cada quarto de raio: na área já cortada bastam as pontas das fileiras, que o desenho é o mesmo. */
export function soAsPontasDasFileiras<T extends object>(lista: T[] | undefined): T[] | undefined {
  return lista?.map((t) => {
    if (!ehPintura(t) || !ehAreaCheia(t)) return t
    const segueReto = (a: RegionPoint, p: RegionPoint, b: RegionPoint): boolean => {
      const [ax, ay, bx, by] = [p.x - a.x, p.y - a.y, b.x - p.x, b.y - p.y]
      return Math.abs(ax * by - ay * bx) < QUASE_NADA && ax * bx + ay * by > 0
    }
    return { ...t, pontos: t.pontos.filter((p, i, { [i - 1]: a, [i + 1]: b }) => a === undefined || b === undefined || !segueReto(a, p, b)) }
  })
}

/** A área como sai: a MESMA, se só atravessa o lugar ou o tem dentro dela; a que acaba lá, só até a divisa, numa pintura por pedaço. */
export function pinturaAteADivisa<T extends Pintura>(t: T, contorno: RegionPoint[], lugares: readonly ZoneProbe[], grid: number): readonly T[] {
  const entra = zonesRevealedByOutline(contorno, lugares, grid * ENCOSTA)
  if (entra.length === 0) return [t]
  const fora = regionOutsideZones(contorno, entra)
  if (fora === null) return []
  const emCasas = (anel: readonly RegionPoint[]): Ponto[] => anel.map(({ x, y }): Ponto => [x / grid, y / grid])
  // O lugar torto deixa também um pedaço de fora atrás da divisa reta: ele vai à parte, como na pintada depois.
  const atras = pinturaPorLugar({ tipo: 'contorno', voltas: [emCasas(contorno)] }, entra.map(({ ring }) => ring), grid).deFora.filter(({ pontos: [[x, y]] }) => !pointInRing({ x: x * grid, y: y * grid }, fora))
  return [...pinceladasQueEnchem({ tipo: 'contorno', voltas: [emCasas(doPontoMaisAlto(fora.map(emDecimos)))] }, undefined, Infinity, TREMOR), ...atras].map(({ pontos, raio }, k) => ({ ...t, id: k === 0 ? t.id : `${t.id}~${k}`, raio: raio * grid, pontos: pontos.map(([x, y]) => ({ x: x * grid, y: y * grid })) }))
}
