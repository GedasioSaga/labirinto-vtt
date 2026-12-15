/**
 * FRONTÃO DE TEMPLO (14/12/2026): a frente de um templo velho de pedra creme-acinzentada. Três degraus largos, seis
 * colunas caneladas, a viga de pedra em três faixas (arquitrave, friso com tríglifos, cornija) e, em cima, o frontão
 * triangular com um relevo no tímpano: uma âncora deitada entre duas ondas. Entre as colunas é escuro; lá no fundo
 * adivinha-se a porta.
 *
 * DESENHADO DE FRENTE nas duas vistas (perfil `EM_PE`, como a coluna egípcia e o arcossólio). A luz vem de cima à
 * esquerda: cada fuste tem o lado claro, o escuro e o reflexo, cada canelura a sua parede na sombra, a cornija escurece
 * o friso e cada coluna faz sombra na parede de trás. O pé das colunas está sujo de um roxo fosco, que subiu do chão.
 *
 * O desenho é de 8 x 3 casas e estica para os lados (as colunas se afastam) e para o alto; as GROSSURAS (o raio das
 * colunas, as molduras, o relevo) seguem o menor dos dois esticões, para a coluna não engordar numa fachada comprida.
 * Material: `pedra` (a cor é escrita para o mármore). A versão remendada está em `versoes/frontaoDeTemploVersoes.ts`.
 */
import { hash, type Rgb } from '../../ruido'
import { cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type OpcoesDaPeca } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { acharPedra, corNoMaterial, limitar, luzDaQuina, mancha, PEDRA, pintarPedra, pisoDaCor, suave, tingir, tomNoMaterial, type TomDaPedra } from './pedraDeMuralha'

// ---------- as medidas, em casas do desenho de 8 x 3 (o meio em 0, 0; y para baixo) ----------

const LARGURA = 8
const ALTURA = 3
/** A ponta do frontão, o pé dele (em cima da cornija), as faixas da viga de pedra e o alto dos degraus. */
const PONTA = -1.47
const PE_DO_FRONTAO = -0.52
const FRISO = -0.44
const ARQUITRAVE = -0.31
export const ALTO_DAS_COLUNAS = -0.17
export const PE_DAS_COLUNAS = 1.14
const DEGRAUS: readonly { readonly y0: number; readonly y1: number; readonly meia: number }[] = [
  { y0: 1.14, y1: 1.25, meia: 3.8 },
  { y0: 1.25, y1: 1.36, meia: 3.88 },
  { y0: 1.36, y1: 1.47, meia: 3.97 },
]
/** As colunas: quantas, onde fica a primeira, de quanto em quanto, e o raio no pé e no alto. */
const COLUNAS = 6
const PRIMEIRA = -3.4
const ENTRE_COLUNAS = 1.36
export const RAIO_NO_PE = 0.285
const RAIO_NO_ALTO = 0.238
/** A altura da base (plinto e toro) e a do capitel (equino e ábaco). */
const BASE = 0.12
const CAPITEL = 0.13
/** Quantas caneluras aparecem de frente e quantos tambores tem cada fuste. */
const CANELURAS = 7
const TAMBORES = 4
/** A grossura da cornija inclinada do frontão, medida de pé, e a da moldura de cima dela. */
const CORNIJA_INCLINADA = 0.17
const MOLDURA = 0.075
/** Até onde o roxo subiu nas colunas (casas). */
const ALTO_DO_ROXO = 0.3
/** O meio do relevo. */
const MEIO_DO_RELEVO = -0.79

export const eixoDaColuna = (i: number): number => PRIMEIRA + i * ENTRE_COLUNAS

// ---------- as cores (no mármore) ----------

export interface TonsDoTemplo {
  readonly clara: TomDaPedra
  readonly meia: TomDaPedra
  readonly funda: TomDaPedra
  readonly dentro: TomDaPedra
  readonly roxo: Rgb
  readonly escuro: Rgb
}

/** A clara é a das quinas que pegam luz (cornija, ábaco, piso dos degraus), a funda a do que está recuado. */
const CLARA: TomDaPedra = { meio: [0x9c, 0x8c, 0x8d], claro: [0xb5, 0xa6, 0xa3], escuro: [0x7b, 0x6a, 0x72] }
const MEIA: TomDaPedra = { meio: [0x8c, 0x7b, 0x7f], claro: [0xaa, 0x9a, 0x99], escuro: [0x68, 0x57, 0x61] }
const FUNDA: TomDaPedra = { meio: [0x71, 0x60, 0x69], claro: [0x86, 0x76, 0x7a], escuro: [0x57, 0x48, 0x54] }
const DENTRO: TomDaPedra = { meio: [0x50, 0x43, 0x50], claro: [0x5d, 0x4f, 0x5a], escuro: [0x47, 0x3a, 0x48] }
const ROXO: Rgb = [0x5c, 0x47, 0x69]
const ESCURO: Rgb = [0x44, 0x38, 0x47]

