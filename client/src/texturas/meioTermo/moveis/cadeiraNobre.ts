/**
 * CADEIRA NOBRE ENTALHADA (22/12/2026): a cadeira de sala de jantar de castelo, para a volta da mesa comprida, a
 * cabeceira e o gabinete. Aqui a de VOLUTAS, com o assento da cor do estofado; a de braços, a de assento em meia-lua e a
 * caída de costas moram em `versoes/cadeiraNobreVersoes.ts`.
 *
 * DE CIMA um espaldar alto e reto é uma tábua fina, e a cadeira vira um quadrado vermelho. Aqui o alto dele é ENTALHADO:
 * duas pontas que se enrolam em voluta, uma de cada lado, e a crista no meio, com a peça dourada. É a silhueta de
 * "arco de cupido", escura, em cima do trapézio colorido do assento. A 25% de zoom sobram as duas bolas escuras, a
 * crista e a cor do pano: lê como cadeira de gente importante, e não como banquinho.
 *
 * O pano estufa de leve (a luz sai da altura do recheio) e a beira tem uma fileira de tachas: sem elas o assento era uma
 * mancha lisa. Pegada: 0,65 x 0,65 casa; a frente é o lado de baixo. Materiais: `madeira`, `estofado` e `enfeites`.
 */
import { caixa, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, texturaDaClasse, type Cena, type MaterialDaPeca } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_GASTO } from './apoioDosMoveisGastos'
import { curvaMole } from './apoioDaHortaEQuintal'
import { comFolga, madeiraEscura, texDaAlmofada, texDaVoluta } from './apoioDasCadeirasEBancos'

/** O espaço (px) em que as medidas abaixo foram feitas. */
export const PEGADA_DA_CADEIRA_NOBRE = [36.4, 36.4] as const
export const NO_MEIO: Lugar = { x: 0, y: 0, ang: 0 }

/** O alto do assento e o do espaldar (px do chão), e a sombra que o espaldar faz no assento. */
export const ALTO_DO_ASSENTO_NOBRE = 0.29 * G
export const ALTO_DO_ESPALDAR = 0.72 * G
export const SOMBRA_DO_ESPALDAR = { dist: 4, forca: 0.38, suave: 1.5 } as const

/** Quanto a madeira escolhida escurece: a cera de anos do entalhe. */
const CERA = 0.4
export const madeiraNobre = (c: ContextoDoMovel): MaterialDaPeca => madeiraEscura(c.m.madeira, CERA)

/** O pano do assento: um trapézio de frente larga e bojuda (px). A moldura é o mesmo contorno com folga. */
const PANO: readonly Ponto[] = [[-9.4, -7], [9.4, -7], [12.4, 10.6], [9.6, 13.8], [0, 15.5], [-9.6, 13.8], [-12.4, 10.6]]
const MOLDURA = 1.9
/** O recheio do assento: os meios lados e o quanto estufa. */
const RECHEIO_DO_ASSENTO = { y: 4, a: 12.4, b: 11.6, alto: 3.4, clarao: 0.3 } as const

/** Uma peça miúda dourada: a tacha, o olho da voluta, a roseta. */
export function botaoDourado(c: ContextoDoMovel, por: Por, x: number, y: number, r: number, tom = 1): void {
  por(elipse(x, y, r, r), c.m.enfeites, { bisel: r * 0.9, contorno: 0.22, metal: 0.1, tom: tom * 0.86, semente: 70 })
}

/** As tachas que prendem o pano, a cada `passo` px pela linha dada. */
export function tachas(c: ContextoDoMovel, por: Por, linha: readonly Ponto[], passo = 3): void {
  let sobra = passo / 2
  for (let i = 1; i < linha.length; i += 1) {
    const [[ax, ay], [bx, by]] = [linha[i - 1], linha[i]]
    const l = Math.hypot(bx - ax, by - ay)
    for (; sobra < l; sobra += passo) botaoDourado(c, por, ax + ((bx - ax) * sobra) / l, ay + ((by - ay) * sobra) / l, 0.8)
    sobra -= l
  }
}

/** O assento: os dois pés da frente, a moldura escura, o pano recheado e as tachas em volta. */
export function porAssentoNobre(c: ContextoDoMovel, cena: Cena, por: Por, pano: Forma, volta: readonly Ponto[]): void {
  const mad = madeiraNobre(c)
  const moldura = comFolga(pano, MOLDURA)
  cena.sombras.push({ forma: moldura, z: ALTO_DO_ASSENTO_NOBRE, solta: true }, contato(comFolga(pano, 0.6), 0.2))
  por(moldura, mad, { tabua: 0, bisel: 1.4, contorno: 0.18, tom: 1.04, semente: 60 })
  const { y, ...recheio } = RECHEIO_DO_ASSENTO
  por(pano, c.m.estofado, {
    tabua: 0, bisel: 0.9, contorno: 0.16, semente: 61, textura: texDaAlmofada({ x: 0, y, ang: 0 }, luzNaCoisa(c.giro, 0), recheio, texturaDaClasse('tecido')),
  })
  tachas(c, por, volta)
}

/** O pé de bola que sai da quina da frente. */
export function porPesDaFrente(cena: Cena, por: Por, mad: MaterialDaPeca, x: number, y: number): void {
  for (const lado of [-1, 1]) {
    const pe = elipse(lado * x, y, 2.1, 2.1)
    cena.sombras.push(contato(pe, 0.32))
    por(pe, mad, { tabua: 0, bisel: 1.6, contorno: 0.2, tom: 0.84, semente: 62 })
  }
}

