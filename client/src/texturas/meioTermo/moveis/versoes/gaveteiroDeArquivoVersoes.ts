/** As versões do GAVETEIRO DE ARQUIVO (28/12/2026): a 1ª, fechado, é o desenho de `../gaveteiroDeArquivo.ts`. */
import { ALTURA_DO_GAVETEIRO, CROMADO, GRAFITE, naMedida, PAPEL_BRANCO, PASTA_AZUL, PASTA_PARDA, PASTA_VERDE, PASTA_VERMELHA, porCaixaDeArquivo, porFolha, porPasta, RENTE, SOB_A_FOLHA } from '../apoioDaDelegacia'
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import { liso } from '../apoioDosLivrosEPapeis'
import { G, materialDaPeca, type ContextoDoMovel } from '../contexto'
import { capsula, caixa, type Ponto } from '../formas'
import { porArquivo } from '../gaveteiroDeArquivo'
import type { Cena } from '../motor'
import type { VersoesDesenhadas } from '.'

/** O corpo do arquivo, igual nas quatro versões (px). */
const LARGURA = 0.5 * G
const FUNDO = 0.65 * G - 2
const ABAS = [PASTA_PARDA, PASTA_PARDA, PASTA_VERDE, PASTA_PARDA, PASTA_AZUL, PASTA_PARDA, PASTA_VERMELHA, PASTA_PARDA, PASTA_PARDA] as const

/** A gaveta puxada, vista por cima: a caixa funda, as pastas em pé com as abas desencontradas e o puxador na ponta. */
function porGaveta(c: ContextoDoMovel, cena: Cena, lugar: Lugar, m: number, comprimento: number, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const corpo = caixa(-m, 0, m, comprimento, 0.8)
  cena.sombras.push({ forma: levada(caixa(-m, 0, m, comprimento + 1.4, 0.8), lugar), z: ALTURA_DO_GAVETEIRO * 0.9, solta: true })
  por(corpo, c.m.metal, { tabua: 0, bisel: 1, contorno: 0.3, metal: 0.24, semente: sem })
  por(caixa(-m + 1.5, -1, m - 1.5, comprimento - 2.4, 0.4), liso([0x50, 0x52, 0x54]), { ...RENTE, contorno: 0.24, semente: sem + 1 })
  const passo = (comprimento - 4.6) / ABAS.length
  ABAS.forEach((cor, i) => {
    const y = 0.8 + i * passo
    const aba = -m + 3 + ((i * 5) % 3) * ((2 * m - 10) / 2.6)
    por(caixa(-m + 2, y, m - 2, y + passo * 0.62, 0.3), liso(cor), { tabua: 0, bisel: 0.3, contorno: 0.2, semente: sem + 2 + i, projeta: SOB_A_FOLHA })
    por(caixa(aba, y - 0.9, aba + 5.4, y + 0.9, 0.3), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.16, semente: sem + 12 + i })
  })
  por(caixa(-m, comprimento - 2.2, m, comprimento, 0.6), c.m.metal, { tabua: 0, bisel: 0.7, contorno: 0.26, metal: 0.3, semente: sem + 24 })
  por(caixa(-4.6, comprimento - 0.2, 4.6, comprimento + 1.2, 0.5), CROMADO, { tabua: 0, bisel: 0.4, contorno: 0.24, semente: sem + 25 })
}

const DE_MADEIRA = materialDaPeca('nogueira')

const comArquivo = (pegada: Ponto, desenhar: (c: ContextoDoMovel, cena: Cena, a: number, b: number) => void): VersoesDesenhadas[string] => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, pegada, (daqui, a, b) => desenhar(c, daqui, a, b))
}

