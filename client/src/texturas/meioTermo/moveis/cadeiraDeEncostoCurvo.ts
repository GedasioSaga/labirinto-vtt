/**
 * CADEIRA DE ENCOSTO CURVO (22/12/2026): a cadeira de taverna que abraça quem senta, para a mesa redonda, o canto da
 * lareira e a sala de guarda. Aqui a de RIPAS, em madeira clara; a de barra grossa, a de almofada e a quebrada moram em
 * `versoes/cadeiraDeEncostoCurvoVersoes.ts`.
 *
 * DE CIMA o assento é um quadrado de três tábuas, de frente arredondada, e quem diz "cadeira" é o ARCO: um U claro, mais
 * grosso no meio, que passa por fora do assento e só encosta nele dos lados. No vão de trás aparece o chão, riscado
 * pelas ripas. A 25% de zoom sobram o U e o miolo mais escuro: enfiada na mesa, só o arco fica de fora, e ainda lê.
 *
 * O arco é uma forma só (`ferradura`), com a meia largura dita ponto a ponto, porque remendado de cápsulas ele mostrava
 * a emenda no chanfro. A sombra dele cai no assento: é ela que o levanta. Pegada: 0,6 x 0,6 casa; a frente é o lado de
 * baixo. Materiais: `madeira` e `assento` (a madeira da cadeira, a palha ou um dos tecidos).
 */
import type { Rgb } from '../../ruido'
import { caixa, capsula, dentroDe, elipse, type Forma } from './formas'
import { contato, texturaDaClasse, type Cena, type MaterialDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, madeiraCrua, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_GASTO } from './apoioDosMoveisGastos'
import { ferradura, texDaAlmofada, type Ferradura } from './apoioDasCadeirasEBancos'

/** O espaço (px) em que as medidas abaixo foram feitas: a cadeira cresce e encolhe por igual com a pegada. */
export const PEGADA_DA_CADEIRA_CURVA = [33.6, 33.6] as const
export const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }

/** O alto do assento e o do arco (px do chão). */
export const ALTO_DO_ASSENTO = 0.27 * G
const ALTO_DO_ARCO = 0.46 * G

/** O assento: meia largura, onde ele começa atrás e até onde a frente redonda avança (px). */
const MEIO_ASSENTO = 12
const ATRAS = -6.4
const FRENTE = 15.9
/** Os cortes entre as três tábuas e a fresta. */
const CORTES = [-MEIO_ASSENTO, -4.3, 3.9, MEIO_ASSENTO] as const
const MEIA_FRESTA = 0.35
/** O escuro que aparece na fresta, sem virar risco preto. */
const FRESTA: Rgb = [0x5c, 0x49, 0x39]

/** A sombra do arco no assento e nas ripas. */
const SOMBRA_DO_ARCO = { dist: 2.9, forca: 0.36, suave: 1.2 } as const

/** O arco do encosto: 5,6 px no meio das costas, 3,2 nas pontas. */
export const ARCO: Ferradura = { cx: 0, cy: -0.4, r: 13.5, braco: 3.2, meia: (t) => 1.6 + 1.2 * (1 - t * t) }

/** O contorno do assento, `recuo` px para dentro. */
export function formaDoAssento(recuo = 0): Forma {
  return dentroDe(caixa(-MEIO_ASSENTO + recuo, ATRAS + recuo, MEIO_ASSENTO - recuo, FRENTE + 6, 3.2), elipse(0, -9, 27 - recuo, FRENTE + 9 - recuo))
}

/** O quadro de madeira que sobra em volta da palha e do estofado (px). */
const QUADRO_DA_PALHA = 2.3
const QUADRO_DO_ESTOFO = 1.5

/** O assento de palha ou estofado, dentro do quadro. Devolve `false` quando ele é da mesma madeira: aí quem desenha é a versão. */
export function porAssentoMacio(c: ContextoDoMovel, por: Por, lugar: Lugar, quadro: MaterialDaPeca): boolean {
  const { assento } = c.m
  if (assento.classe === 'madeira') return false
  por(formaDoAssento(), quadro, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.16, tom: 0.98, semente: 20 })
  if (assento.classe === 'palha') {
    por(formaDoAssento(QUADRO_DA_PALHA), assento, { bisel: 0.6, contorno: 0.12, recesso: { k: 1.1, forca: 0.28 }, semente: 21 })
    return true
  }
  const recheio = { a: MEIO_ASSENTO - QUADRO_DO_ESTOFO, b: (FRENTE - ATRAS) / 2 - QUADRO_DO_ESTOFO, alto: 1.7 }
  const meio = levadoPara(lugar, 0, (FRENTE + ATRAS) / 2)
  por(formaDoAssento(QUADRO_DO_ESTOFO), assento, {
    tabua: 0, bisel: 1.2, contorno: 0.12, semente: 21, projeta: { dist: 0.7, forca: 0.24, suave: 0.7 },
    textura: texDaAlmofada(meio, luzNaCoisa(c.giro, lugar.ang), recheio, texturaDaClasse('tecido')),
  })
  return true
}

