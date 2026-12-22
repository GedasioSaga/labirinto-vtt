/**
 * MURO QUEBRADO (22/12/2026, item 16 do goal, família "Ruína de pedra"): um trecho de parede em ruína visto de cima, para
 * montar a planta de uma casa caída. O alto é uma fila de blocos compridos e claros, com o fio de luz em cima e à
 * esquerda; colada nele, do lado de baixo da tela, a FACE em três fiadas finas e escuras, que dá a altura.
 *
 * Como lê a 25% de zoom: uma faixa clara com outra escura embaixo, que acaba em degraus e se desfaz em blocos. A ponta
 * nunca é reta: a parede baixa uma fiada de cada vez, cada degrau acaba em quebra, e os blocos que caíram rareiam para
 * longe.
 *
 * A face é uma exceção pedida para esta peça (o resto do catálogo não mostra o lado das coisas de cima): sem ela o muro
 * lia como calçada. Por isso ela é estreita, escura e fica sempre embaixo NA TELA. Tudo é montado na tela e devolvido ao
 * objeto (`desgirarCena`): girado um quarto de volta, o muro corre de pé e só a ponta de baixo mostra a face.
 *
 * A PLANTA é uma lista de braços no chão, no referencial do objeto; cada braço vira trechos de uma altura só, da inteira à
 * de uma fiada. O reto, a ponta, a hera e a neve usam um braço; o L, o T e o U juntam dois ou três, com um bloco maior na
 * quina. A grossura não estica: esticar a pegada alonga os braços e põe mais blocos. Material: `pedra`. As outras sete
 * versões estão em `versoes/muroQuebradoVersoes.ts`.
 *
 * O que não serviu: a quebra em bico no meio do bloco, que lia como peça de quebra-cabeça; e o fundo escuro inteiro por
 * baixo dos blocos, que aparecia no canto quebrado como buraco preto.
 */
import { hash } from '../../ruido'
import { caixa, poligono, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'
import type { TonsDaPedra } from './pedraPartida'
import { naTela } from './pilhaDeFatias'
import { desgirarCena, quartosDoGiro } from './pipaDeitada'
import { bloco, paraBaixo, porPedraCaida, porPedraTalhada, porPedrisco, racha, tonsDaRuina, type Lasca } from './apoioDaRuinaDePedra'

/** A altura do muro inteiro, em casas: a sombra sai dela. */
export const ALTURA_DO_MURO_QUEBRADO = 0.9

// ---------- as medidas ----------

/** A folga até a beira da pegada, a face e o mais grosso que o muro reto fica (px): 0,25 e 0,6 casa. */
export const FOLGA = 1.4
const FACE = 14
const GROSSURA_MAXIMA = 34
/** Quantas fiadas tem a face do muro inteiro: a ponta baixa uma de cada vez. */
const FIADAS = 3
/** O comprimento médio de um bloco do alto (px); eles variam de 0,4 a 1,1 casa. */
const BLOCO = 32
/** Quanto do braço pode ir embora nas pontas: o resto é muro inteiro. */
const NAS_PONTAS = 0.62
/** O degrau mais curto que ainda se lê (px), e o fundo do dente de uma quebra. */
const DEGRAU_MINIMO = 6
const DENTE = 8
/** O vão mais curto em que ainda cabe um bloco caído (px): menor que isto, o muro vai até o fim. */
const VAO_MINIMO = 12

const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)

export interface Medidas {
  readonly grossura: number
  readonly face: number
}

/**
 * A grossura e a face para uma pegada. No reto a grossura enche a pegada. Na planta ela é a de uma parede e afina na pegada
 * baixa: com a grossura cheia em 0,7 casa, a perna do L sumia debaixo do bloco da quina.
 */
export function medidasDoMuro(c: ContextoDoMovel, emPlanta: boolean): Medidas {
  const menor = Math.min(c.w, c.h) - 2 * FOLGA
  if (emPlanta) return { grossura: limitar(0.112 * menor + 6.7, 9, 22), face: limitar(0.075 * menor + 3.8, 6, FACE) }
  const face = Math.min(FACE, menor * 0.385)
  return { face, grossura: Math.min(menor - face, GROSSURA_MAXIMA) }
}