// ---------- a obra ----------

export type Pintar = (x: number, y: number, s: Float32Array) => void

/** O templo sendo montado: o desenho em casas para px, a régua das grossuras e os tons. */
export interface Templo {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly X: (u: number) => number
  readonly Y: (v: number) => number
  /** Px por casa do desenho: nas grossuras e ao alto. */
  readonly k: number
  readonly ky: number
  readonly tons: TonsDoTemplo
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

function novoTemplo(c: ContextoDoMovel, cena: Cena): Templo {
  const pedra = c.m.pedra
  const padrao = materialDaPeca('marmore').rgb
  const tons: TonsDoTemplo = {
    clara: tomNoMaterial(CLARA, pedra, padrao),
    meia: tomNoMaterial(MEIA, pedra, padrao),
    funda: tomNoMaterial(FUNDA, pedra, padrao),
    dentro: tomNoMaterial(DENTRO, pedra, padrao),
    roxo: ROXO,
    escuro: pisoDaCor(corNoMaterial(ESCURO, pedra, padrao)),
  }
  cena.corDoPiso = tons.escuro
  const kx = c.w / LARGURA
  const ky = c.h / ALTURA
  return {
    c,
    cena,
    X: (u) => u * kx,
    Y: (v) => v * ky,
    k: Math.min(kx, ky),
    ky,
    tons,
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, pedra, { tabua: 0, bisel: 0.9, contorno: 0.24, semente: 800 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, _p, s) => pintar(x, y, s) }))
    },
  }
}

/** A luz de um corpo redondo de pé, de -1 (a beira da esquerda) a 1: o claro do lado da luz, o escuro e o reflexo. */
export function luzDoRedondo(n: number): number {
  const brilho = (n + 0.42) / 0.5
  const paraLa = n > 0 ? n : 0
  return 0.12 * Math.max(0, 1 - brilho * brilho) - 0.31 * paraLa * Math.sqrt(paraLa) + (n > 0.86 ? (n - 0.86) * 0.6 : 0) - (n < -0.8 ? (-0.8 - n) * 0.7 : 0)
}

/** O roxo fosco que subiu do chão: manchado, mais forte no pé, sem beira reta. */
export function sujarDeRoxo(t: Templo, x: number, y: number, s: Float32Array, forca: number): void {
  const alto = (t.Y(PE_DAS_COLUNAS) - y) / t.ky
  if (alto > ALTO_DO_ROXO * 1.5) return
  const quanto = suave(ALTO_DO_ROXO, 0, alto + ruido(x * 0.08 + 5.1, y * 0.07) * 0.2 + ruido(x * 0.3, y * 0.14 + 8) * 0.07)
  tingir(s, t.tons.roxo, quanto * forca)
}

// ---------- o fundo e os degraus ----------

