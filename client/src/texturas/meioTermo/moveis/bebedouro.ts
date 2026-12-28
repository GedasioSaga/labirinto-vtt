/**
 * BEBEDOURO visto de cima (lote M1 da Cidade viva, 28/12/2026): o de garrafão. O corpo branco de plástico, o garrafão azul de
 * cabeça para baixo encaixado em cima e, na frente (embaixo), as duas torneiras e a bandeja que apara o pingo.
 *
 * Como lê de longe: um quadradinho branco com a bola azul de água. Material: nenhum (plástico, água e aço são o que são). As
 * outras versões (de inox, sem o garrafão) moram em `versoes/bebedouroVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { corpoInteiro, GRAFITE, naFrente, naMedida, PASTA_AZUL, PASTA_VERMELHA, RENTE } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { anel, caixa, capsula, elipse, type Ponto } from './formas'
import type { Cena } from './motor'
import { comMeioEm } from './varalDeBandeirinhas'

export const PEGADA_DO_BEBEDOURO: Ponto = [0.4 * G, 0.45 * G]
export const ALTURA_DO_BEBEDOURO = 0.62 * G
const PLASTICO: Rgb = [0xd6, 0xd8, 0xd4]
const AGUA: Rgb = [0x86, 0xac, 0xc4]
/** O meio do garrafão. */
export const MEIO_DO_GARRAFAO = -2.6

/** O corpo, a bandeja e as duas torneiras (a azul e a vermelha). */
export function porCorpo(c: ContextoDoMovel, cena: Cena, a: number, b: number): void {
  const corpo = caixa(-a, -b, a, b - 3.4, 2)
  corpoInteiro(cena, corpo, ALTURA_DO_BEBEDOURO)
  cena.partes.push(
    c.peca(caixa(-a + 2.6, b - 4.4, a - 2.6, b, 1), liso(GRAFITE), { tabua: 0, bisel: 0.7, contorno: 0.3, semente: 1 }),
    // O meio da caixa num canto, fora do garrafão: na 3/4 o corpo não sobe com ele.
    c.peca(comMeioEm(corpo, a - 1, b - 5), liso(PLASTICO), { tabua: 0, bisel: 1.8, contorno: 0.3, semente: 2 }),
    c.peca(comMeioEm(caixa(-a + 2, -b + 1.8, a - 2, b - 5.2, 1.4), a - 1, b - 5), liso(PLASTICO), { tabua: 0, bisel: 0.5, contorno: 0.12, tom: 0.95, semente: 3 }),
  )
  for (const [i, cor] of [PASTA_AZUL, PASTA_VERMELHA].entries()) naFrente(c, cena, [i === 0 ? -5 : 2, i === 0 ? -2 : 5], b - 3.2, 1.7, ALTURA_DO_BEBEDOURO * 0.74, liso(cor), 5 + i)
  naFrente(c, cena, [-a + 2, a - 2], b - 3.3, 0.4, ALTURA_DO_BEBEDOURO * 0.44, liso(GRAFITE), 8)
}

export const comBebedouro = (desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DO_BEBEDOURO, (daqui, a, b) => desenhar(c, daqui, a, b))
}

export const montarBebedouro = comBebedouro((c, cena, a, b) => {
  porCorpo(c, cena, a, b)
  const P = c.peca
  const y = MEIO_DO_GARRAFAO
  const garrafao = elipse(0, y, 8.6, 8.6)
  cena.sombras.push({ forma: garrafao, z: ALTURA_DO_BEBEDOURO + 0.36 * G, forca: 0.18 })
  cena.partes.push(
    P(garrafao, liso(AGUA), { tabua: 0, bisel: 3, contorno: 0.32, semente: 20, projeta: { dist: 2.4, forca: 0.34, suave: 1.6 } }),
    // Os frisos do fundo do garrafão, que é o que se vê de cima, e o reflexo da janela.
    P(anel(0, y, 6.6, 6.6, 5.9, 5.9), liso([0x6a, 0x90, 0xaa]), { ...RENTE, alfa: 0.7, semente: 21 }),
    P(elipse(0, y, 4.4, 4.4), liso([0x9e, 0xc0, 0xd2]), { tabua: 0, bisel: 1.4, contorno: 0.14, semente: 22 }),
    P(capsula(-4.6, y - 4.2, -2.4, y - 5.8, 0.7), liso([0xe2, 0xee, 0xf0]), { ...RENTE, alfa: 0.75, suave: 0.3, semente: 23 }),
    P(elipse(3.8, y + 3.6, 0.7, 0.6), liso([0xe2, 0xee, 0xf0]), { ...RENTE, alfa: 0.55, semente: 24 }),
  )
})