/** O retângulo do chão em que o muro cabe, no referencial do objeto: o lado de cima NA TELA perde o que a face sobe. */
export function chaoDoMuro(c: ContextoDoMovel, face: number): { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number } {
  const q = quartosDoGiro(c.giro)
  const [x0, y0, x1, y1] = [-c.hw + FOLGA, -c.hh + FOLGA, c.hw - FOLGA, c.hh - FOLGA]
  return { x0: x0 + (q === 1 ? face : 0), y0: y0 + (q === 0 ? face : 0), x1: x1 - (q === 3 ? face : 0), y1: y1 - (q === 2 ? face : 0) }
}

// ---------- os braços e os trechos ----------

/** Uma ponta do braço: o comprimento de cada degrau, do mais alto ao mais baixo, e o vão em que só há blocos caídos (px). */
export interface Ponta {
  readonly degraus: readonly number[]
  readonly queda: number
}
/** Encosta noutro braço, ou noutro muro. */
export const INTEIRA: Ponta = { degraus: [], queda: 0 }
export const DEGRAU: Ponta = { degraus: [16], queda: 0 }
export const RUINA: Ponta = { degraus: [15, 13], queda: 34 }

/** Um braço do muro, no chão e no referencial do objeto: corre em x (deitado) ou em y, de `de` até `ate`. */
export interface Braco {
  readonly deitado: boolean
  readonly de: number
  readonly ate: number
  /** O meio de través. */
  readonly meio: number
  readonly pontas: readonly [Ponta, Ponta]
  readonly sem: number
}

/** Um pedaço do muro de uma altura só, já NA TELA: o chão que ele ocupa e as fiadas que sobraram. */
export interface Trecho {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
  readonly fiadas: number
  readonly deitado: boolean
  /** Em que pontas ele acaba em quebra, e em quais ele entra por baixo do vizinho mais alto (esquerda ou cima, direita ou baixo). */
  readonly quebra: readonly [boolean, boolean]
  readonly porBaixo: readonly [boolean, boolean]
  readonly sem: number
}

interface Pedaco {
  readonly de: number
  readonly ate: number
  readonly fiadas: number
  readonly quebra: readonly [boolean, boolean]
  readonly porBaixo: readonly [boolean, boolean]
}

/** Quanto as pontas de um braço encolhem: no braço curto elas não podem comer o muro. */
function aperto(b: Braco): number {
  const soma = b.pontas.reduce((s, p) => s + p.queda + p.degraus.reduce((a, d) => a + d, 0), 0)
  return soma > 0 ? Math.min(1, (NAS_PONTAS * (b.ate - b.de)) / soma) : 1
}

/** O vão da ponta `i` do braço em que só há blocos caídos (px). */
export function vaoDaQueda(b: Braco, i: 0 | 1): number {
  const vao = b.pontas[i].queda * aperto(b)
  return vao < VAO_MINIMO ? 0 : vao
}

/** Corta um braço em pedaços de uma altura só: os degraus de cada ponta e o inteiro no meio. */
function cortarBraco(b: Braco): Pedaco[] {
  const k = aperto(b)
  const [antes, depois] = b.pontas.map((p) => p.degraus.map((d) => d * k).filter((d) => d >= DEGRAU_MINIMO))
  const pedacos: Pedaco[] = []
  let de = b.de + vaoDaQueda(b, 0)
  let ate = b.ate - vaoDaQueda(b, 1)
  for (let i = antes.length - 1; i >= 0; i -= 1) {
    pedacos.push({ de, ate: de + antes[i], fiadas: FIADAS - 1 - i, quebra: [true, false], porBaixo: [false, true] })
    de += antes[i]
  }
  for (let i = depois.length - 1; i >= 0; i -= 1) {
    pedacos.push({ de: ate - depois[i], ate, fiadas: FIADAS - 1 - i, quebra: [false, true], porBaixo: [true, false] })
    ate -= depois[i]
  }
  pedacos.push({ de, ate, fiadas: FIADAS, quebra: [b.pontas[0] !== INTEIRA, b.pontas[1] !== INTEIRA], porBaixo: [false, false] })
  return pedacos
}

