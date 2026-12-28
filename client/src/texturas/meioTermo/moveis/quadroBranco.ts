/**
 * QUADRO BRANCO (lote M1 da Cidade viva, 28/12/2026): o da sala de reunião, em pé sobre rodízios. Desenhado DE FRENTE, como o
 * quadro de investigação: a moldura de alumínio, a chapa branca com o brilho da luz da sala, a calha com as canetas e o
 * apagador e os dois pés em T com as rodinhas.
 *
 * Como lê de longe: um retângulo branco com riscos coloridos. O que está escrito são caixas, setas e linhas: nenhuma letra.
 * Material: `metal`. As outras versões moram em `versoes/quadroBrancoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_MEDIO, GRAFITE, naMedida, PASTA_AZUL, PASTA_VERDE, PASTA_VERMELHA, RENTE, SOB_A_COISA } from './apoioDaDelegacia'
import { ESCURO_NEUTRO, PRETO_FOSCO } from './apoioDaPericia'
import { escrita, liso, risco, type Risco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, menos, type Ponto } from './formas'
import { contato, type Cena } from './motor'

const PEGADA_DO_QUADRO_BRANCO: Ponto = [1.6 * G, 0.9 * G]
export const AZUL_DA_CANETA: Rgb = [0x54, 0x74, 0x9c]
export const VERMELHO_DA_CANETA: Rgb = [0xb0, 0x5a, 0x50]
export const PRETO_DA_CANETA: Rgb = [0x56, 0x56, 0x5a]
export const VERDE_DA_CANETA: Rgb = [0x5e, 0x88, 0x68]
const CHAPA: Rgb = [0xdf, 0xe1, 0xdd]
/** O pé: o que sobra embaixo do quadro (px). */
const PE = 8.4

export interface AreaDoQuadro {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

/** Um traço de caneta, com a ponta da seta quando pedida. */
export function seta(de: Ponto, ate: Ponto, cor: Rgb, m = 0.42): Risco[] {
  const ang = Math.atan2(ate[1] - de[1], ate[0] - de[0])
  const ponta = (giro: number): Ponto => [ate[0] - Math.cos(ang + giro) * 2.6, ate[1] - Math.sin(ang + giro) * 2.6]
  return [risco([de, ate], m, cor, 0.8), risco([ponta(0.55), ate, ponta(-0.55)], m, cor, 0.8)]
}

/** O quadrado feito à mão: os cantos não fecham bem. */
export function quadro(x0: number, y0: number, x1: number, y1: number, cor: Rgb): Risco {
  return risco([[x0, y0 + 0.4], [x1 - 0.2, y0], [x1, y1 - 0.3], [x0 + 0.3, y1], [x0 - 0.2, y0 - 0.5]], 0.42, cor, 0.8)
}

export function bolinha(x: number, y: number, rx: number, ry: number, cor: Rgb): Risco {
  return risco(Array.from({ length: 15 }, (_, i): Ponto => [x + Math.cos(i * 0.47) * rx * (1 + i * 0.006), y + Math.sin(i * 0.47) * ry]), 0.42, cor, 0.8)
}

/** As canetas da calha e o apagador. */
function porCalha(c: ContextoDoMovel, cena: Cena, a: number, y: number): void {
  const P = c.peca
  cena.partes.push(P(caixa(-a * 0.55, y, a * 0.55, y + 2.2, 0.5), c.m.metal, { tabua: 0, bisel: 0.7, contorno: 0.28, semente: 20, projeta: SOB_A_COISA }))
  for (const [i, cor] of [PASTA_AZUL, PASTA_VERMELHA, PASTA_VERDE].entries()) cena.partes.push(P(capsula(-a * 0.46 + i * 6.4, y + 0.3, -a * 0.46 + i * 6.4 + 4.4, y + 0.3, 0.7), liso(cor), { tabua: 0, bisel: 0.4, contorno: 0.26, semente: 22 + i }))
  cena.partes.push(P(caixa(a * 0.26, y - 1.2, a * 0.26 + 7, y + 1, 0.4), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.5, contorno: 0.24, semente: 26 }))
}

