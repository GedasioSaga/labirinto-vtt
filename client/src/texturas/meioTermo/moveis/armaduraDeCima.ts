/**
 * ARMADURA NO SUPORTE, VISTA DE CIMA (22/12/2026, item 16 do goal, 0,7 x 0,6 casa): a armadura em pé que faz fila no
 * corredor do castelo, de frente para baixo. Este arquivo é a 1ª versão, a DE AÇO; a de gala, a de lança, a enferrujada e
 * o suporte vazio moram em `versoes/armaduraDeCimaVersoes.ts`. A `armadura` do catálogo é a de frente, para encostar na
 * parede de fundo; esta é a que combina com os móveis vistos de cima.
 *
 * COMO LÊ a 25% de zoom: um T de aço, o elmo claro no meio de duas meias-luas, em cima de um quadrado de madeira. De cima
 * uma pessoa é ombro e cabeça; então o elmo é maior que na vida, com a crista ao comprido, e as ombreiras são três
 * lâminas em degrau. O vão do pescoço, bem escuro, é o que diz que não tem ninguém dentro. Braço não há: visto do alto ele
 * some debaixo do ombro, e a manopla à mostra lia como pata.
 *
 * As alturas fazem o resto: bota embaixo, peito no meio, ombro mais alto, elmo por último, cada um com a sombra dele no
 * de baixo, e a sombra comprida no chão. Lugares: `metal` (a guarnição: a crista, os rebites, as fivelas e os pregos da
 * base) e `madeira` (a base e o suporte). O aço da armadura é fixo.
 */
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, caixa, dentroDe, elipse, elipseGirada, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao } from './motor'
import { mancha, tabuas } from './apoioDosCaixotes'
import { claridade, liso, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, ESCURO_DO_FERRO, type Coisa } from './apoioDasMiudezasDeMesa'
import { contida, FERRUGEM, limitar } from './apoioDasArmas'
import { polido } from './apoioDosEscudos'

/** A medida em que a armadura é desenhada (px do protótipo). */
export const PEGADA_DA_ARMADURA_DE_CIMA: Ponto = [39.2, 33.6]

/** O que muda de uma armadura para a outra. */
export interface Feicao {
  /** Quanto do aço a ferrugem tomou, de 0 a 1. */
  readonly ferrugem: number
  /** A guarnição corre por todas as beiras (a de gala), e não só na crista. */
  readonly gala: boolean
  /** A ombreira da direita escorregou e a crista perdeu um pedaço. */
  readonly caida: boolean
  readonly sem: number
}

const ESCURO: MaterialDaPeca = liso([0x40, 0x3e, 0x3e])
/** Os degraus de aço, de baixo para cima: o elmo é a única chapa no aço claro. */
const TOM_DA_BOTA = 0.76
const TOM_DO_PEITO = 0.84
const TOM_DO_ELMO = 1.02
/** A altura do ombro (px): é ela que faz a sombra comprida no chão. */
const ALTURA_DO_OMBRO = 56
/** Px de sombra por px de altura (o passo da sombra do motor). */
const PASSO_DA_SOMBRA = 0.342

// ---------- a base ----------

/** A base de tábuas com a moldura e os pregos: o pé do suporte. */
export function baseDoSuporte(coisa: Coisa, cena: Cena, mad: MaterialDaPeca, metal: MaterialDaPeca, sem: number): void {
  const { por } = coisa
  const inteira = caixa(-13.4, -13, 13.4, 15.8, 1.2)
  cena.sombras.push(contato(inteira, 0.34), { forma: inteira, z: 5 })
  por(inteira, mad, { tabua: 0, bisel: 1.3, contorno: 0.24, tom: 1, semente: sem })
  tabuas(por, [-11, -10.6, 11, 13.4], 4, mad, 0.86, sem + 1)
  for (const [x, y] of [[-12.1, -11.7], [12.1, -11.7], [-12.1, 14.5], [12.1, 14.5]]) cravo(por, x, y, 0.8, metal, sem + 6, 0.94)
}

/** A sombra que uma coisa a `z` px de altura faz na base. */
function naBase(z: number, forca = 0.4): Projecao {
  return { dist: z * PASSO_DA_SOMBRA, forca, suave: 0.8 + z * 0.03 }
}