const virado = (par: readonly [boolean, boolean], vira: boolean): readonly [boolean, boolean] => (vira ? [par[1], par[0]] : par)

function trechosDoBraco(b: Braco, grossura: number, q: number): Trecho[] {
  const [m0, m1] = [b.meio - grossura / 2, b.meio + grossura / 2]
  const vira = b.deitado ? q === 2 || q === 3 : q === 1 || q === 2
  return cortarBraco(b).map((p, i) => {
    const [ax, ay] = b.deitado ? naTela(p.de, m0, q) : naTela(m0, p.de, q)
    const [bx, by] = b.deitado ? naTela(p.ate, m1, q) : naTela(m1, p.ate, q)
    return {
      x0: Math.min(ax, bx),
      y0: Math.min(ay, by),
      x1: Math.max(ax, bx),
      y1: Math.max(ay, by),
      fiadas: p.fiadas,
      deitado: b.deitado === (q % 2 === 0),
      quebra: virado(p.quebra, vira),
      porBaixo: virado(p.porBaixo, vira),
      sem: b.sem + i * 60,
    }
  })
}

// ---------- a quebra ----------

/** Onde a linha da quebra passa, de um lado ao outro do muro (fração da meia grossura), e quanto ela entra ali. */
const LINHA_DA_QUEBRA: readonly number[] = [-1, -0.6, -0.36, 0.04, 0.3, 0.68, 1]
const FEITIOS_DA_QUEBRA: readonly (readonly number[])[] = [
  [0.05, 0.3, 0.2, 0.62, 0.5, 0.95, 0.8],
  [0.9, 0.62, 0.74, 0.34, 0.44, 0.1, 0.02],
  [0.42, 0.7, 0.3, 0.46, 0.08, 0.36, 0.2],
  [0.12, 0.02, 0.44, 0.3, 0.78, 0.6, 1],
]
const quebraDe = (sem: number): readonly number[] => FEITIOS_DA_QUEBRA[Math.floor(hash(sem, 5, 4521) * FEITIOS_DA_QUEBRA.length)]

/** O contorno de um bloco de meios lados (a, b) que partiu no lado de +x, e os lados da quebra. */
function comAPontaRota(a: number, b: number, sem: number, dente: number): { readonly pontos: Ponto[]; readonly partidos: number[] } {
  const entra = quebraDe(sem)
  const daQuebra = LINHA_DA_QUEBRA.map((v, i): Ponto => [a - entra[i] * dente, v * b])
  return { pontos: [[-a, -b], ...daQuebra, [-a, b]], partidos: LINHA_DA_QUEBRA.slice(1).map((_, i) => i + 1) }
}

// ---------- a face ----------

/** O tom da face (vezes a sombra da pedra), do alto ao pé, e o da junta: ela olha contra a luz. */
const TOM_DA_FACE = { alto: 1.12, pe: 0.8 } as const
const TOM_DA_JUNTA = 0.56
const PEDRA_DA_FACE = { menor: 9, maior: 19 } as const