/** A parede de trás, no escuro: as fiadas mal aparecem, as colunas fazem sombra nela, e no meio está a porta. */
function fundo(t: Templo): void {
  const { X, Y, k, ky, tons } = t
  const fiada = 0.24 * ky
  const meiaPorta = Math.min(X(0.3), 0.36 * k)
  const altoDaPorta = Y(0.13)
  t.por(caixa(X(-3.62), Y(ALTO_DAS_COLUNAS - 0.02), X(3.62), Y(PE_DAS_COLUNAS + 0.02), 0), (x, y, s) => {
    const qual = Math.floor(y / fiada)
    acharPedra(x, 0.62 * k, 90 + qual)
    const emBaixo = (y / fiada - qual) * fiada
    pintarPedra(s, tons.dentro, mancha(x, y, 13) * 0.9 + (hash(PEDRA[2], qual, 14) - 0.5) * 0.3)
    let luz = 0.4 * (luzDaQuina(PEDRA[0], 0.07) + luzDaQuina(PEDRA[1], -0.05) + luzDaQuina(emBaixo, -0.04) + luzDaQuina(fiada - emBaixo, 0.06))
    // Debaixo da viga não chega luz nenhuma; embaixo, o chão devolve um pouco.
    luz -= 0.17 * suave(Y(0.42), Y(ALTO_DAS_COLUNAS), y)
    luz += 0.05 * suave(Y(0.7), Y(1.1), y)
    // A sombra de cada coluna, caída para a direita.
    const i = Math.floor((x / X(1) - PRIMEIRA) / ENTRE_COLUNAS)
    const daColuna = (x - X(eixoDaColuna(i))) / k
    if (i >= 0 && i < COLUNAS) luz -= 0.15 * suave(0.66, 0.52, daColuna)
    // A porta: a moldura gasta e o breu dentro.
    const naPorta = Math.abs(x) - meiaPorta
    if (y > altoDaPorta && naPorta < 0) {
      tingir(s, tons.dentro.escuro, 0.85)
      luz = -0.06
    } else if (y > altoDaPorta - 0.07 * ky && naPorta < 0.07 * k) {
      luz = 0.07 - (x > 0 ? 0.05 : 0) + (y < altoDaPorta ? 0.03 : 0) + ruido(x * 0.3, y * 0.2) * 0.06
    }
    // O chão do pórtico, um fio claro atrás das colunas.
    const ateOChao = Y(PE_DAS_COLUNAS) - y
    if (ateOChao < 0.05 * ky) {
      pintarPedra(s, tons.funda, mancha(x, y, 17) * 0.6)
      luz = -0.06
    }
    s[3] += luz
  }, { bisel: 0, contorno: 0 })
}

/** Os três degraus: de cada um vê-se um fio do piso, claro, e o espelho. */
function degraus(t: Templo): void {
  const { X, Y, k, tons } = t
  DEGRAUS.forEach(({ y0, y1, meia }, i) => {
    const [cima, baixo] = [Y(y0), Y(y1)]
    const piso = (baixo - cima) * 0.34
    t.por(caixa(X(-meia), cima, X(meia), baixo + 0.6, 1), (x, y, s) => {
      const gasto = ruido(x * 0.045 + i * 7, 3.3) * 1.1
      const dentro = y - cima
      acharPedra(x + ruido(y * 0.2, x * 0.03) * 1.5, 1.05 * k, 120 + i)
      const juntas = luzDaQuina(PEDRA[0], 0.08) + luzDaQuina(PEDRA[1], -0.07)
      const tomDela = (hash(PEDRA[2], i, 121) - 0.5) * 0.4
      if (dentro < piso + gasto) {
        pintarPedra(s, tons.clara, mancha(x, y * 1.6, 23 + i) * 0.8 + tomDela)
        s[3] += 0.03 + juntas + (dentro > piso + gasto - 1.1 ? 0.1 : 0) - (dentro < 1.4 ? 0.14 * (1 - dentro / 1.4) : 0)
      } else {
        pintarPedra(s, tons.funda, mancha(x, y * 1.4 + 90, 29 + i) * 0.9 + tomDela)
        const doPe = baixo - y
        s[3] += 0.02 + juntas - (doPe < 2.4 ? 0.16 * (1 - Math.max(0, doPe) / 2.4) : 0) - (dentro < piso + gasto + 1.6 ? 0.09 : 0)
      }
      if (i === 0) sujarDeRoxo(t, x, y, s, 0.3)
    }, { bisel: 0.4, contorno: 0.26 })
  })
}

// ---------- as colunas ----------