// ---------- as chapas ----------

interface Chapa {
  readonly forma: Forma
  /** O meio e os raios do bojo: a luz cai dali para a beira. */
  readonly meio: Ponto
  readonly raio: Ponto
  readonly cai: number
  readonly tom: number
  readonly sem: number
  readonly sombra?: Projecao
}

/** Uma chapa de aço abaulada, com a beira virada e, conforme a feição, a guarnição e a ferrugem. */
function chapa(coisa: Coisa, q: Chapa, f: Feicao, guarnicao: MaterialDaPeca): void {
  const { por, luz, pintada } = coisa
  const [cx, cy] = q.meio
  const [rx, ry] = q.raio
  por(q.forma, ACO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.26,
    metal: 0,
    tom: q.tom,
    semente: q.sem,
    projeta: q.sombra,
    textura: pintada((px, py, s, escala) => {
      const [dx, dy] = [(px - cx) / rx, (py - cy) / ry]
      s[3] += contida(claridade(luz, -q.cai * dx, -q.cai * dy) + ruido(px * 0.34 + q.sem, py * 0.34) * 0.13)
      const ate = -q.forma.d(px, py)
      if (f.gala) tingir(s, guarnicao.rgb, 0.96 * traco(ate - 0.75, 0.62, escala))
      else s[3] += 0.07 * traco(ate - 1, 0.34, escala) - 0.12 * traco(ate - 1.6, 0.3, escala)
      if (f.ferrugem > 0) enferrujar(px, py, s, f.ferrugem, q.sem)
    }),
  })
}

/** A ferrugem: manchas de beira comida, mais escuras no miolo, e o aço ainda à vista entre elas. */
function enferrujar(px: number, py: number, s: Float32Array, quanto: number, sem: number): void {
  const n = ruido(px * 0.3 + sem * 0.7, py * 0.3) + ruido(px * 0.95, py * 0.95 + sem) * 0.5
  const k = limitar((n + quanto - 0.5) * 4.2, 0, 1)
  tingir(s, FERRUGEM, 0.86 * k)
  s[3] -= 0.1 * k * limitar((n + quanto - 0.8) * 4, 0, 1)
}

/** A bota de ferro: o bico comprido em lâminas, que é o que se vê dela por baixo do peito. */
function bota(coisa: Coisa, lado: 1 | -1, f: Feicao, guarnicao: MaterialDaPeca): void {
  const forma = poligono(([[2.4, 5], [7.8, 5], [8.3, 9.4], [8, 12.6], [6.9, 15], [5.6, 15.8], [4.2, 15.2], [3, 12.8], [2.3, 9.6]] as const).map(([x, y]): Ponto => [lado * x, y]))
  chapa(coisa, { forma, meio: [lado * 5, 9], raio: [3, 9], cai: 0.55, tom: TOM_DA_BOTA, sem: f.sem + (lado < 0 ? 1 : 2), sombra: naBase(4) }, { ...f, gala: false }, guarnicao)
  for (const y of [10, 12.2]) coisa.por(cadeia([[lado * 2.9, y - 0.4], [lado * 5.3, y + 0.2], [lado * 7.7, y - 0.4]], 0.24), ESCURO, { bisel: 0, contorno: 0, alfa: 0.42, semente: f.sem + 3 })
}

/** O fraldão que aparece por baixo do peito, o peito com a quina no meio e as costas por trás do elmo. */
function peito(coisa: Coisa, f: Feicao, guarnicao: MaterialDaPeca): void {
  const baixa = { ...f, gala: false }
  chapa(coisa, { forma: elipse(0, 3.4, 9, 6.6), meio: [0, 3.4], raio: [9, 6.6], cai: 0.5, tom: 0.64, sem: f.sem + 9, sombra: naBase(12) }, baixa, guarnicao)
  chapa(coisa, { forma: elipse(0, -4, 10.8, 5.6), meio: [0, -4], raio: [10.8, 5.6], cai: 0.6, tom: 0.72, sem: f.sem + 10, sombra: naBase(20) }, baixa, guarnicao)
  const { por, luz, pintada } = coisa
  const forma = mancha([[-10.8, -2.4], [-10, 2.2], [-6.2, 6.2], [0, 8.4], [6.2, 6.2], [10, 2.2], [10.8, -2.4], [0, -5]])
  por(forma, ACO, {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.26,
    metal: 0,
    tom: TOM_DO_PEITO,
    semente: f.sem + 11,
    projeta: { dist: 2.6, forca: 0.46, suave: 1 },
    textura: pintada((px, py, s, escala) => {
      const lado = limitar(px * 1.8, -1, 1)
      const desce = -0.5 * limitar((py + 2) / 9, -0.2, 1)
      s[3] += contida((claridade(luz, 0.44, desce) * (1 - lado) + claridade(luz, -0.44, desce) * (1 + lado)) / 2 + ruido(px * 0.3 + 2, py * 0.3) * 0.13 + 0.12 * traco(px, 0.36, escala))
      if (f.gala) tingir(s, guarnicao.rgb, 0.96 * traco(-forma.d(px, py) - 0.8, 0.62, escala))
      if (f.ferrugem > 0) enferrujar(px, py, s, f.ferrugem, f.sem + 11)
    }),
  })
}