/** A face de um trecho: fiadas finas e escuras, cada pedra num tom, com a junta funda e a sombra do beiral no alto. */
function porFace(c: ContextoDoMovel, cena: Cena, t: Trecho, alto: number, tons: TonsDaPedra, some: readonly [number, number]): void {
  const { fiadas, sem } = t
  const y0 = t.y1 - alto
  const alta = alto / fiadas
  const juntas = Array.from({ length: fiadas }, (_, j) => {
    const saida: number[] = []
    for (let x = t.x0 - 20 * hash(j, sem, 4501), i = 0; x < t.x1 + 20; i += 1) {
      saida.push(x)
      x += PEDRA_DA_FACE.menor + (PEDRA_DA_FACE.maior - PEDRA_DA_FACE.menor) * hash(i, sem + j * 11, 4502)
    }
    return saida
  })
  // A ponta quebrada desce em dentes, uma fiada mais comprida que a de cima.
  const lado = (x: number, para: 1 | -1, quanto: number): Ponto[] =>
    juntas.flatMap((_, j): Ponto[] => {
      const recua = x + para * quanto * (1 - j / fiadas) * (0.8 + 0.4 * hash(j, sem, 4504))
      return [[recua, j === 0 ? y0 - 2 : y0 + j * alta], [recua, y0 + (j + 1) * alta]]
    })
  const forma = poligono([...lado(t.x1 - 0.4, -1, some[1]), ...lado(t.x0 + 0.4, 1, some[0]).reverse()])
  const escuro = tons[0]
  cena.partes.push(
    c.peca(forma, { classe: 'liso', rgb: escuro }, {
      tabua: 0,
      bisel: 0,
      contorno: 0.18,
      semente: 1 + (sem % 997),
      projeta: { dist: 3.2, forca: 0.34, suave: 1.6 },
      textura: (_u, _v, x, y, _p, s, escala) => {
        const ondula = y + 0.5 * ruido(x * 0.14 + sem, 3.7)
        const f = limitar((ondula - y0) / alta, 0, fiadas - 1e-6)
        const j = Math.floor(f)
        const naFiada = (f - j) * alta
        const lista = juntas[j]
        let i = 0
        while (i < lista.length - 2 && lista[i + 1] <= x) i += 1
        const deLado = Math.min(x - lista[i], lista[i + 1] - x)
        const daPedra = 0.86 + 0.3 * hash(i, sem + j * 17, 4503)
        let k = (TOM_DA_FACE.alto + (TOM_DA_FACE.pe - TOM_DA_FACE.alto) * ((ondula - y0) / alto)) * daPedra + 0.14 * ruido(x * 0.4, y * 0.4 + sem)
        // A beira de cima de cada pedra ainda pega um resto de luz.
        if (naFiada < 1.6) k += 0.13 * (1 - naFiada / 1.6)
        const junta = Math.max(0, 1 - Math.min(deLado, naFiada, alta - naFiada) / 0.75)
        k += (TOM_DA_JUNTA - k) * junta * (escala < 1.5 ? 0.55 : 0.85)
        // A sombra do beiral, no alto da face.
        k *= 1 - 0.38 * Math.max(0, 1 - (y - y0) / 2.2)
        for (let q = 0; q < 3; q += 1) s[q] = escuro[q] * k
      },
    }),
  )
}

// ---------- o alto ----------

/** Corta o comprimento em blocos bem desiguais. */
function cortarEmBlocos(comprimento: number, sem: number): number[] {
  const n = Math.max(1, Math.round(comprimento / BLOCO))
  const pesos = Array.from({ length: n }, (_, i) => 0.55 + 0.95 * hash(i, sem, 4511))
  const soma = pesos.reduce((a, b) => a + b, 0)
  return pesos.map((p) => (p / soma) * comprimento)
}

/** Quanto o alto do muro é mais claro que o tampo de sempre: ele se separa da face e do chão a 64 px por casa. */
const CLARO_DO_ALTO = 0.13
/** Quantos blocos levam lasca em cada beira, e quantos levam racha. */
const COM_LASCA = 0.7
const COM_RACHA = 0.5