/** Uma coluna: o plinto e o toro, o fuste canelado em tambores, o equino e o ábaco. `i` dá a cada uma o seu gasto. */
function coluna(t: Templo, i: number): void {
  const { X, Y, k, ky, tons } = t
  const cx = X(eixoDaColuna(i))
  baseDaColuna(t, cx, i)
  const pe = Y(PE_DAS_COLUNAS) - BASE * ky
  const alto = Y(ALTO_DAS_COLUNAS) + CAPITEL * ky
  const raio = (y: number): number => {
    const sobe = limitar((pe - y) / (pe - alto), 0, 1)
    return k * (RAIO_NO_PE + (RAIO_NO_ALTO - RAIO_NO_PE) * sobe * Math.sqrt(sobe) + 0.01 * Math.sin(Math.PI * sobe))
  }
  const juntas = Array.from({ length: TAMBORES - 1 }, (_, j) => pe + ((alto - pe) * (j + 1 + (hash(i, j, 501) - 0.5) * 0.5)) / TAMBORES)
  const larga = k * RAIO_NO_PE + 1
  const fuste: Forma = {
    b: [cx - larga, alto - 0.6, cx + larga, pe + 0.6],
    d: (x, y) => Math.max(Math.abs(x - cx) - raio(y), alto - y, y - pe),
  }
  t.por(fuste, (x, y, s) => {
    const n = limitar((x - cx) / raio(y), -1, 1)
    let tambor = 0
    while (tambor < juntas.length && y < juntas[tambor]) tambor += 1
    // Cada tambor assentou um nada torto em cima do outro: as caneluras não casam direito.
    const fase = (Math.asin(n) / Math.PI + 0.5) * CANELURAS + (hash(i, tambor, 503) - 0.5) * 0.3
    const f = fase - Math.floor(fase)
    pintarPedra(s, tons.meia, mancha(x * 1.1 + i * 83, y * 0.8, 31 + i) * 0.95 + (hash(i, tambor, 505) - 0.5) * 0.34)
    let luz = luzDoRedondo(n)
    // Onde a pedra esfarelou a canelura some e fica a pedra clara.
    const esfarelou = suave(0.2, 0.34, ruido(x * 0.11 + i * 31, y * 0.075 + i * 7))
    const aberta = Math.sqrt(1 - n * n)
    const larguraDela = ((Math.PI * k * RAIO_NO_PE) / CANELURAS) * aberta
    const daAresta = Math.min(f, 1 - f) * larguraDela
    const canelura = (f - 0.5) * 0.36 * (0.35 + 0.65 * aberta) + (daAresta < 0.9 ? 0.13 * (1 - daAresta / 0.9) : -0.03)
    luz += canelura * (1 - 0.85 * esfarelou) + 0.06 * esfarelou
    for (const junta of juntas) {
      const longe = y - junta
      if (longe > -0.7 && longe < 0.7) luz -= 0.2
      else if (longe >= 0.7 && longe < 1.9) luz += 0.07
    }
    // A sombra da viga no alto e o escuro no encontro com a base.
    luz -= 0.2 * suave(alto + 0.2 * ky, alto, y) + 0.12 * suave(pe - 0.05 * ky, pe, y)
    s[3] += luz
    sujarDeRoxo(t, x, y, s, 0.66)
  }, { bisel: 0, contorno: 0.26 })
  capitelDaColuna(t, cx, i)
}

/** O que fica no chão: o plinto quadrado e o toro redondo em cima dele. */
export function baseDaColuna(t: Templo, cx: number, i: number): void {
  const { Y, k, ky, tons } = t
  const pe = Y(PE_DAS_COLUNAS)
  const emCima = pe - 0.06 * ky
  t.por(caixa(cx - 0.36 * k, emCima, cx + 0.36 * k, pe, 0.8), (x, y, s) => {
    pintarPedra(s, tons.meia, mancha(x + i * 57, y, 41) * 0.9)
    s[3] += (y < emCima + 1.3 ? 0.12 : -0.05) - 0.16 * suave(0.05 * k, 0.36 * k, x - cx)
    sujarDeRoxo(t, x, y, s, 0.6)
  }, { bisel: 0.6, projeta: { dist: 1.6, forca: 0.32, suave: 1.4 } })
  const meio = pe - 0.09 * ky
  const grosso = 0.036 * ky
  t.por(capsula(cx - 0.3 * k, meio, cx + 0.3 * k, meio, grosso), (x, y, s) => {
    pintarPedra(s, tons.meia, mancha(x + i * 57, y * 1.5, 43) * 0.9)
    s[3] += luzDoRedondo((x - cx) / (0.34 * k)) - ((y - meio) / grosso) * 0.14
    sujarDeRoxo(t, x, y, s, 0.62)
  }, { bisel: 0.5 })
}

