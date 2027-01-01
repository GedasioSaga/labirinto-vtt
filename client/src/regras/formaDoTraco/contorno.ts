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

/** Cantos demais pesam em toda parede, toda visão e todo arquivo. Na sala e na parede, cada canto é uma parede. */
export const CANTOS_COM_PAREDE = 128
export const CANTOS_SEM_PAREDE = 240
/** O que a tela diz quando o traço do pincel não cabe num contorno só. */
export const TRACO_COMPRIDO = 'Esse traço ficou comprido demais para uma área só. Faça em partes.'
/** O quanto a beira pode sair do lugar, em quadrados, para perder os pontos que sobram. */
const FOLGA_DA_BEIRA = 0.12
/** O mesmo no traço comprido do pincel, em raios dele: mais que isto e o corredor sai torto. */
export const FOLGA_NO_PINCEL = 0.2
/** Lados de cada ponta redonda da linha reta. */
const LADOS_DA_PONTA = 12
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

const noArquivo = (anel: readonly RegionPoint[]): RegionPoint[] => anel.map((p) => ({ x: arredondar(p.x), y: arredondar(p.y) }))

/** Tira pontos até caber em `maximo`, dobrando a folga a cada volta. `null` = nem com a beira saindo `folgaMaxima` px do lugar cabe. */
export function anelEnxuto(anel: readonly RegionPoint[], grid: number, maximo: number, folgaMaxima: number): RegionPoint[] | null {
  const teto = Math.max(folgaMaxima, FOLGA_DA_BEIRA * grid)
  let [enxuto, folga] = [anel, FOLGA_DA_BEIRA * grid]
  while (enxuto.length > maximo) {
    if (folga > teto) return null
    enxuto = simplificarAnel(anel, folga)
    folga = folga < teto ? Math.min(teto, folga * 2) : Infinity
  }
  return noArquivo(enxuto)
}

/** A linha reta com as duas pontas redondas, exata: a conta pela grade, que o traço torto usa, pesa com o mapa inteiro na caixa. */
function anelDaReta([ax, ay]: Ponto, [bx, by]: Ponto, raio: number): Ponto[] {
  const rumo = Math.atan2(by - ay, bx - ax)
  const ponta = (x: number, y: number, de: number): Ponto[] =>
    Array.from({ length: LADOS_DA_PONTA + 1 }, (_, k): Ponto => {
      const a = de + (k / LADOS_DA_PONTA) * Math.PI
      return [x + Math.cos(a) * raio, y + Math.sin(a) * raio]
    })
  return [...ponta(bx, by, rumo - Math.PI / 2), ...ponta(ax, ay, rumo + Math.PI / 2)]
}

/** O contorno como o gesto deu, sem limite de cantos. */
function anelDoGesto(area: AreaDoTraco, grid: number): RegionPoint[] {
  const emPx = (volta: Volta): RegionPoint[] => volta.map(([x, y]) => ({ x: x * grid, y: y * grid }))
  if (area.tipo === 'contorno') return emPx(semPontaPassada(area.voltas[0] ?? []))
  const semSobra = (anel: readonly RegionPoint[]): RegionPoint[] => simplificarAnel(anel, FOLGA_DA_BEIRA * grid)
  if (area.traco.length <= 2) return area.traco.length === 0 ? [] : semSobra(emPx(anelDaReta(area.traco[0], area.traco[area.traco.length - 1], area.tamanho / 2)))
  const aneis = contornosDoPincel(area.traco.map(([x, y]) => ({ x: x * grid, y: y * grid })), (area.tamanho / 2) * grid, grid * quadradoDaConta(area.traco, area.tamanho)).map((xy) =>
    Array.from({ length: xy.length / 2 }, (_, k): RegionPoint => ({ x: xy[k * 2], y: xy[k * 2 + 1] })),
  )
  return semSobra(aneis.reduce<RegionPoint[]>((maior, anel) => (signedArea(anel) > Math.max(0, signedArea(maior)) ? anel : maior), []))
}

/** O contorno da área em px de mundo, sem limite de cantos: para quem só enche casas com ele. Vazio = não há área. */
export function contornoDaArea(area: AreaDoTraco, grid: number): RegionPoint[] {
  return noArquivo(anelDoGesto(area, grid))
}

/** O contorno que o mapa guarda, com até `maximo` cantos. `null` = o traço do pincel é comprido demais para caber sem entortar. */
export function contornoQueCabe(area: AreaDoTraco, grid: number, maximo: number): RegionPoint[] | null {
  // A volta inteira à mão sempre cabe: os cantos dão conta dela. O pincel tem duas beiras, e uma não pode chegar na outra.
  const folga = area.tipo === 'pincel' ? (area.tamanho / 2) * FOLGA_NO_PINCEL * grid : Infinity
  return anelEnxuto(anelDoGesto(area, grid), grid, maximo, folga)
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