/** O gasto de um bloco: as lascas das duas beiras compridas, um canto quebrado e uma racha que morre no meio. */
function gastoDoBloco(a: number, b: number, sem: number, inteiro: boolean, luz: Ponto, tons: TonsDaPedra): { lascas: Lasca[]; riscos: ReturnType<typeof racha>[] } {
  const h = (k: number): number => hash(sem, k, 4531)
  const lascas: Lasca[] = []
  const k = Math.min(1, b / 9)
  if (h(2) < COM_LASCA) lascas.push({ x: (h(3) - 0.5) * 1.3 * a, y: -b, rumo: -Math.PI / 2, meia: (2.4 + 2.6 * h(4)) * k, fundo: (2 + 2 * h(5)) * k })
  if (h(6) < COM_LASCA) lascas.push({ x: (h(7) - 0.5) * 1.3 * a, y: b, rumo: Math.PI / 2, meia: (2.4 + 2.4 * h(8)) * k, fundo: (1.8 + 1.8 * h(9)) * k })
  const lado = h(11) < 0.5 ? -1 : 1
  if (inteiro && h(10) < 0.45) lascas.push({ x: a * 0.95, y: lado * b * 0.95, rumo: lado * 0.8, meia: 4.6 * k, fundo: 3.2 * k })
  if (a < 10 || h(12) > COM_RACHA) return { lascas, riscos: [] }
  const de = h(13) < 0.5 ? -1 : 1
  const x = (h(14) - 0.5) * 0.9 * a
  const vai = h(15) < 0.5 ? -1 : 1
  return { lascas, riscos: [racha([[x, de * b], [x + vai * 1.8, de * b * 0.62], [x + vai * 0.4, de * b * 0.34], [x + vai * 3.6, de * b * (0.1 - 0.4 * h(16))]], luz, tons, 0.38)] }
}

/** Os blocos do alto de um trecho; o da ponta quebrada acaba em dente. `dentes` = o fundo do dente de cada ponta. */
function porAlto(c: ContextoDoMovel, cena: Cena, t: Trecho, sobe: number, tons: TonsDaPedra, dentes: readonly [number, number]): void {
  const [de, ate] = t.deitado ? [t.x0, t.x1] : [t.y0, t.y1]
  const [meio, b] = t.deitado ? [(t.y0 + t.y1) / 2, (t.y1 - t.y0) / 2] : [(t.x0 + t.x1) / 2, (t.x1 - t.x0) / 2]
  const cortes = cortarEmBlocos(ate - de, t.sem)
  let ao = de
  cortes.forEach((l, i) => {
    const sem = t.sem + i * 7
    const a = l / 2 - 0.45
    const primeira = i === 0 && t.quebra[0]
    const rota = primeira || (i === cortes.length - 1 && t.quebra[1])
    // De través os blocos saem um nada do prumo: em linha certa o muro lia como régua.
    const fora = (hash(i, t.sem, 4532) - 0.5) * 1.5
    // O dente fica em +x do lugar: na ponta de cá o bloco é virado meia volta.
    const ang = (t.deitado ? 0 : Math.PI / 2) + (primeira ? Math.PI : 0)
    const roto = rota ? comAPontaRota(a, b, sem, dentes[primeira ? 0 : 1]) : null
    const [x, y] = t.deitado ? [ao + l / 2, meio + fora] : [meio + fora, ao + l / 2]
    porPedraTalhada(c, cena, {
      x,
      y: y - sobe,
      ang,
      pontos: roto?.pontos ?? bloco(a, b, sem, 0.6),
      partidos: roto?.partidos,
      larguraDaQuebra: 2.8,
      tons,
      mat: c.m.pedra,
      sem,
      tom: (0.88 + (0.12 * t.fiadas) / FIADAS) * (0.96 + 0.09 * hash(i, t.sem, 4533)),
      luz: CLARO_DO_ALTO,
      chanfro: 2,
      canto: rota ? 0.6 : 1,
      roida: 0.6,
      ...gastoDoBloco(a, b, sem, !rota, luzNaCoisa(c.giro, ang), tons),
      projeta: rota ? { dist: 3.2, forca: 0.44, suave: 1.5 } : { dist: 1.2, forca: 0.36, suave: 0.8 },
    })
    ao += l
  })
}

// ---------- o que caiu ----------

/** Um bloco que caiu do muro, no chão e no referencial do objeto: o meio, os meios lados e a altura (px). */
export interface Caido {
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly a: number
  readonly b: number
  readonly alto: number
}

/** Um bloco num vão de queda: a que altura do vão (0 = o fim, 1 = o muro), de que lado (-1 a 1), o giro e os meios lados. */
export type NoVao = readonly [number, number, number, number, number]