/** O capitel: o equino, que abre, e o ábaco. Um ou outro perdeu o canto. */
function capitelDaColuna(t: Templo, cx: number, i: number): void {
  const { Y, k, ky, tons } = t
  const alto = Y(ALTO_DAS_COLUNAS)
  const doEquino = alto + 0.06 * ky
  const pe = alto + CAPITEL * ky
  const lado: readonly Ponto[] = [[RAIO_NO_ALTO, pe + 0.5], [RAIO_NO_ALTO + 0.012, pe - 0.016 * ky], [0.305, pe - 0.046 * ky], [0.33, doEquino - 0.4]]
  const equino = poligono([...lado.map(([a, y]): Ponto => [cx + a * k, y]), ...[...lado].reverse().map(([a, y]): Ponto => [cx - a * k, y])])
  t.por(equino, (x, y, s) => {
    pintarPedra(s, tons.meia, mancha(x + i * 57, y * 1.5, 47) * 0.9)
    s[3] += luzDoRedondo((x - cx) / (0.33 * k)) - 0.14 * suave(doEquino + 0.04 * ky, doEquino, y) - 0.04
  }, { bisel: 0.5, projeta: { dist: 1.8, forca: 0.3, suave: 1.4 } })
  const abaco = caixa(cx - 0.36 * k, alto - 0.4, cx + 0.36 * k, doEquino, 0.7)
  const sorte = hash(i, 1, 521)
  const ladoDaQuebra = sorte < 0.3 ? -1 : sorte > 0.72 ? 1 : 0
  const canto = cx + ladoDaQuebra * 0.36 * k
  const forma = ladoDaQuebra === 0 ? abaco : menos(abaco, poligono([[canto + ladoDaQuebra * 3, doEquino + 2], [canto - ladoDaQuebra * 0.13 * k, doEquino + 2], [canto - ladoDaQuebra * 0.07 * k, doEquino - 0.028 * ky], [canto + ladoDaQuebra * 3, alto + 0.008 * ky]]))
  t.por(forma, (x, y, s) => {
    pintarPedra(s, tons.clara, mancha(x + i * 57, y, 53) * 0.9)
    s[3] += 0.02 - 0.17 * suave(0, 0.36 * k, x - cx) + (y > doEquino - 1.2 ? -0.08 : 0)
  }, { bisel: 0.7, projeta: { dist: 1.8, forca: 0.32, suave: 1.5 } })
}

// ---------- a viga de pedra ----------

function viga(t: Templo): void {
  const { X, Y, k, ky, tons } = t
  // A arquitrave: um bloco de eixo a eixo das colunas, em duas faixas, a de cima um nada saída.
  const [a0, a1] = [Y(ARQUITRAVE), Y(ALTO_DAS_COLUNAS)]
  const meio = (a0 + a1) / 2 + 0.01 * ky
  t.por(caixa(X(-3.74), a0 - 0.5, X(3.74), a1, 0.8), (x, y, s) => {
    const u = (x / X(1) - PRIMEIRA) / ENTRE_COLUNAS + ruido(y * 0.2, x * 0.02) * 0.03
    const bloco = Math.floor(u)
    const daJunta = (u - bloco) * X(ENTRE_COLUNAS)
    pintarPedra(s, tons.meia, mancha(x, y * 1.2, 61) * 1 + (hash(bloco, 1, 62) - 0.5) * 0.34)
    let luz = luzDaQuina(daJunta, 0.08) + luzDaQuina(X(ENTRE_COLUNAS) - daJunta, -0.08) + (y < meio ? 0.02 : -0.05)
    if (Math.abs(y - meio) < 0.7) luz -= 0.14
    else if (y > meio && y < meio + 1.8) luz -= 0.06
    if (a1 - y < 1.6) luz -= 0.13
    // A água que escorreu do friso.
    const agua = ruido(x * 0.13 + 4.2, y * 0.03)
    if (agua > 0.2) luz -= (agua - 0.2) * 0.5
    s[3] += luz
  }, { bisel: 0.7, projeta: { dist: 1.5, forca: 0.28, suave: 1.4 } })
  // O friso, recuado, com os tríglifos: um em cada coluna e um em cada vão.
  const [f0, f1] = [Y(FRISO), Y(ARQUITRAVE)]
  const entre = X(ENTRE_COLUNAS / 2)
  t.por(caixa(X(-3.7), f0 - 1, X(3.7), f1, 0.4), (x, y, s) => {
    const j = Math.round((x - X(PRIMEIRA)) / entre)
    const doEixo = (x - X(PRIMEIRA) - j * entre) / k
    const longe = Math.abs(doEixo)
    pintarPedra(s, longe < 0.105 ? tons.meia : tons.funda, mancha(x, y, 67) * 0.95)
    let luz = -0.02
    if (longe < 0.105) {
      // Dois sulcos de pé e os cantos chanfrados; num ou noutro, a pedra caiu e o sulco sumiu.
      const gasto = hash(j, 3, 68) < 0.25 && y > (f0 + f1) / 2 ? 0.2 : 1
      const sulco = Math.abs(longe - 0.036) * k
      if (sulco < 0.95) luz -= 0.17 * gasto
      else if (doEixo * k > 0 && sulco < 1.7) luz += 0.06 * gasto
      if (longe > 0.092) luz += doEixo < 0 ? 0.1 : -0.12
    } else if (longe < 0.14 && doEixo > 0) luz -= 0.1
    luz -= 0.2 * suave(f0 + 0.075 * ky, f0, y)
    s[3] += luz
  }, { bisel: 0.3, contorno: 0.2 })
  // A cornija, a que mais sai: clara em cima, com a sombra forte no friso.
  const [c0, c1] = [Y(PE_DO_FRONTAO), Y(FRISO)]
  const cornija = menos(caixa(X(-3.96), c0, X(3.96), c1 + 0.8, 0.8), poligono([[X(1.62), c1 + 3], [X(1.68), c1 - 0.02 * ky], [X(1.8), c1 - 0.035 * ky], [X(1.9), c1 - 0.012 * ky], [X(1.94), c1 + 3]]))
  t.por(cornija, (x, y, s) => {
    acharPedra(x + ruido(y * 0.2, x * 0.02) * 1.4, 1.1 * k, 70)
    pintarPedra(s, tons.clara, mancha(x, y * 1.3, 71) * 1 + (hash(PEDRA[2], 1, 72) - 0.5) * 0.34)
    const desce = (y - c0) / (c1 - c0)
    s[3] += (desce < 0.42 ? 0.06 : desce < 0.56 ? -0.1 : -0.04) + luzDaQuina(PEDRA[0], 0.08) + luzDaQuina(PEDRA[1], -0.07)
  }, { bisel: 0.9, contorno: 0.28, projeta: { dist: 4.2, forca: 0.42, suave: 2.6 } })
}

