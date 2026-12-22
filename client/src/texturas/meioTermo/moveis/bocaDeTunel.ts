/**
 * BOCA DE TÚNEL (22/12/2026, item 16 do goal, família "Arcos e bocas de pedra"): a passagem que entra por baixo de um muro
 * reto, vista de cima. Serve em castelo, esgoto e ponte. É o arco da boca de caverna para construção: sem as rochas, sem as
 * pedras soltas e sem a moita.
 *
 * Como lê a 25% de zoom: uma meia-lua quase preta dentro de um aro claro de pedras em leque, escorrendo escuro para baixo.
 *
 * O aro é grosso na chave e afina para os lados, até assentar em duas IMPOSTAS (as pedras quadradas da linha da parede): é
 * essa linha reta embaixo que se encosta no muro. O escuro não acaba na boca: sai em leque por cima do chão, passa um pouco
 * da pegada, como uma sombra, e é ele que diz que o caminho continua coberto. As outras versões estão em
 * `versoes/bocaDeTunelVersoes.ts`: de esgoto, com grade de ferro e desabada.
 *
 * As medidas foram escritas para a pegada de 3 x 1,6 casas e acompanham a que vier. Material: `pedra`. A terra, a água, o
 * limo e o ferro são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import type { Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa, tingir, type Risco } from './apoioDosLivrosEPapeis'
import type { TonsDaPedra } from './pedraPartida'
import { bloco, porPedraCaida, tonsDaRuina } from './apoioDaRuinaDePedra'
import { ESCURO_DA_BOCA, gastoDaPedra, limitar, pontosDaLinha, porAro, porCalcada, porEscuroDaBoca, sombraComprida, type Aro, type Fileira } from './apoioDosArcosDePedra'

/** A altura da boca, em casas. */
export const ALTURA_DA_BOCA_DE_TUNEL = 1.2
/** A pegada para a qual os lugares foram escritos, em px: 3 x 1,6 casas. */
const LARGA = 168
const FUNDA = 89.6
/** A linha da parede: onde o aro assenta (px, para baixo do meio). */
export const LINHA_DA_PAREDE = 21

export interface Escala {
  readonly x: number
  readonly y: number
  readonly k: number
}

/** O aro da boca: onze pedras em leque, a chave maior. */
export const aroDaBoca = (e: Escala, sem: number): Aro => ({
  fora: { y: LINHA_DA_PAREDE * e.y, rx: 76 * e.x, ry: 61.5 * e.y },
  dentro: { y: LINHA_DA_PAREDE * e.y, rx: 64 * e.x, ry: 42 * e.y },
  pesos: [0.82, 0.88, 0.94, 1.02, 1.04, 1.24, 1.02, 1, 0.96, 0.86, 0.82],
  sem,
  tom: 0.98,
  chanfro: 2.3 * e.k,
  desce: 5 * e.k,
  sombra: 6 * e.k,
  irregular: 2 * e.k,
  chave: 3 * e.k,
})

export function comecarBoca(c: ContextoDoMovel, cena: Cena): { readonly e: Escala; readonly tons: TonsDaPedra } {
  cena.corDoPiso = ESCURO_DA_BOCA
  const [x, y] = [c.w / LARGA, c.h / FUNDA]
  return { e: { x, y, k: Math.min(x, y) }, tons: tonsDaRuina(c.m.pedra) }
}

/** O escuro do vão e o leque dele. `some` = em quantos px ele acaba. */
export function porEscuroDoTunel(c: ContextoDoMovel, cena: Cena, e: Escala, aro: Aro, some = 64): void {
  porEscuroDaBoca(c, cena, { vao: aro.dentro, desde: (LINHA_DA_PAREDE - 13) * e.y, some: some * e.y, abre: 0.35 })
}

/** As duas pedras quadradas em que o aro assenta, na linha da parede. */
function porImpostas(c: ContextoDoMovel, cena: Cena, e: Escala, tons: TonsDaPedra, sem: number, riscos: readonly Risco[] = []): void {
  for (const lado of [-1, 1]) {
    const numero = sem + lado * 4
    const [a, b] = [11 * e.k, 7.6 * e.k]
    const gasto = gastoDaPedra(a, b, numero, luzNaCoisa(c.giro, 0), tons, 1.4)
    porPedraCaida(c, cena, {
      x: lado * 71.4 * e.x, y: (LINHA_DA_PAREDE - 2) * e.y, ang: 0, pontos: bloco(a, b, numero, 0.7), tons, mat: c.m.pedra, sem: numero,
      alto: 11 * e.k, tom: 0.97, luz: 0.12, chanfro: 2.2 * e.k, canto: 1.1, roida: 0.5,
      lascas: gasto.lascas,
      riscos: [...gasto.riscos, ...riscos],
    })
  }
}