/** Os blocos que rareiam: o maior encostado no degrau e o menor no fim do vão. */
export const RAREIAM: readonly NoVao[] = [
  [1.04, 0.62, 0.3, 7.4, 5],
  [0.72, -0.66, -0.45, 6.4, 4.5],
  [0.5, 0.52, 1.05, 5.4, 3.9],
  [0.2, -0.3, 0.25, 4.6, 3.3],
  [0.02, 0.7, -0.7, 3.2, 2.4],
]

/** Segura um bloco dentro da pegada, com a face dele do lado de baixo da tela. */
export function segurar(c: ContextoDoMovel, k: Caido): Caido {
  const [co, si] = [Math.abs(Math.cos(k.ang)), Math.abs(Math.sin(k.ang))]
  const [rx, ry] = [k.a * co + k.b * si + FOLGA, k.a * si + k.b * co + FOLGA]
  const [bx, by] = paraBaixo(c.giro).map((v) => Math.round(v) * k.alto * 0.45)
  return { ...k, x: limitar(k.x, -c.hw + rx - Math.min(0, bx), c.hw - rx - Math.max(0, bx)), y: limitar(k.y, -c.hh + ry - Math.min(0, by), c.hh - ry - Math.max(0, by)) }
}

/**
 * Os blocos caídos da ponta `i` de um braço. `largo` = o quanto eles se espalham de través (px, do meio do braço para cada
 * lado). No vão curto só cabem os primeiros.
 */
export function caidosDoBraco(c: ContextoDoMovel, b: Braco, i: 0 | 1, largo: number, quais: readonly NoVao[] = RAREIAM): Caido[] {
  const vao = vaoDaQueda(b, i)
  const para = i === 0 ? -1 : 1
  const fim = i === 0 ? b.de : b.ate
  const cabem = vao === 0 ? 0 : Math.max(1, Math.round(quais.length * Math.min(1, vao / b.pontas[i].queda)))
  return quais.slice(0, cabem).map(([recua, lado, ang, a, meia]) => {
    const [ao, detraves] = [fim - para * (recua * vao + 2), b.meio + lado * largo]
    const [x, y] = b.deitado ? [ao, detraves] : [detraves, ao]
    return segurar(c, { x, y, ang: ang * para + (b.deitado ? 0 : Math.PI / 2), a, b: meia, alto: 4 + meia * 0.8 })
  })
}

/** Um ninho de pedrisco: onde (no chão), quanto espalha e quantas pedras. */
export type Ninho = readonly [number, number, number, number]

/** O pedrisco em volta dos blocos que caíram. */
export const pedriscoDosCaidos = (caidos: readonly Caido[]): Ninho[] => caidos.flatMap((k, i): Ninho[] => (i % 2 === 0 ? [[k.x * 0.985, k.y * 0.8, k.a + 1.5, 4]] : []))

// ---------- o muro inteiro ----------

export interface Planta {
  readonly medidas: Medidas
  readonly bracos: readonly Braco[]
  /** Os blocos maiores, onde dois braços se encontram: o meio, no chão. */
  readonly quinas: readonly Ponto[]
  readonly caidos: readonly Caido[]
  readonly pedrisco: readonly Ninho[]
}

/** O muro pronto, na tela: o que as versões precisam para pôr a hera e a neve por cima. */
export interface MuroNaTela {
  readonly q: number
  readonly tons: TonsDaPedra
  readonly medidas: Medidas
  readonly trechos: readonly Trecho[]
  readonly caidos: readonly Caido[]
}
export type PorCima = (c: ContextoDoMovel, cena: Cena, muro: MuroNaTela) => void

/** Quanto o alto de um trecho sobe na tela (px). */
export const subidaDo = (t: Trecho, face: number): number => (face * t.fiadas) / FIADAS