// ---------- o frontão ----------

/** A linha de cima do frontão em `x` (px), descida `desce` casas. */
export function aguaDoFrontao(t: Templo, x: number, desce: number): number {
  return t.Y(PONTA + desce) + (t.Y(PE_DO_FRONTAO - 0.07) - t.Y(PONTA)) * (Math.abs(x) / t.X(4))
}

function frontao(t: Templo): void {
  const { X, Y, k, ky, tons } = t
  const pe = Y(PE_DO_FRONTAO)
  const agua = (u: number, desce: number): Ponto => [X(u), aguaDoFrontao(t, X(u), desce)]
  // As peças grandes do frontão são contas de reta, não polígonos: a caixa delas é enorme e o polígono saía caro.
  const topo = Y(PONTA)
  const ponta = X(4)
  const cai = (aguaDoFrontao(t, ponta, 0) - topo) / ponta
  const inclina = 1 / Math.hypot(1, cai)
  // O tímpano, recuado: três fiadas de pedra e a sombra da cornija no alto.
  const altoDoTimpano = topo + (CORNIJA_INCLINADA - 0.03) * ky
  const timpano: Forma = {
    b: [X(-3.7), altoDoTimpano, X(3.7), pe + 0.5],
    d: (x, y) => Math.max((altoDoTimpano + cai * Math.abs(x) - y) * inclina, y - pe - 0.5, Math.abs(x) - X(3.7)),
  }
  const fiada = 0.265 * ky
  t.por(timpano, (x, y, s) => {
    const doPe = pe - y + ruido(x * 0.03, 1.2) * 1.6
    const qual = Math.floor(doPe / fiada)
    const nela = doPe - qual * fiada
    acharPedra(x + ruido(y * 0.15, x * 0.02) * 1.6, 0.98 * k, 80 + qual)
    pintarPedra(s, tons.funda, mancha(x, y, 81) * 1.05 + (hash(PEDRA[2], qual, 82) - 0.5) * 0.3)
    let luz = 0.75 * (luzDaQuina(PEDRA[0], 0.07) + luzDaQuina(PEDRA[1], -0.06) + luzDaQuina(nela, -0.05) + luzDaQuina(fiada - nela, 0.07))
    const daAgua = (y - aguaDoFrontao(t, x, CORNIJA_INCLINADA)) / ky
    luz -= (x < 0 ? 0.22 : 0.15) * suave(0.16, 0, daAgua)
    // O que escorreu da cornija em tantos anos.
    const escorreu = ruido(x * 0.12 + 9.4, y * 0.025 + 2)
    if (escorreu > 0.17) luz -= (escorreu - 0.17) * 0.55
    s[3] += luz
  }, { bisel: 0, contorno: 0 })
  relevo(t)
  // A cornija inclinada, uma água de cada lado: a faixa de baixo e a moldura clara em cima dela. A da esquerda perdeu uma lasca.
  for (const lado of [-1, 1]) {
    const pintar = (tom: TomDaPedra, sal: number, grosso: number): Pintar => (x, y, s) => {
      acharPedra(x + (y - topo) * 0.22 * lado, 0.92 * k, sal)
      pintarPedra(s, tom, mancha(x, y, sal) * 1 + (hash(PEDRA[2], sal, 84) - 0.5) * 0.36)
      const desce = (y - topo - cai * Math.abs(x)) / (grosso * ky)
      s[3] += (lado < 0 ? 0.05 : -0.06) + (desce < 0.3 ? 0.06 : desce > 0.78 ? -0.12 : -0.01) + luzDaQuina(PEDRA[0], 0.08) + luzDaQuina(PEDRA[1], -0.07)
    }
    const [l0, l1] = lado < 0 ? [-2.62, -2.2] : [2.95, 3.16]
    const lasca = poligono([agua(l0, -0.06), agua(l0 + 0.04, 0.03), agua(l0 + 0.16, lado < 0 ? 0.085 : 0.05), agua(l1 - 0.1, 0.045), agua(l1, -0.06)])
    const faixa = (desce: number): Forma => ({
      b: [lado < 0 ? -ponta : 0, topo, lado < 0 ? 0 : ponta, pe],
      d(x, y) {
        const a = y - topo - cai * Math.abs(x)
        const d = Math.max(-a * inclina, (a - desce * ky) * inclina, -x * lado, x * lado - ponta, y - pe)
        return x > lasca.b[0] - 2 && x < lasca.b[2] + 2 ? Math.max(d, -lasca.d(x, y)) : d
      },
    })
    t.por(faixa(CORNIJA_INCLINADA), pintar(tons.meia, 85 + lado, CORNIJA_INCLINADA), { bisel: 0.8, contorno: 0.28, projeta: { dist: 3.6, forca: 0.36, suave: 2.4 } })
    t.por(faixa(MOLDURA), pintar(tons.clara, 88 + lado, MOLDURA), { bisel: 0.9, contorno: 0.24, projeta: { dist: 1.2, forca: 0.26, suave: 1.2 } })
  }
}

