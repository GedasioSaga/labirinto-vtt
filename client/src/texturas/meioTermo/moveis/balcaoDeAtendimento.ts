/**
 * BALCÃO DE ATENDIMENTO visto de cima (lote M1 da Cidade viva, 28/12/2026): o da entrada da delegacia. São dois degraus: a
 * bancada de quem atende (em cima, com o telefone, os papéis e o carimbo) e a testeira mais alta, do lado do público (embaixo).
 * De partida, o VIDRO corre pela testeira em três folhas, preso em montantes de aço, com o vão de passar documento no meio.
 *
 * Como lê de longe: uma faixa comprida de duas cores com a linha clara do vidro. Estica: entram mais montantes. Material:
 * `tampo`, a testeira. As outras versões (aberto, fechado) moram em `versoes/balcaoDeAtendimentoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import {
  ALTURA_DO_BALCAO, CINZA_CLARO, CINZA_MEDIO, corpoInteiro, CROMADO, GRAFITE, naFrente, naMedida, PASTA_AZUL, PASTA_PARDA, PASTA_VERMELHA, porCaneca, porCaneta, porFolha, porPasta, porTelefone,
  RENTE, SOB_A_COISA,
} from './apoioDaDelegacia'
import { ESCURO_NEUTRO, PRETO_FOSCO } from './apoioDaPericia'
import { REFLEXO, soNaTresQuartos, VIDRO, type PecaDaTela } from './apoioDoBanheiroModerno'
import { porNoLugar } from './apoioDosCaixotes'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, poligono, type Ponto } from './formas'
import type { Cena } from './motor'

const PEGADA: Ponto = [2 * G, 0.7 * G]
const LAMINADO: Rgb = [0xd2, 0xd2, 0xca]
/** A testeira: o fundo dela, e quanto a bancada fica mais baixa. */
export const TESTEIRA = 13
const BANCADA = 0.74
/** O vidro sobe isto acima da testeira (px) e tem meio vão de passar documento. */
export const ALTURA_DO_VIDRO = 24
const MEIO_VAO = 6

export interface MedidasDoBalcao {
  readonly a: number
  readonly b: number
  /** Onde a testeira começa. */
  readonly degrau: number
}

/** Os dois degraus, a faixa azul da frente e o rodapé. */
function porCorpo(c: ContextoDoMovel, cena: Cena, { a, b, degrau }: MedidasDoBalcao): void {
  const bancada = caixa(-a, -b, a, degrau + 1, 1.2)
  const testeira = caixa(-a, degrau, a, b - 1.2, 1)
  corpoInteiro(cena, bancada, ALTURA_DO_BALCAO * BANCADA)
  corpoInteiro(cena, testeira, ALTURA_DO_BALCAO)
  cena.partes.push(
    c.peca(bancada, liso(CINZA_CLARO), { tabua: 0, bisel: 0.9, contorno: 0.28, semente: 1 }),
    // O laminado claro é o corpo (a frente da 3/4 sai da cor dele); a madeira é só o tampo da testeira.
    c.peca(testeira, liso(LAMINADO), { tabua: 0, bisel: 0.6, contorno: 0.3, semente: 2, projeta: { dist: 1.2, forca: 0.3, suave: 1 } }),
    c.peca(caixa(-a + 0.7, degrau + 0.6, a - 0.7, b - 1.9, 0.7), c.m.tampo, { tabua: 0, bisel: 0.9, contorno: 0.2, semente: 4 }),
  )
  // Sobe um degrau e muda de cor: a sombra da testeira cai para o público, então a de cá é só um fio escuro.
  cena.partes.push(c.peca(caixa(-a + 0.6, degrau - 1, a - 0.6, degrau), liso(GRAFITE), { ...RENTE, alfa: 0.3, semente: 3 }))
  naFrente(c, cena, [-a + 0.4, a - 0.4], b - 1.1, 0.7, ALTURA_DO_BALCAO * 0.7, liso(PASTA_AZUL), 5)
  naFrente(c, cena, [-a + 0.4, a - 0.4], b - 0.35, 0.8, ALTURA_DO_BALCAO * 0.1, liso(GRAFITE), 6)
}

/** O que fica na bancada de quem atende. */
export function porBancada(c: ContextoDoMovel, cena: Cena, { a, b }: MedidasDoBalcao): void {
  porTelefone(c, cena, { x: -a + 14, y: -b + 12, ang: 0.05 })
  porFolha(c, cena, { x: -a + 32, y: -b + 12, ang: 0.06, a: 5, b: 6.8, sem: 20, linhas: 8 })
  porCaneta(c, cena, { x: -a + 40, y: -b + 12, ang: 1.2 }, PASTA_AZUL)
  // O carimbo na almofada, e a bandeja de senhas.
  const por = porNoLugar(c, cena, { x: 6, y: -b + 11, ang: -0.08 })
  por(caixa(-5, -3.4, 5, 3.4, 0.7), liso(GRAFITE), { tabua: 0, bisel: 0.7, contorno: 0.28, semente: 24, projeta: SOB_A_COISA })
  por(caixa(-4, -2.5, 4, 2.5, 0.4), liso([0x5e, 0x62, 0x80]), { ...RENTE, contorno: 0.14, semente: 25 })
  por(capsula(8.4, -1, 8.4, 1.6, 1.7), { classe: 'madeira', rgb: [0x9a, 0x72, 0x50] }, { tabua: 0, bisel: 1.2, contorno: 0.28, semente: 26, projeta: SOB_A_COISA })
  porPasta(c, cena, { x: a - 28, y: -b + 11.6, ang: -0.07, a: 7.6, b: 5.6, cor: PASTA_PARDA, sem: 30 })
  porPasta(c, cena, { x: a - 27, y: -b + 11, ang: 0.08, a: 7.6, b: 5.6, cor: PASTA_VERMELHA, sem: 36 })
  porCaneca(c, cena, { x: a - 9, y: -b + 9, ang: 0.6 }, PASTA_AZUL)
}