/** Levanta um trecho: a face, o escuro das juntas e os blocos do alto. */
function porTrecho(c: ContextoDoMovel, cena: Cena, t: Trecho, face: number, tons: TonsDaPedra): void {
  const sobe = subidaDo(t, face)
  const [comprido, b] = t.deitado ? [t.x1 - t.x0, (t.y1 - t.y0) / 2] : [t.y1 - t.y0, (t.x1 - t.x0) / 2]
  const dente = Math.min(DENTE, comprido * 0.4)
  const dentes: readonly [number, number] = [t.quebra[0] ? dente : 0, t.quebra[1] ? dente : 0]
  // Entra por baixo do vizinho mais alto: é o que se vê pelo dente da quebra dele. De pé, só quem fica atrás na tela.
  const entra = [t.porBaixo[0] && t.deitado ? -DENTE : 0, t.porBaixo[1] ? DENTE : 0]
  const largo: Trecho = t.deitado ? { ...t, x0: t.x0 + entra[0], x1: t.x1 + entra[1] } : { ...t, y1: t.y1 + entra[1] }
  if (t.deitado) {
    const nBlocos = cortarEmBlocos(largo.x1 - largo.x0, t.sem).length
    // O fim da face é o fim do dente na beira de baixo do bloco daquela ponta.
    const [aqui, la] = [quebraDe(t.sem), quebraDe(t.sem + (nBlocos - 1) * 7)]
    porFace(c, cena, largo, sobe, tons, [dentes[0] * aqui[0], dentes[1] * la[la.length - 1]])
  } else {
    // De pé, a face da ponta de baixo sobe até o fundo do dente: por ele se vê o miolo.
    const ate = t.quebra[1] ? dente : 0
    porFace(c, cena, { ...t, y0: t.y1 }, sobe + ate, tons, [0, 0])
  }
  const [fx0, fx1] = t.deitado ? [largo.x0 + dentes[0] + 1, largo.x1 - dentes[1] - 1] : [t.x0 + 1, t.x1 - 1]
  const [fy0, fy1] = t.deitado ? [t.y0 + 1, t.y1 - 1] : [largo.y0 + dentes[0] + 1, largo.y1 - dentes[1] - 1]
  if (fx1 > fx0 && fy1 > fy0) cena.partes.push(c.peca(caixa(fx0, fy0 - sobe, fx1, fy1 - sobe), { classe: 'liso', rgb: [tons[0][0] * 0.74, tons[0][1] * 0.74, tons[0][2] * 0.74] }, { bisel: 0, contorno: 0, semente: 3 }))
  if (b > 2) porAlto(c, cena, largo, sobe, tons, dentes)
}

/** O bloco maior da quina, um nada mais alto que os outros. */
function porQuina(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, q: number, medidas: Medidas, tons: TonsDaPedra, sem: number): void {
  const lado = medidas.grossura / 2 + SOBRA_DA_QUINA
  const k = Math.min(1, lado / LADO_CHEIO_DA_QUINA)
  porPedraTalhada(c, cena, {
    x,
    y: y - medidas.face - 0.8,
    ang: (q * Math.PI) / 2,
    pontos: bloco(lado, lado, sem, 0.8),
    tons,
    mat: c.m.pedra,
    sem,
    chanfro: 2.5,
    canto: 1.3,
    roida: 0.6,
    luz: CLARO_DO_ALTO + 0.05,
    tom: 1.03,
    lascas: [{ x: 0.3 * lado, y: -lado, rumo: -Math.PI / 2, meia: 4 * k, fundo: 3 * k * k }, { x: lado * 0.94, y: lado * 0.94, rumo: Math.PI / 4, meia: 5.4 * k, fundo: 3.8 * k }],
    projeta: { dist: 2.4, forca: 0.44, suave: 1.2 },
  })
}
/** Quanto o bloco da quina passa do muro, de cada lado, e o meio lado em que as lascas dele têm a medida cheia (px). */
export const SOBRA_DA_QUINA = 2.2
const LADO_CHEIO_DA_QUINA = 13