const juntar = (formas: readonly Forma[]): Forma => formas.reduce((a, b) => uniao(a, b))

/**
 * Uma onda do relevo, a contar do meio dela, em casas: anda para o meio do frontão, sobe, quebra e enrola a ponta.
 * E a onda pequena que vem atrás, e o risco que acompanha o lombo da grande.
 */
const ONDA: readonly Ponto[] = [
  [-0.95, 0.215], [-0.62, 0.2], [-0.38, 0.14], [-0.2, 0.055], [-0.02, -0.045], [0.16, -0.12], [0.34, -0.155], [0.5, -0.14], [0.61, -0.08], [0.655, 0], [0.61, 0.065],
  [0.585, 0.005], [0.53, -0.035], [0.455, -0.04], [0.395, 0], [0.375, 0.06], [0.405, 0.125], [0.5, 0.178], [0.64, 0.205], [0.8, 0.215],
]
const ONDA_DE_TRAS: readonly Ponto[] = [[-1.38, 0.215], [-1.12, 0.19], [-0.97, 0.14], [-0.85, 0.095], [-0.73, 0.08], [-0.64, 0.105], [-0.61, 0.155], [-0.645, 0.175], [-0.7, 0.145], [-0.755, 0.155], [-0.745, 0.19], [-0.66, 0.215]]
const RISCO_DA_ONDA: readonly Ponto[] = [[-0.5, 0.195], [-0.24, 0.125], [-0.02, 0.03], [0.15, -0.04], [0.3, -0.08]]
/** O meio de cada onda, longe do meio do frontão. */
const LUGAR_DA_ONDA = 1.76

