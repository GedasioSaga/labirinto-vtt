/**
 * AS ALÇAS da forma escolhida: os pontos do contorno do andar que está na mão, o meio de cada linha, os quatro cantos, o giro e a cruz que leva só
 * um andar. Tudo em quadrados do relevo; o gesto mora em `pixi/formaDoTraco/alcasNaMao.ts` e o desenho, em `riscosDaEdicao.ts`. Puro.
 */
import { bolinhaNaLinha, bolinhasDaForma, meiosDasBolinhas, pontoDoMeio } from '../../../lib/agua/bolinhas'
import { comprimento, entre, type Caixa, type Ponto } from '../../../regras/cidade/contas'
import { caixaDasVoltas } from '../../../regras/formaDoTraco/voltas'
import { andaresDa } from '../../../regras/relevo/aMao/andares'
import { caixaDaForma, linhaDaForma, voltasDaForma, type ParteDaForma } from '../../../regras/relevo/aMao/contorno'
import type { RegionPoint } from '../../../types/map'
import type { FormaDoRelevo } from '../../../types/mapa/relevo'

/** As bolinhas arredondam a um décimo da unidade delas: em centésimos de quadrado, nenhum ponto sai do lugar. */
const CENTESIMO = 100
/** De quantos em quantos px da tela há um ponto. */
const ENTRE_PONTOS_PX = 58
/** Mais perto que isto, em quadrados, cada dente da escadinha das células ganharia um ponto. */
const PASSO_MINIMO = 1.5
const [POUCOS_PONTOS, MUITOS_PONTOS] = [8, 36]
/** Quanto os cantos ficam para fora da forma, e o giro, para fora do canto, em px da tela. */
const FORA_PX = 14
const GIRO_PX = 30
/** O tamanho do alvo de cada alça, em px da tela: maior que o desenho. */
const ALVO_PX = { ponto: 12, meio: 10, canto: 12, giro: 14, cruz: 14 } as const

export interface FioDaForma {
  readonly pontos: readonly RegionPoint[]
  /** Os que têm bolinha. */
  readonly marcadas: readonly number[]
  readonly fechado: boolean
  /** A passagem e a ponte têm só as duas pontas: não ganham nem perdem ponto. */
  readonly soAsPontas: boolean
}
export type Canto = readonly [0 | 1, 0 | 1]
export type Alca =
  | { readonly tipo: 'ponto' | 'meio'; readonly fio: number; readonly k: number }
  | { readonly tipo: 'canto'; readonly canto: Canto }
  | { readonly tipo: 'giro' | 'cruz' }
export interface AlcasDaForma {
  readonly fios: readonly FioDaForma[]
  readonly caixa: Caixa | null
  readonly cruz: Ponto | null
}

const CANTOS: readonly Canto[] = [[0, 0], [1, 0], [1, 1], [0, 1]]
export const paraPontos = (fio: readonly RegionPoint[]): Ponto[] => fio.map(({ x, y }): Ponto => [x / CENTESIMO, y / CENTESIMO])
const paraFio = (pontos: readonly Ponto[]): RegionPoint[] => pontos.map(([x, y]) => ({ x: x * CENTESIMO, y: y * CENTESIMO }))
const noFio = ([x, y]: Ponto): RegionPoint => ({ x: x * CENTESIMO, y: y * CENTESIMO })
export const pontoDoFio = ({ x, y }: RegionPoint): Ponto => [x / CENTESIMO, y / CENTESIMO]
export const alvoNoFio = noFio

function voltaInteira(pontos: readonly Ponto[], fechado: boolean): number {
  let soma = 0
  for (let k = fechado ? 0 : 1; k < pontos.length; k += 1) {
    const [a, b] = [pontos[(k - 1 + pontos.length) % pontos.length], pontos[k]]
    soma += comprimento(b[0] - a[0], b[1] - a[1])
  }
  return soma
}

/** Os pontos que aparecem: de longe, poucos; chegando perto, mais. A forma inteira continua guardada. */
export function fioDe(pontos: readonly Ponto[], fechado: boolean, pxPorQuadrado: number, soAsPontas: boolean): FioDaForma {
  const volta = voltaInteira(pontos, fechado)
  const passo = Math.max(PASSO_MINIMO, entre(ENTRE_PONTOS_PX / pxPorQuadrado, volta / MUITOS_PONTOS, volta / POUCOS_PONTOS))
  const fio = paraFio(pontos)
  return { pontos: fio, marcadas: bolinhasDaForma(fio, fechado, (passo / 0.75) * CENTESIMO, soAsPontas), fechado, soAsPontas }
}