/** O quadro inteiro, com o que `riscos` escreve nele. `sujeira` = quanto do apagador ficou na chapa. */
export const comQuadroBranco = (riscos: (area: AreaDoQuadro) => readonly Risco[], sujeira = 0): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DO_QUADRO_BRANCO, (daqui, a, b) => {
    const P = c.peca
    const L = daqui.partes
    const base = b - PE
    for (const lado of [-1, 1]) {
      const x = lado * (a - 11)
      const pe = capsula(x - 7, b - 3.6, x + 7, b - 3.6, 1.2)
      daqui.sombras.push(contato(pe, 0.34))
      L.push(P(caixa(x - 1.2, base - 3, x + 1.2, b - 3.4), c.m.metal, { tabua: 0, bisel: 0.8, contorno: 0.28, semente: 1 + lado }))
      for (const ponta of [-7, 7]) L.push(P(elipse(x + ponta, b - 1.9, 1.7, 1.7), liso(PRETO_FOSCO), { tabua: 0, bisel: 0.8, contorno: 0.26, semente: 4 }), P(elipse(x + ponta, b - 1.9, 0.6, 0.6), liso(CINZA_MEDIO), { ...RENTE, semente: 5 }))
      L.push(P(pe, c.m.metal, { tabua: 0, bisel: 0.9, contorno: 0.3, semente: 6 + lado }))
    }
    const fora = caixa(-a + 1, -b + 1, a - 1, base, 1.4)
    const dentro = caixa(-a + 3, -b + 3, a - 3, base - 2, 0.5)
    const area = { x0: -a + 6, y0: -b + 6, x1: a - 6, y1: base - 5 }
    const tudo = riscos(area)
    L.push(
      P(dentro, liso(CHAPA), {
        tabua: 0, bisel: 0, contorno: 0.08, recesso: { k: 1, forca: 0.22 }, semente: 10,
        textura: (_u, _v, x, y, _p, s, escala) => {
          // O reflexo da luz do teto: duas faixas largas e tortas, bem de leve.
          const faixa = x * 0.8 + y
          s[3] += 0.03 * Math.exp(-(((faixa + 16) / 5) ** 2)) + 0.02 * Math.exp(-(((faixa + 3) / 2.4) ** 2))
          if (sujeira > 0) s[3] -= sujeira * (0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(y * 0.33) * 1.7)) * (0.5 + 0.5 * Math.sin(y * 0.42 + x * 0.06))
          for (const pintar of tudo) pintar(x, y, s, escala)
        },
      }),
      P(menos(fora, dentro), c.m.metal, { tabua: 0, bisel: 0.8, contorno: 0.3, semente: 12, projeta: { dist: 1.2, forca: 0.22, suave: 1 } }),
    )
    for (const [x, y] of [[-a + 2, -b + 2], [a - 2, -b + 2], [-a + 2, base - 1], [a - 2, base - 1]] as const) L.push(P(caixa(x - 1.6, y - 1.6, x + 1.6, y + 1.6, 1), liso(GRAFITE), { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 14 }))
    porCalha(c, daqui, a, base - 0.9)
  })
}

export const montarQuadroBranco = comQuadroBranco(({ x0, y0, x1, y1 }) => {
  const meio = (y0 + y1) / 2
  return [
    escrita({ x0, x1: x0 + 24, y0: y0 + 0.8, linhas: 1, passo: 3, m: 0.7, cor: AZUL_DA_CANETA, sem: 3, aMao: true, ultima: 1 }),
    risco([[x0, y0 + 3.2], [x0 + 25, y0 + 2.8]], 0.36, VERMELHO_DA_CANETA, 0.8),
    quadro(x0 + 1, meio - 4.4, x0 + 15, meio + 3.4, PRETO_DA_CANETA),
    escrita({ x0: x0 + 3.4, x1: x0 + 13, y0: meio - 1.8, linhas: 2, passo: 2.8, m: 0.4, cor: PRETO_DA_CANETA, sem: 7, aMao: true }),
    ...seta([x0 + 16.4, meio - 1], [-7, meio - 5.4], AZUL_DA_CANETA),
    ...seta([x0 + 16.4, meio + 1.4], [-7, meio + 7], AZUL_DA_CANETA),
    quadro(-5.4, meio - 9.6, 10, meio - 2.4, VERMELHO_DA_CANETA),
    escrita({ x0: -3, x1: 8, y0: meio - 7.4, linhas: 2, passo: 2.6, m: 0.4, cor: VERMELHO_DA_CANETA, sem: 11, aMao: true }),
    bolinha(1.6, meio + 7.4, 6.8, 3.6, VERDE_DA_CANETA),
    escrita({ x0: -2, x1: 5.6, y0: meio + 7.4, linhas: 1, passo: 2, m: 0.4, cor: VERDE_DA_CANETA, sem: 13, aMao: true, ultima: 1 }),
    ...seta([11.6, meio - 5.6], [x1 - 19, meio - 1.6], PRETO_DA_CANETA),
    ...seta([9.6, meio + 6.8], [x1 - 19, meio + 1.6], PRETO_DA_CANETA),
    escrita({ x0: x1 - 17, x1, y0: y0 + 2, linhas: 8, passo: 3.1, m: 0.42, cor: PRETO_DA_CANETA, sem: 17, aMao: true }),
    risco([[x1 - 18, y1 - 2.4], [x1 - 1, y1 - 2.8]], 0.36, VERMELHO_DA_CANETA, 0.8),
  ]
})