/** A âncora deitada e as duas ondas, talhadas em meio relevo: as beiras do alto à esquerda pegam luz. */
function relevo(t: Templo): void {
  const { X, Y, k, ky, tons } = t
  const cy = Y(MEIO_DO_RELEVO)
  const em = (cx: number) => (a: number, b: number): Ponto => [cx + a * k, cy + b * ky]
  const pintar = (sal: number): Pintar => (x, y, s) => {
    pintarPedra(s, tons.meia, mancha(x * 1.2, y * 1.2, sal) * 0.9 + 0.12)
    s[3] += 0.02
  }
  const talha = { bisel: 1.5, contorno: 0.3, projeta: { dist: 2.2, forca: 0.42, suave: 1.6 } }
  const p = em(X(0))
  const redonda = (a: number, b: number, r: number): Forma => elipse(p(a, b)[0], p(a, b)[1], r * k, r * k)
  const barra = (a: Ponto, b: Ponto, r: number): Forma => capsula(a[0], a[1], b[0], b[1], r * k)
  const ancora = juntar([
    menos(redonda(-0.76, 0, 0.105), redonda(-0.76, 0, 0.05)),
    barra(p(-0.64, 0), p(0.7, 0), 0.038),
    barra(p(-0.47, -0.2), p(-0.47, 0.2), 0.034),
    redonda(-0.47, -0.21, 0.052),
    redonda(-0.47, 0.21, 0.052),
    cadeia([p(0.4, -0.2), p(0.55, -0.175), p(0.67, -0.1), p(0.72, 0), p(0.67, 0.1), p(0.55, 0.175), p(0.4, 0.2)], 0.04 * k),
    poligono([p(0.25, -0.235), p(0.5, -0.265), p(0.43, -0.125)]),
    poligono([p(0.25, 0.235), p(0.5, 0.265), p(0.43, 0.125)]),
  ])
  t.por(ancora, pintar(95), talha)
  for (const lado of [-1, 1]) {
    const o = em(X(LUGAR_DA_ONDA * lado))
    // A da direita é um nada mais baixa e mais curta: foi outra mão que talhou.
    const naPedra = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([a, b]) => o(-a * lado * (lado > 0 ? 0.96 : 1), lado > 0 ? 0.215 - (0.215 - b) * 0.94 : b))
    t.por(poligono(naPedra(ONDA_DE_TRAS)), pintar(101 + lado), talha)
    t.por(poligono(naPedra(ONDA)), pintar(97 + lado), talha)
    t.por(cadeia(naPedra(RISCO_DA_ONDA), 0.009 * k), (_x, _y, s) => {
      pintarPedra(s, tons.funda, -0.5)
    }, { bisel: 0, contorno: 0, alfa: 0.75 })
  }
}

/** As rachaduras: um fio escuro e quebrado que atravessa a arquitrave, outro no tímpano e outro que desce uma coluna. */
const RACHADURAS: readonly (readonly Ponto[])[] = [
  [[-2.87, -0.31], [-2.845, -0.275], [-2.84, -0.24], [-2.79, -0.2], [-2.785, -0.17]],
  [[0.92, -1.07], [0.955, -1.0], [0.95, -0.94], [1.005, -0.86], [1.02, -0.77]],
  [[-2.17, -0.02], [-2.12, 0.08], [-2.125, 0.15], [-2.06, 0.23], [-2.05, 0.35], [-1.985, 0.43]],
]

function rachar(t: Templo): void {
  for (const pontos of RACHADURAS) {
    const linha = pontos.map(([u, v]): Ponto => [t.X(u), t.Y(v)])
    // A beira de cá da rachadura pega luz; o fundo é escuro e afina no fim.
    t.por(cadeia(linha.map(([x, y]): Ponto => [x + 0.8, y + 0.5]), 0.45), (_x, _y, s) => pintarPedra(s, t.tons.clara, 0.2), { bisel: 0, contorno: 0, alfa: 0.4 })
    t.por(cadeia(linha, 0.5), (_x, _y, s) => pintarPedra(s, t.tons.dentro, -0.3), { bisel: 0, contorno: 0, alfa: 0.8 })
  }
}

/**
 * O templo inteiro na cena. `semColuna` deixa uma das seis de fora (só a base dela fica), para a versão pôr outra coisa
 * no lugar.
 */
export function erguerTemplo(c: ContextoDoMovel, cena: Cena, semColuna = -1): Templo {
  const t = novoTemplo(c, cena)
  const { X, Y, k } = t
  const pe = caixa(X(-3.95), Y(1.34), X(3.95), Y(1.47), 1)
  cena.sombras.push({ forma: pe, z: 0.34 * k, forca: 0.3, suave: 3 }, contato(pe, 0.34))
  fundo(t)
  degraus(t)
  for (let i = 0; i < COLUNAS; i += 1) {
    if (i === semColuna) baseDaColuna(t, X(eixoDaColuna(i)), i)
    else coluna(t, i)
  }
  viga(t)
  frontao(t)
  rachar(t)
  return t
}

export const montarFrontaoDeTemplo: MontarMovel = (c, cena) => {
  erguerTemplo(c, cena)
}