/** `parte`: o andar ou a boca que está na mão; `null` = a forma inteira. */
export function alcasDaForma(f: FormaDoRelevo, parte: ParteDaForma, pxPorQuadrado: number): AlcasDaForma {
  const linha = linhaDaForma(f)
  const soAsPontas = f.tipo === 'passagem' || f.tipo === 'ponte'
  const voltas = linha === null ? (voltasDaForma(f, parte) ?? []) : [linha]
  const [x0, y0, x1, y1] = parte === null || (parte !== 'cratera' && f.tipo === 'montanha' && andaresDa(f).length < 2) ? [0, 0, 0, 0] : (caixaDasVoltas(voltas) ?? [0, 0, 0, 0])
  return {
    fios: voltas.map((volta) => fioDe(volta, linha === null, pxPorQuadrado, soAsPontas)),
    caixa: soAsPontas ? null : caixaDaForma(f),
    cruz: x1 > x0 ? [(x0 + x1) / 2, (y0 + y1) / 2] : null,
  }
}

export const cantoDaCaixa = ([x0, y0, x1, y1]: Caixa, [a, b]: Canto): Ponto => [a === 0 ? x0 : x1, b === 0 ? y0 : y1]
export const cantoOposto = ([a, b]: Canto): Canto => [a === 0 ? 1 : 0, b === 0 ? 1 : 0]

/** Todas as alças com o lugar de cada uma, na ordem em que o dedo as pega. */
export function lugaresDasAlcas({ fios, caixa, cruz }: AlcasDaForma, pxPorQuadrado: number): { readonly alca: Alca; readonly onde: Ponto }[] {
  const px = 1 / pxPorQuadrado
  const lugares: { alca: Alca; onde: Ponto }[] = []
  if (caixa !== null) {
    lugares.push({ alca: { tipo: 'giro' }, onde: [caixa[2] + (FORA_PX + GIRO_PX * 0.7) * px, caixa[1] - (FORA_PX + GIRO_PX * 0.7) * px] })
    for (const canto of CANTOS) {
      const [x, y] = cantoDaCaixa(caixa, canto)
      lugares.push({ alca: { tipo: 'canto', canto }, onde: [x + (canto[0] * 2 - 1) * FORA_PX * px, y + (canto[1] * 2 - 1) * FORA_PX * px] })
    }
  }
  fios.forEach(({ pontos, marcadas }, fio) => marcadas.forEach((i, k) => lugares.push({ alca: { tipo: 'ponto', fio, k }, onde: pontoDoFio(pontos[i]) })))
  fios.forEach(({ pontos, marcadas, fechado, soAsPontas }, fio) => {
    if (!soAsPontas) meiosDasBolinhas(pontos, marcadas, fechado, fechado).forEach((p, k) => lugares.push({ alca: { tipo: 'meio', fio, k }, onde: pontoDoFio(p) }))
  })
  if (cruz !== null) lugares.push({ alca: { tipo: 'cruz' }, onde: cruz })
  return lugares
}

export function alcaNoPonto(lugares: readonly { readonly alca: Alca; readonly onde: Ponto }[], [x, y]: Ponto, pxPorQuadrado: number): Alca | null {
  let achada: Alca | null = null
  let perto = 1
  for (const { alca, onde } of lugares) {
    // Conta em alvos: numa forma pequena os alvos se encostam, e vale o mais perto do dedo.
    const longe = (comprimento(onde[0] - x, onde[1] - y) * pxPorQuadrado) / ALVO_PX[alca.tipo]
    if (longe > perto) continue
    ;[achada, perto] = [alca, longe]
  }
  return achada
}

/** O meio da linha virou ponto: o fio com a bolinha nova, e qual é ela. */
export function comPontoNoMeio(fio: FioDaForma, k: number): { readonly fio: FioDaForma; readonly k: number } {
  const { pontos, marcadas, fechado } = fio
  const i = pontoDoMeio(pontos, marcadas, k, fechado)
  const ponto = i === null ? meiosDasBolinhas(pontos, marcadas, fechado, fechado)[k] : pontos[i]
  const { k: nova, ...com } = bolinhaNaLinha(pontos, marcadas, i === null ? { depoisDe: marcadas[k], t: 0.5, ponto } : { depoisDe: i, t: 0, ponto }, fechado)
  return { fio: { ...fio, ...com }, k: nova }
}
