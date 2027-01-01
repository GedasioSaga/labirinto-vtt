/**
 * A PINTURA FEITA POR ÁREA (01/01/2027): a textura, a neblina e o clima guardam só um caminho com raio, e a área cheia é um vaivém. Pela
 * ponta do caminho, como um risco, ela não teria beira. Aqui o vaivém volta a ser a área que o mestre fez, e a zona oculta ou a sala
 * secreta que ele põe, cresce ou muda de lugar depois a corta na divisa, do mesmo jeito que corta a pintada depois
 * (`regras/formaDoTraco/porLugar.ts`). O mapa do mestre não muda. Puro.
 */
import type { RegionPoint } from '../../types/map'
import { comprimento, distanciaAoTrecho, type Ponto } from '../../regras/cidade/contas'
import { folgaDaBeira, pinceladasQueEnchem } from '../../regras/formaDoTraco/pinceladas'
import { pinturaPorLugar } from '../../regras/formaDoTraco/porLugar'
import { aplicarTraco, type Grade } from '../agua/pincel'
import { marchingSquares, pointInRing, signedArea } from '../floorContour'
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
    casas.add(`${Math.floor(pontos[i].x / lado)},${Math.floor(pontos[i].y / lado)}`)
    if (i > 0) andou += comprimento(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y)
  }
  return casas.size > 1 && casas.size * lado < CASAS_DO_RISCO * andou
}

/** Sem o meio das retas. Cada ponto é julgado só pelos dois vizinhos dele: o lado de fora sai o mesmo, seja qual for o de dentro. */
const semOMeioDasRetas = (anel: readonly RegionPoint[]): RegionPoint[] =>
  anel.filter((p, i) => {
    const [a, b] = [anel[(i + anel.length - 1) % anel.length], anel[(i + 1) % anel.length]]
    return distanciaAoTrecho(p.x, p.y, a.x, a.y, b.x, b.y) > NA_RETA_PX
  })

/** O contorno de fora do que o pincel cobre, pela grade do mapa: a mesma beira cai sempre nos mesmos pontos. */
function contornoDoCaminho(pontos: readonly RegionPoint[], raio: number, grid: number): RegionPoint[] {
  const caixa = boxOf(pontos)
  if (caixa === null) return []
  let passo = grid / PARTES_DA_CASA
  while (((caixa.maxX - caixa.minX + 2 * raio) / passo) * ((caixa.maxY - caixa.minY + 2 * raio) / passo) > CONTAS_NO_MAXIMO) passo *= 2
  // Uma moldura de duas contas em volta de tudo: todo anel fecha.
  const [i0, j0] = [Math.floor((caixa.minX - raio) / passo) - 2, Math.floor((caixa.minY - raio) / passo) - 2]
  const g: Grade = { x0: i0 * passo, y0: j0 * passo, passo, cols: Math.ceil((caixa.maxX + raio) / passo) + 3 - i0, rows: Math.ceil((caixa.maxY + raio) / passo) + 3 - j0 }
  const valores = new Float32Array(g.cols * g.rows).fill(2 * passo)
  aplicarTraco(valores, g, pontos, raio, true)
  const aneis = marchingSquares(valores, g.cols, g.rows, g.x0, g.y0, passo)
  return semOMeioDasRetas(aneis.reduce<RegionPoint[]>((maior, anel) => (Math.abs(signedArea(anel)) > Math.abs(signedArea(maior)) ? anel : maior), []).map(emDecimos))
}

const contornos = new WeakMap<readonly RegionPoint[], RegionPoint[] | null>()
/** O contorno da área que esta pintura enche, em px; `null` = é um risco. */
export function contornoDaPintura(t: Pintura, grid: number): RegionPoint[] | null {
  const pronto = contornos.get(t.pontos)
  if (pronto !== undefined) return pronto
  const contorno = ehAreaCheia(t) ? contornoDoCaminho(t.pontos, folgaDaBeira(t.raio / grid) * grid, grid) : []
  const area = contorno.length < 3 ? null : contorno
  contornos.set(t.pontos, area)
  return area
}

/** O anel a partir do ponto mais alto: a volta começa no mesmo lugar, seja qual for o lado de dentro. */
function doPontoMaisAlto(anel: readonly RegionPoint[]): RegionPoint[] {
  const k = anel.reduce((melhor, p, i) => (p.y < anel[melhor].y || (p.y === anel[melhor].y && p.x < anel[melhor].x) ? i : melhor), 0)
  return [...anel.slice(k), ...anel.slice(0, k)]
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