export const versoesDoGaveteiroDeArquivo = {
  aberto: comArquivo([0.5 * G, 1.1 * G], (c, cena, a, b) => {
    porArquivo(c, cena, [-a, a], [-b, -b + FUNDO], 1, true)
    porCaixaDeArquivo(c, cena, { x: -0.6, y: -b + 11, ang: 0.05, a: 9, b: 6.6, sem: 40 })
    porGaveta(c, cena, { x: 0, y: -b + FUNDO, ang: 0 }, a - 0.6, 2 * b - FUNDO - 1.4, 50)
  }),
  fileira: comArquivo([1.5 * G, 0.65 * G], (c, cena, a, b) => {
    const cada = (2 * a) / Math.max(1, Math.round((2 * a) / LARGURA))
    for (let i = 0; -a + (i + 1) * cada <= a + 0.1; i += 1) porArquivo(c, cena, [-a + i * cada, -a + (i + 1) * cada], [-b, b - 2], 1 + i * 13)
    porCaixaDeArquivo(c, cena, { x: -a + 13, y: -5, ang: -0.04, a: 9.4, b: 7, sem: 60 })
    porCaixaDeArquivo(c, cena, { x: -a + 34, y: -7, ang: 0.07, a: 8.6, b: 6.4, sem: 65 })
    porPasta(c, cena, { x: a - 15, y: 3, ang: 0.24, a: 7.4, b: 5.4, cor: PASTA_PARDA, sem: 70 })
    porPasta(c, cena, { x: a - 13, y: 0, ang: -0.1, a: 7.4, b: 5.4, cor: PASTA_AZUL, sem: 75 })
  }),
  // Alguém passou por ali: a gaveta de cima torta e quase no chão, e os papéis do caso espalhados.
  arrombado: comArquivo([1.1 * G, 1.2 * G], (c, cena, _a, b) => {
    for (const [i, [x, y, ang]] of ([[-22, 6, 0.7], [-17, 20, -0.5], [20, 8, -0.9], [23, 22, 0.35], [-5, 28, 1.2], [13, 28.5, -0.2]] as const).entries()) porFolha(c, cena, { x, y, ang, a: 4.2, b: 5.6, sem: 20 + i, linhas: 6 })
    porPasta(c, cena, { x: -21, y: -8, ang: -0.6, a: 6.6, b: 4.8, cor: PASTA_PARDA, sem: 34 })
    porArquivo(c, cena, [-LARGURA / 2, LARGURA / 2], [-b, -b + FUNDO], 1, true)
    cena.partes.push(c.peca(caixa(-LARGURA / 2 + 1, -b + FUNDO - 2.4, LARGURA / 2 - 1, -b + FUNDO + 0.4, 0.4), liso(GRAFITE), { ...RENTE, contorno: 0.2, semente: 38 }))
    porGaveta(c, cena, { x: 1.6, y: -b + FUNDO - 1, ang: -0.2 }, LARGURA / 2 - 1.4, 25, 50)
    porPasta(c, cena, { x: 7, y: 19, ang: 0.5, a: 6.6, b: 4.8, cor: PASTA_VERDE, sem: 90 })
  }),
  // O de escritório antigo (29/12/2026): o mesmo corpo, de madeira, com um mapa enrolado e uma pasta em cima.
  deMadeira: comArquivo([0.5 * G, 0.65 * G], (c, cena, a, b) => {
    porArquivo({ ...c, m: { ...c.m, metal: DE_MADEIRA } }, cena, [-a, a], [-b, b - 2], 1)
    porPasta(c, cena, { x: 0.6, y: 5, ang: -0.1, a: 8, b: 5.4, cor: PASTA_PARDA, sem: 40 })
    cena.partes.push(
      c.peca(capsula(-7.6, -7, 7.8, -9.4, 2.4), liso(PAPEL_BRANCO), { tabua: 0, bisel: 1.6, contorno: 0.3, semente: 46, projeta: SOB_A_FOLHA }),
      c.peca(caixa(-1.2, -10.8, 1, -5.6, 0.6), liso(PASTA_AZUL), { ...RENTE, contorno: 0.24, semente: 47 }),
    )
  }),
} as const satisfies VersoesDesenhadas