/** O arco de pé: a sombra comprida dele, o aro e as impostas. */
export function porArcoDaBoca(c: ContextoDoMovel, cena: Cena, e: Escala, aro: Aro, tons: TonsDaPedra, daImposta?: readonly Risco[]): void {
  const alto = ALTURA_DA_BOCA_DE_TUNEL * c.g * e.k
  const pontos = pontosDaLinha(aro.fora, 13)
  cena.sombras.push(sombraComprida(c, aro.faltam === undefined ? pontos : pontos.slice(0, 8), alto, 0.3, 2.8 * e.k))
  porAro(c, cena, aro, tons)
  porImpostas(c, cena, e, tons, aro.sem + 90, daImposta)
}

// ---------- a soleira de estrada ----------

const TERRA_DO_SULCO: Rgb = [0x7a, 0x62, 0x46]
/** Onde passa cada roda (px do meio) e a meia largura do sulco. */
const RODAS: readonly number[] = [-18, 17]
const SULCO_DA_RODA = 4.4

/** O sulco que as rodas gastaram na laje: a parede de cá da luz fica na sombra, a de lá clareia, e o fundo guarda a terra. */
const gastoDaRoda = (r: number, meia: number, [lx]: Ponto): Risco => (px, py, s) => {
  // A roda treme no caminho: reto, o sulco lia como uma junta a mais.
  const t = (px - r - 2 * ruido(py * 0.07, r / meia)) / meia
  if (t < -1.2 || t > 1.2) return
  const fundo = limitar((1.15 - Math.abs(t)) * 2.6, 0, 1)
  tingir(s, TERRA_DO_SULCO, 0.5 * fundo)
  s[3] -= lx * 0.48 * t * fundo + 0.06 * fundo
}

/** As fileiras escritas para 3 x 1,6 casas, na pegada que veio. */
export const lajesNaBoca = (e: Escala, lajes: readonly Fileira[]): Fileira[] => lajes.map(({ y0, y1, xs }) => ({ y0: y0 * e.y, y1: y1 * e.y, xs: xs.map((x) => x * e.x) }))

/**
 * A soleira gasta pelas rodas: a fileira na linha da parede e a da frente. A terra da estrada é a do chão do mapa: desenhada
 * aqui, ela lia como mancha de ferrugem na grama e na lajota.
 */
const SOLEIRA_DA_ESTRADA: readonly Fileira[] = [
  { y0: 10, y1: 26, xs: [-60, -37, -8, 12, 36, 60] },
  { y0: 26, y1: 41, xs: [-49, -28, -4, 24, 47] },
]

export const montarBocaDeTunel: MontarMovel = (c, cena) => {
  const { e, tons } = comecarBoca(c, cena)
  const aro = aroDaBoca(e, 4100)
  const luz = luzNaCoisa(c.giro, 0)
  porCalcada(c, cena, lajesNaBoca(e, SOLEIRA_DA_ESTRADA), tons, 4150, RODAS.map((r) => gastoDaRoda(r * e.k, SULCO_DA_RODA * e.k, luz)))
  porEscuroDoTunel(c, cena, e, aro)
  porArcoDaBoca(c, cena, e, aro, tons)
}

// ---------- o entulho da desabada ----------

/** As pedras do entulho: onde (px da pegada escrita), o giro, os meios lados e a altura. */
export type PedraDoEntulho = readonly [x: number, y: number, ang: number, a: number, b: number, alto: number]

export function porEntulho(c: ContextoDoMovel, cena: Cena, e: Escala, tons: TonsDaPedra, pedras: readonly PedraDoEntulho[], sem: number): void {
  pedras.forEach(([x, y, ang, a0, b0, alto], i) => {
    const numero = sem + i * 9
    const [a, b] = [a0 * e.k, b0 * e.k]
    const gasto = gastoDaPedra(a, b, numero, luzNaCoisa(c.giro, ang), tons, 1.5)
    const pontos = bloco(a, b, numero, 1).map(([px, py]): Ponto => [py > 0 ? px * 0.8 : px, py])
    porPedraCaida(c, cena, { x: x * e.x, y: y * e.y, ang, pontos, tons, mat: c.m.pedra, sem: numero, alto: alto * e.k, tom: 0.9 + 0.12 * hash(i, sem, 4791), luz: 0.03, chanfro: Math.min(2.2, b * 0.3), canto: 1, roida: 0.6, ...gasto })
  })
}