/** As lâminas da ombreira, da ponta do ombro para o pescoço: [x, y, raio x, raio y, tom]. A faixa à vista de cada uma tem uns 3 px. */
const LAMINAS_DO_OMBRO: readonly (readonly [number, number, number, number, number])[] = [
  [14.4, 0.4, 5.1, 5.6, 0.84],
  [12.1, -0.6, 5.3, 6.7, 0.88],
  [9.6, -1.6, 5.3, 7.4, 0.94],
]

/**
 * A ombreira: três meias-luas em degrau, a de dentro por cima, com os rebites que prendem uma na outra. A luz é a de um
 * bojo só: com cada lâmina abaulada por conta própria, o ombro virava uma lagarta.
 */
function ombreira(coisa: Coisa, lado: 1 | -1, f: Feicao, guarnicao: MaterialDaPeca): void {
  LAMINAS_DO_OMBRO.forEach(([x, y, rx, ry, tom], i) => {
    chapa(coisa, { forma: elipseGirada(lado * x, y, rx, ry, lado * -0.12), meio: [lado * 10, -1], raio: [9.6, 7.4], cai: 0.86, tom, sem: f.sem + 20 + i + (lado < 0 ? 0 : 4), sombra: i === 0 ? naBase(18) : { dist: 1.1, forca: 0.5, suave: 0.6 } }, f, guarnicao)
  })
  for (const [x, y] of [[13.4, 4], [16.4, 3.2]]) cravo(coisa.por, lado * x, y, 0.66, guarnicao, f.sem + 29, 0.94)
}

/** Quanto o elmo e a gola ficam para trás do meio: sobra lugar na frente para o peito e a ponta das botas. */
const RECUO_DO_ELMO = -1.8