/** A ponta enrolada do espaldar: o disco com a espiral cavada e o olho dourado. */
export function porVoluta(c: ContextoDoMovel, por: Por, x: number, y: number, r: number, sentido: 1 | -1, tom = 1.12): void {
  por(elipse(x, y, r, r), madeiraNobre(c), { tabua: 0, bisel: r * 0.36, contorno: 0.18, tom, semente: 66, textura: texDaVoluta(x, y, r, sentido) })
  botaoDourado(c, por, x, y, r * 0.27)
}

/** A meia linha do alto do espaldar, do meio para a direita: a crista, a cintura e o ombro que vira voluta. */
const ALTO: readonly Ponto[] = [[0, -17.7], [2.7, -17.1], [4.7, -15], [7.4, -13.9], [10, -14.6], [12.4, -16.6]]
const BAIXO: readonly Ponto[] = [[12, -10.2], [8.4, -9.4], [4.2, -9.9], [0, -9.3]]
const VOLUTA = { x: 13.5, y: -13.2, r: 4.5 } as const

/** Um contorno simétrico, da meia linha de cima e da meia linha de baixo (as duas do meio para fora e de volta). */
export function espelhado(cima: readonly Ponto[], baixo: readonly Ponto[]): Forma {
  const direita = [...curvaMole(cima, 4), ...curvaMole(baixo, 4)]
  const esquerda = [...direita].reverse().map(([x, y]): Ponto => [-x, y])
  return poligono([...direita, ...esquerda.slice(1, -1)])
}

/** As costas estofadas, quase de topo: a faixa de pano entre os montantes, à sombra do entalhe. Sem ela o alto do espaldar boiava solto do assento. */
function porCostasEstofadas(c: ContextoDoMovel, por: Por, meia: number, ate: number): void {
  por(caixa(-meia, -13, meia, ate, 1.2), madeiraNobre(c), { tabua: 0, bisel: 1.1, contorno: 0.18, tom: 1, semente: 63, projeta: { dist: 1.4, forca: 0.34, suave: 0.8 } })
  por(caixa(-meia + 1.5, -13, meia - 1.5, ate - 1.1, 0.8), c.m.estofado, { tabua: 0, bisel: 1, contorno: 0.16, tom: 0.86, semente: 64 })
}

function porEspaldarDeVolutas(c: ContextoDoMovel, cena: Cena, por: Por): void {
  const mad = madeiraNobre(c)
  const { x, y, r } = VOLUTA
  const tabua = espelhado(ALTO, BAIXO)
  const inteiro = uniao(tabua, uniao(elipse(-x, y, r, r), elipse(x, y, r, r)))
  cena.sombras.push({ forma: inteiro, z: ALTO_DO_ESPALDAR, solta: true, forca: 0.28 })
  por(inteiro, mad, { tabua: 0, bisel: 1.7, contorno: 0.18, tom: 1.12, semente: 65, projeta: SOMBRA_DO_ESPALDAR })
  porVoluta(c, por, -x, y, r, 1)
  porVoluta(c, por, x, y, r, -1)
  // A concha da crista: a peça dourada e, de cada lado, uma folha entalhada mais clara.
  for (const lado of [-1, 1]) por(folhaDeEntalhe(lado * 5.6, -12.1, lado > 0 ? 0.24 : Math.PI - 0.24, 3.4, 1.35), mad, { tabua: 0, bisel: 1, contorno: 0.1, tom: 1.42, semente: 67, projeta: { dist: 0.6, forca: 0.3, suave: 0.5 } })
  por(elipse(0, -13.5, 2.9, 3.3), mad, { tabua: 0, bisel: 1.2, contorno: 0.14, tom: 1.36, semente: 68, projeta: { dist: 0.7, forca: 0.3, suave: 0.5 } })
  botaoDourado(c, por, 0, -13.5, 1.9)
}

/** Uma folha de entalhe: redonda no pé e em ponta para onde aponta `ang`. */
export function folhaDeEntalhe(x: number, y: number, ang: number, l: number, m: number): Forma {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (a: number, b: number): Ponto => [x + a * co - b * si, y + a * si + b * co]
  return poligono([em(-l, 0), em(-l * 0.6, -m * 0.8), em(0, -m), em(l * 0.6, -m * 0.5), em(l, 0), em(l * 0.6, m * 0.5), em(0, m), em(-l * 0.6, m * 0.8)])
}

/** A linha das tachas: a beira do pano dos lados e da frente (atrás o espaldar cobre), no meio da moldura. */
const VOLTA_DAS_TACHAS: readonly Ponto[] = [[-10.6, -6], [-13.3, 11], [-10, 14.7], [0, 16.4], [10, 14.7], [13.3, 11], [10.6, -6]]

export const montarCadeiraNobre: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DA_CADEIRA_NOBRE, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const por = porNoLugar(c, nova, NO_MEIO)
    porPesDaFrente(nova, por, madeiraNobre(c), 13, 13.9)
    porAssentoNobre(c, nova, por, poligono(PANO), VOLTA_DAS_TACHAS)
    porCostasEstofadas(c, por, 9.8, -5.6)
    porEspaldarDeVolutas(c, nova, por)
  })
}
