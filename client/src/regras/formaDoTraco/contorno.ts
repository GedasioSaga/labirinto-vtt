/**
 * A ÁREA DO GESTO NUM CONTORNO SÓ, em px de mundo: o que a sala, a região, o chão, a zona oculta, o abismo e a água guardam. O pincel que dá a volta
 * leva o miolo junto: nenhum desses dados tem buraco. Puro.
 */
import { formaDoTraco as contornosDoPincel } from '../../lib/agua/bancos'
import { simplificarAnel } from '../../lib/agua/pincel'
import { signedArea } from '../../lib/floorContour'
import type { RegionPoint } from '../../types/map'
import { caixaDosPontos, comprimento, cruzamentoDosTrechos, type Ponto } from '../cidade/contas'
import type { AreaDoTraco } from './formaDoTraco'
import type { Volta } from './voltas'

/** Cantos demais pesam em toda parede, toda visão e todo arquivo: o contorno perde detalhe até caber aqui. */
export const CANTOS_DO_CONTORNO = 96
/** O quanto a beira pode sair do lugar, em quadrados, para perder os pontos que sobram. */
const FOLGA_DA_BEIRA = 0.12
/** A ponta que passou do fecho é tremor; mais que esta fração da volta já é desenho. */
const PONTA_QUE_SOBRA = 0.2

/** O traço que atravessa o mapa é contado numa grade mais larga (até um quinto do pincel): na fina, soltar o ponteiro travava a tela. */
const CELULAS_DA_CONTA = 250_000
const CELULAS_NO_PINCEL = 5
/** `lib/agua/pincel.ts` conta em oitavos do quadrado que recebe. */
const CONTA_EM_OITAVOS = 8

function quadradoDaConta(traco: readonly Ponto[], tamanho: number): number {
  const [x0, y0, x1, y1] = caixaDosPontos(traco)
  const celula = Math.min(tamanho / CELULAS_NO_PINCEL, Math.sqrt(((x1 - x0 + tamanho) * (y1 - y0 + tamanho)) / CELULAS_DA_CONTA))
  return Math.max(1, celula * CONTA_EM_OITAVOS)
}

const arredondar = (v: number): number => Math.round(v * 10) / 10 + 0

/** A mão que fecha a volta costuma passar da linha onde começou: as duas pontas que sobram depois do cruzamento saem. */
export function semPontaPassada(volta: Volta): Ponto[] {
  const n = volta.length
  if (n < 4) return [...volta]
  const ate = [0]
  for (let k = 1; k < n; k += 1) ate.push(ate[k - 1] + comprimento(volta[k][0] - volta[k - 1][0], volta[k][1] - volta[k - 1][1]))
  const inteira = ate[n - 1] + comprimento(volta[0][0] - volta[n - 1][0], volta[0][1] - volta[n - 1][1])
  const sobra = inteira * PONTA_QUE_SOBRA
  for (let i = 0; i < n - 3 && ate[i] < sobra; i += 1) {
    for (let j = n - 2; j > i + 1 && inteira - ate[j + 1] < sobra; j -= 1) {
      const x = cruzamentoDosTrechos(volta[i], volta[i + 1], volta[j], volta[j + 1])
      if (x === null || ate[i] + comprimento(x[0] - volta[i][0], x[1] - volta[i][1]) + inteira - ate[j] - comprimento(x[0] - volta[j][0], x[1] - volta[j][1]) > sobra) continue
      return [x, ...volta.slice(i + 1, j + 1)]
    }
  }
  return [...volta]
}

/** Tira pontos até caber em `maximo`, dobrando a folga a cada volta. */
export function anelEnxuto(anel: readonly RegionPoint[], grid: number, maximo = CANTOS_DO_CONTORNO): RegionPoint[] {
  let folga = FOLGA_DA_BEIRA * grid
  let enxuto = anel.slice()
  while (enxuto.length > maximo) {
    enxuto = simplificarAnel(anel, folga)
    folga *= 2
  }
  return enxuto.map((p) => ({ x: arredondar(p.x), y: arredondar(p.y) }))
}

/** O contorno da área em px de mundo, com até `maximo` cantos; vazio = não há área. */
export function contornoDaArea(area: AreaDoTraco, grid: number, { maximo = CANTOS_DO_CONTORNO }: { readonly maximo?: number } = {}): RegionPoint[] {
  if (area.tipo === 'contorno') {
    const volta = area.voltas[0] ?? []
    return anelEnxuto(semPontaPassada(volta).map(([x, y]) => ({ x: x * grid, y: y * grid })), grid, maximo)
  }
  const aneis = contornosDoPincel(area.traco.map(([x, y]) => ({ x: x * grid, y: y * grid })), (area.tamanho / 2) * grid, grid * quadradoDaConta(area.traco, area.tamanho)).map((xy) =>
    Array.from({ length: xy.length / 2 }, (_, k): RegionPoint => ({ x: xy[k * 2], y: xy[k * 2 + 1] })),
  )
  const deFora = aneis.reduce<RegionPoint[]>((maior, anel) => (signedArea(anel) > Math.max(0, signedArea(maior)) ? anel : maior), [])
  return anelEnxuto(simplificarAnel(deFora, FOLGA_DA_BEIRA * grid), grid, maximo)
}

const lado = (a: RegionPoint, b: RegionPoint, p: RegionPoint): number => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))

/** O contorno passa por cima de si mesmo: não dá para dizer o que é dentro. Encostar não conta. */
export function seCruza(anel: readonly RegionPoint[]): boolean {
  const n = anel.length
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [anel[i], anel[(i + 1) % n]]
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue
      const [c, d] = [anel[j], anel[(j + 1) % n]]
      if (lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0) return true
    }
  }
  return false
}