/** Levanta a planta: os trechos do fundo para a frente da tela, os mais baixos antes dos mais altos, e o que caiu. */
export function levantarMuro(objeto: ContextoDoMovel, cena: Cena, planta: Planta, porCima?: PorCima): void {
  const q = quartosDoGiro(objeto.giro)
  const tela: Cena = { partes: [], sombras: [], corDoPiso: ESCURO_DA_PEDRA }
  const c: ContextoDoMovel = q % 2 === 1 ? { ...objeto, giro: 0, w: objeto.h, h: objeto.w, hw: objeto.hh, hh: objeto.hw } : { ...objeto, giro: 0 }
  const tons = tonsDaRuina(c.m.pedra)
  const { medidas } = planta
  const trechos = planta.bracos.flatMap((b) => trechosDoBraco(b, medidas.grossura, q)).sort((a, b) => a.y1 - b.y1 || a.fiadas - b.fiadas)
  for (const t of trechos) {
    const noChao = caixa(t.x0, t.y0, t.x1, t.y1, 1)
    tela.sombras.push(contato(noChao), { forma: noChao, z: (ALTURA_DO_MURO_QUEBRADO * c.g * t.fiadas) / FIADAS })
  }
  porPedrisco(c, tela, planta.pedrisco.map(([x, y, espalha, n]): Ninho => [...naTela(x, y, q), espalha, n]), tons, 700)
  for (const t of trechos) porTrecho(c, tela, t, medidas.face, tons)
  planta.quinas.forEach(([x, y], i) => porQuina(c, tela, naTela(x, y, q), q, medidas, tons, 900 + i * 9))
  const caidos = planta.caidos
    .map((k): Caido => {
      const [x, y] = naTela(k.x, k.y, q)
      return { ...k, x, y, ang: k.ang + (q * Math.PI) / 2 }
    })
    .sort((a, b) => a.y - b.y)
  caidos.forEach((k) => porCaido(c, tela, k, tons))
  porCima?.(c, tela, { q, tons, medidas, trechos, caidos })
  if (q === 0) {
    cena.partes.push(...tela.partes)
    cena.sombras.push(...tela.sombras)
    cena.corDoPiso = tela.corDoPiso
  } else desgirarCena(tela, q, cena)
}

/** Um bloco caído, com um canto quebrado. O sorteio sai do tamanho dele: o mesmo bloco é igual em qualquer giro. */
export function porCaido(c: ContextoDoMovel, cena: Cena, k: Caido, tons: TonsDaPedra): void {
  const sem = Math.round(400 + k.a * 37 + k.b * 11)
  const lado = hash(sem, 1, 4541) < 0.5 ? -1 : 1
  porPedraCaida(c, cena, {
    ...k,
    pontos: bloco(k.a, k.b, sem, 1.1),
    tons,
    mat: c.m.pedra,
    sem,
    tom: 0.93 + 0.12 * hash(sem, 3, 4541),
    chanfro: Math.min(1.7, k.b * 0.32),
    canto: 0.8,
    roida: 0.4,
    lascas: [{ x: k.a * 0.94, y: lado * k.b * 0.94, rumo: lado * 0.8, meia: k.b * 0.7, fundo: k.b * 0.5 }],
  })
}

/** A planta de um braço só, deitado e no meio da pegada, com os blocos caídos das duas pontas. */
export function plantaDeUmBraco(c: ContextoDoMovel, pontas: readonly [Ponta, Ponta], sem: number, quais?: readonly NoVao[]): Planta {
  const medidas = medidasDoMuro(c, false)
  const chao = chaoDoMuro(c, medidas.face)
  const braco: Braco = { deitado: true, de: chao.x0, ate: chao.x1, meio: (chao.y0 + chao.y1) / 2, pontas, sem }
  const caidos = ([0, 1] as const).flatMap((i) => caidosDoBraco(c, { ...braco, meio: 0 }, i, c.hh * 0.62, quais))
  return { medidas, bracos: [braco], quinas: [], caidos, pedrisco: [...pedriscoDosCaidos(caidos), [chao.x1 - 5, c.hh * 0.3, 3.5, 4]] }
}

/** O reto: um degrau na ponta de cá e a ruína na de lá. */
export const montarMuroQuebrado: MontarMovel = (c, cena) => levantarMuro(c, cena, plantaDeUmBraco(c, [DEGRAU, RUINA], 40))