/** O elmo: a gola em volta do vão, a cúpula, a viseira de bico com a fenda dos olhos, os furos de respirar e a crista. */
function elmo(naArmadura: Coisa, f: Feicao, guarnicao: MaterialDaPeca): void {
  const { por, luz } = naArmadura
  const y0 = RECUO_DO_ELMO
  const p = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]): Ponto => [x, y + y0])
  chapa(naArmadura, { forma: elipse(0, y0, 8.7, 8), meio: [0, y0], raio: [8.7, 8], cai: 0.5, tom: 0.78, sem: f.sem + 30, sombra: { dist: 2, forca: 0.5, suave: 1 } }, f, guarnicao)
  por(elipse(0, y0, 7.3, 6.8), ESCURO, { bisel: 0, contorno: 0, semente: f.sem + 31 })
  const cupula = mancha(p([[-6.2, -0.6], [-5.5, -5], [0, -7.7], [5.5, -5], [6.2, -0.6], [5.2, 3.6], [0, 5.4], [-5.2, 3.6]]))
  chapa(naArmadura, { forma: cupula, meio: [-0.3, y0 - 1.2], raio: [6.2, 6.8], cai: 0.78, tom: TOM_DO_ELMO, sem: f.sem + 32, sombra: { dist: 3.4, forca: 0.52, suave: 1.3 } }, { ...f, gala: false }, guarnicao)
  const viseira = mancha(p([[-5.5, 1.6], [-4.5, 5.2], [-1.6, 8.2], [0, 9.6], [1.6, 8.2], [4.5, 5.2], [5.5, 1.6], [0, 3.4]]))
  por(viseira, ACO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.26,
    metal: 0,
    tom: 0.92,
    semente: f.sem + 33,
    projeta: { dist: 1.6, forca: 0.44, suave: 0.8 },
    textura: naArmadura.pintada((px, py, s, escala) => {
      const lado = limitar(px * 1.6, -1, 1)
      s[3] += contida((claridade(luz, 0.62, -0.4) * (1 - lado) + claridade(luz, -0.62, -0.4) * (1 + lado)) / 2 + ruido(px * 0.5, py * 0.5 + f.sem) * 0.1 + 0.1 * traco(px, 0.3, escala))
      if (f.gala) tingir(s, guarnicao.rgb, 0.96 * traco(-viseira.d(px, py) - 0.7, 0.5, escala))
      if (f.ferrugem > 0) enferrujar(px, py, s, f.ferrugem, f.sem + 33)
      // Os furos de respirar: três de cada lado do bico.
      const furo = (py - y0 - 5.4) / 1.25
      if (Math.abs(furo) < 1.5) s[3] -= 0.5 * traco(Math.hypot(Math.abs(px) - 2.4, (furo - Math.round(furo)) * 1.25), 0.32, escala)
    }),
  })
  // A fenda dos olhos: o traço mais escuro da peça, em arco, na beira da viseira.
  por(cadeia(p([[-4.9, 1.3], [-2.6, 2.7], [0, 3.2], [2.6, 2.7], [4.9, 1.3]]), 0.7), ESCURO, { bisel: 0, contorno: 0, semente: f.sem + 34 })
  for (const lado of [-1, 1]) cravo(por, lado * 5.5, y0 + 0.7, 0.95, guarnicao, f.sem + 35, 0.94)
  const inteira = poligono(p([[-0.9, -7.7], [0, -8.4], [0.9, -7.7], [1.15, -1.6], [0.8, 2.2], [0, 2.8], [-0.8, 2.2], [-1.15, -1.6]]))
  const crista = f.caida ? dentroDe(inteira, poligono(p([[-3, -3.6], [0.2, -2.8], [3, -4.4], [3, 5], [-3, 5]]))) : inteira
  por(crista, guarnicao, { tabua: 0, bisel: 0.8, contorno: 0.26, metal: 0.08, tom: 1, semente: f.sem + 36, projeta: { dist: 1.4, forca: 0.44, suave: 0.6 } })
}

// ---------- a armadura inteira ----------

/** A sombra no chão de quem tem a altura de uma pessoa: os ombros e o peito arrastados do pé ao alto. */
function sombraDePessoa(cena: Cena): void {
  const corpo = uniao(elipse(0, -0.6, 18.6, 6), elipse(0, -0.4, 9, 8.6))
  cena.sombras.push({ forma: corpo, z: ALTURA_DO_OMBRO, forca: 0.3, suave: 2.6 })
}

/** Da base ao elmo. `antesDoElmo` põe o que fica entre o ombro e a cabeça (a lança e a flâmula). */
export function armaduraEmPe(c: ContextoDoMovel, cena: Cena, f: Feicao, antesDoElmo?: (coisa: Coisa) => void): Coisa {
  const coisa = coisaEm(c, cena, { x: 0, y: 0, ang: 0 })
  const { madeira, metal } = c.m
  const guarnicao = polido(metal, 128)
  sombraDePessoa(cena)
  baseDoSuporte(coisa, cena, madeira, guarnicao, f.sem + 40)
  bota(coisa, -1, f, guarnicao)
  bota(coisa, 1, f, guarnicao)
  peito(coisa, f, guarnicao)
  ombreira(coisa, -1, f, guarnicao)
  if (f.caida) {
    ombreira(coisaEm(c, cena, { x: -0.6, y: 2.6, ang: 0.26 }), 1, f, guarnicao)
  } else {
    ombreira(coisa, 1, f, guarnicao)
  }
  antesDoElmo?.(coisa)
  elmo(coisa, f, guarnicao)
  return coisa
}

export const montarArmaduraDeCima: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DA_ARMADURA_DE_CIMA, (alvo) => {
    armaduraEmPe(c, alvo, { ferrugem: 0, gala: false, caida: false, sem: 10400 })
  })
}