/** Os montantes de aço da testeira, de `x` em `x`. */
export function montantes(c: ContextoDoMovel, cena: Cena, { a, b }: MedidasDoBalcao, alto: number): readonly number[] {
  const n = Math.max(2, Math.round((2 * a) / 37))
  const xs = Array.from({ length: n + 1 }, (_, i) => -a + 1.6 + (i * (2 * a - 3.2)) / n)
  for (const x of xs) {
    const pe = caixa(x - 1.1, b - 2.8, x + 1.1, b - 0.7, 0.4)
    cena.sombras.push({ forma: pe, z: alto, forca: 0.14, suave: 1.6 })
    cena.partes.push(c.peca(pe, CROMADO, { tabua: 0, bisel: 0.6, contorno: 0.32, semente: 50 }))
  }
  return xs
}

export const comBalcao = (desenhar: (c: ContextoDoMovel, cena: Cena, m: MedidasDoBalcao) => void): MontarMovel => (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA, (daqui, a, b) => {
    const m = { a, b, degrau: b - TESTEIRA }
    porCorpo(c, daqui, m)
    desenhar(c, daqui, m)
  })
}

export const montarBalcaoDeAtendimento = comBalcao((c, cena, m) => {
  porBancada(c, cena, m)
  const { a, b } = m
  const y = b - 1.75
  // De cima o vidro é um fio claro com a beira verde; o vão do meio fica aberto para o documento.
  const vidros: Ponto[] = [[-a + 2.6, -MEIO_VAO], [MEIO_VAO, a - 2.6]]
  for (const [i, [x0, x1]] of vidros.entries()) {
    cena.partes.push(c.peca(caixa(x0, y - 0.95, x1, y + 0.95, 0.4), VIDRO, { tabua: 0, bisel: 0.5, contorno: 0.36, alfa: 0.92, semente: 40 + i, projeta: { dist: 1.6, forca: 0.24, suave: 1.4 } }))
    cena.partes.push(c.peca(capsula(x0 + 2, y - 0.3, x1 - 5, y - 0.3, 0.24), REFLEXO, { ...RENTE, alfa: 0.8, semente: 42 + i }))
  }
  // A gaveta rasa de passar documento, no vão.
  cena.partes.push(
    c.peca(caixa(-MEIO_VAO + 0.8, m.degrau + 2, MEIO_VAO - 0.8, b - 2.4, 0.8), CROMADO, { tabua: 0, bisel: 0.6, contorno: 0.3, semente: 46 }),
    c.peca(elipse(0, m.degrau + 6.4, MEIO_VAO - 2, 2.8), liso(GRAFITE), { ...RENTE, alfa: 0.5, contorno: 0.16, semente: 47 }),
  )
  const xs = montantes(c, cena, m, ALTURA_DO_BALCAO + ALTURA_DO_VIDRO)
  // A folha de vidro em pé, que só a 3/4 vê: quase transparente, com o reflexo torto.
  const [pe, alto] = [y - ALTURA_DO_BALCAO, y - ALTURA_DO_BALCAO - ALTURA_DO_VIDRO]
  const naTela: PecaDaTela[] = xs.slice(0, -1).flatMap((x, i): PecaDaTela[] => {
    const x1 = xs[i + 1]
    const meia = (x1 - x) * 0.3
    return [
      { forma: caixa(x + 1.1, alto, x1 - 1.1, pe - 1, 0.3), mat: VIDRO, o: { ...RENTE, alfa: 0.3, contorno: 0.24, semente: 60 + i } },
      { forma: poligono([[x + 3 + meia, alto + 1.4], [x + 8 + meia, alto + 1.4], [x + 5, pe - 3], [x + 2, pe - 3]]), mat: REFLEXO, o: { ...RENTE, alfa: 0.26, semente: 66 + i } },
      { forma: caixa(x + 0.8, alto - 0.7, x1 - 0.8, alto + 0.7, 0.3), mat: CROMADO, o: { tabua: 0, bisel: 0.4, contorno: 0.28, semente: 72 + i } },
    ]
  })
  soNaTresQuartos(c.peca, cena, 0.6, b + 0.6, naTela)
})

/** O cinza da persiana e o escuro da campainha, para as versões. */
export const CORES_DO_BALCAO = { persiana: liso(CINZA_MEDIO), escuro: liso(PRETO_FOSCO) } as const