/** O lugar de um ponto (x, y) da cadeira, com o giro dela. */
function levadoPara({ x, y, ang }: Lugar, dx: number, dy: number): Lugar {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return { x: x + dx * co - dy * si, y: y + dx * si + dy * co, ang }
}

/** O assento de três tábuas, da frente para trás: cada uma no tom dela, com a fresta entre elas. */
export function porTabuasDoAssento(por: Por, mad: MaterialDaPeca, tom: number): void {
  const inteiro = formaDoAssento()
  por(formaDoAssento(0.6), { classe: 'liso', rgb: FRESTA }, { bisel: 0, contorno: 0 })
  for (let i = 0; i < 3; i += 1) {
    const tabua = caixa(CORTES[i] + (i === 0 ? 0 : MEIA_FRESTA), -30, CORTES[i + 1] - (i === 2 ? 0 : MEIA_FRESTA), 30)
    por(dentroDe(tabua, inteiro), mad, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.16, tom: tom * [0.97, 1.05, 0.94][i], semente: 10 + i })
  }
}

/** As pernas da frente, abertas: as duas pontas que saem de baixo das quinas do assento. */
export function porPernas(cena: Cena, por: Por, lugar: Lugar, mad: MaterialDaPeca, tom: number): void {
  for (const lado of [-1, 1]) {
    const perna = capsula(lado * 9.8, 11, lado * 13.1, 14.7, 1.7)
    const noChao = levada(perna, lugar)
    cena.sombras.push(contato(noChao, 0.32), { forma: noChao, z: ALTO_DO_ASSENTO * 0.6, forca: 0.22 })
    por(perna, mad, { eixo: QUARTO * (lado > 0 ? 0.55 : 1.45), tabua: 0, bisel: 1.1, contorno: 0.18, tom: tom * 0.84, semente: 30 })
  }
}

/** As ripas do encosto, em leque: o pé de cada uma na beira do assento e a ponta dentro do arco. */
export const RIPAS: readonly (readonly [number, number, number, number])[] = [[-6.6, -5.4, -8.4, -9.8], [-2.2, -5.4, -2.9, -12.4], [2.2, -5.4, 2.9, -12.4], [6.6, -5.4, 8.4, -9.8]]
const MEIA_RIPA = 0.95

export function porRipas(por: Por, mad: MaterialDaPeca, tom: number, ripas = RIPAS): void {
  for (const [ax, ay, bx, by] of ripas) {
    por(capsula(ax, ay, bx, by, MEIA_RIPA), mad, { eixo: Math.atan2(by - ay, bx - ax), tabua: 0, bisel: 0.8, contorno: 0.14, tom, semente: 33, projeta: { dist: 0.9, forca: 0.26, suave: 0.6 } })
  }
}

/** O arco, com o veio correndo por ele e a sombra dele no assento. O veio em arco é dito no móvel, não no lugar: por isso o giro entra na conta. */
export function porArco(por: Por, arco: Ferradura, mad: MaterialDaPeca, tom: number, lugar: Lugar = NO_MEIO, forma: Forma = ferradura(arco)): void {
  const meio = levadoPara(lugar, arco.cx, arco.cy)
  por(forma, mad, { arco: { cx: meio.x, cy: meio.y, r: arco.r, a0: Math.PI + lugar.ang }, tabua: 0, bisel: 1.5, contorno: 0.16, tom, semente: 40, projeta: SOMBRA_DO_ARCO })
}

/** A sombra da cadeira no chão: o assento e o arco no ar, cada um na altura dele. */
export function sombrasDaCadeira(cena: Cena, lugar: Lugar, arco: Forma): void {
  cena.sombras.push({ forma: levada(formaDoAssento(0.4), lugar), z: ALTO_DO_ASSENTO, solta: true }, { forma: levada(arco, lugar), z: ALTO_DO_ARCO, solta: true, forca: 0.26 })
}

export const montarCadeiraDeEncostoCurvo: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_CURVA, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    const mad = madeiraCrua(c.m.madeira)
    sombrasDaCadeira(nova, NO_MEIO, ferradura(ARCO))
    porPernas(nova, por, NO_MEIO, mad, 1)
    if (!porAssentoMacio(c, por, NO_MEIO, mad)) porTabuasDoAssento(por, mad, 0.97)
    porRipas(por, mad, 0.98)
    porArco(por, ARCO, mad, 1.07)
  })
}
