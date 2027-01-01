/**
 * SOMAR E TIRAR UM PEDAÇO DE UM CONTORNO QUE JÁ EXISTE, com o pincel, em px de mundo. A mesma conta do "Mais água / Menos água" (`lib/agua/pincel.ts`),
 * para contorno de canto vivo: o canto onde o pincel não passou fica onde estava. Puro.
 */
import { aplicarTraco, campoDoContorno, gradeQueCobre, simplificarAnel } from '../../lib/agua/pincel'
import { marchingSquares, signedArea } from '../../lib/floorContour'
import type { RegionPoint } from '../../types/map'
import { caixaDosPontos, distanciaAoTrecho } from '../cidade/contas'
import { anelEnxuto, CANTOS_SEM_PAREDE, FOLGA_NO_PINCEL } from './contorno'

export interface ContornoMexido {
  /** Os pedaços que sobraram, do maior para o menor; vazio = o pincel tirou tudo. */
  readonly pedacos: RegionPoint[][]
  /** O pincel abriu um buraco no meio, que o contorno não guarda. */
  readonly buraco: boolean
  /** O contorno novo tem cantos demais, e perder algum entortaria a área: nada a gravar. */
  readonly comprido: boolean
}

/** Farelo menor que isto, em quadrados, não conta nem como pedaço nem como buraco. */
const PEDACO_QUE_CONTA = 0.5

/** A grade come a quina do canto: onde o pincel não chegou, o canto de antes volta ao lugar. */
function comOsCantosDeAntes(anel: readonly RegionPoint[], antes: readonly RegionPoint[], intocado: (p: RegionPoint) => boolean, perto: number): RegionPoint[] {
  return antes.filter(intocado).reduce<RegionPoint[]>((atual, canto) => {
    const fora = atual.map((p) => Math.hypot(p.x - canto.x, p.y - canto.y) > perto)
    if (!fora.includes(false)) return atual
    // O canto entra no lugar do primeiro ponto da quina comida; a quina pode estar partida entre o fim e o começo do anel.
    const inicio = fora.findIndex((v, k) => !v && fora[(k + fora.length - 1) % fora.length])
    return atual.flatMap((p, k) => (k === inicio ? [canto] : fora[k] ? [p] : []))
  }, anel.slice())
}

/** `anel` com o traço do pincel a mais, ou a menos (`tira`). */
export function mexerNoContorno(anel: readonly RegionPoint[], traco: readonly RegionPoint[], raio: number, tira: boolean, grid: number): ContornoMexido {
  if (anel.length < 3 || traco.length === 0) return { pedacos: [anel.slice()], buraco: false, comprido: false }
  const [minX, minY, maxX, maxY] = caixaDosPontos((tira ? anel : [...anel, ...traco]).map((p) => [p.x, p.y] as const))
  const g = gradeQueCobre({ minX, minY, maxX, maxY }, grid, tira ? 0 : raio)
  const valores = campoDoContorno(anel.flatMap((p) => [p.x, p.y]), g, 2 * g.passo)
  aplicarTraco(valores, g, traco, raio, !tira)
  const aneis = marchingSquares(valores, g.cols, g.rows, g.x0, g.y0, g.passo)
    .map((pontos) => ({ pontos, area: signedArea(pontos) }))
    .filter(({ area }) => Math.abs(area) >= PEDACO_QUE_CONTA * grid * grid)
    .sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  // O de fora tem o sinal do maior; o de sinal oposto é buraco.
  const deFora = aneis.filter(({ area }) => Math.sign(area) === Math.sign(aneis[0].area))
  const intocado = (p: RegionPoint): boolean => traco.every((b, k) => {
    const a = traco[Math.max(0, k - 1)]
    return distanciaAoTrecho(p.x, p.y, a.x, a.y, b.x, b.y) > raio + 2 * g.passo
  })
  // O contorno que já tinha cantos demais continua podendo mudar: o limite dele é o que ele tinha.
  const maximo = Math.max(CANTOS_SEM_PAREDE, anel.length)
  const pedacos = deFora.map(({ pontos }) => anelEnxuto(comOsCantosDeAntes(simplificarAnel(pontos, g.passo * 0.6), anel, intocado, 2 * g.passo), grid, maximo, raio * FOLGA_NO_PINCEL))
  const cabem = pedacos.filter((p) => p !== null)
  return { pedacos: cabem, buraco: deFora.length < aneis.length, comprido: cabem.length < pedacos.length }
}
