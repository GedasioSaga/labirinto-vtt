/**
 * GAVETEIRO DE ARQUIVO visto de cima (lote M1 da Cidade viva, 28/12/2026): o arquivo de aço de quatro gavetas, onde a
 * delegacia guarda os casos. De cima aparece o tampo de chapa com a dobra em volta, uma caixa de arquivo e uma pasta largadas
 * em cima dele e, na beira da frente, o puxador e o porta-etiqueta. A frente com as quatro gavetas só a 3/4 mostra.
 *
 * Como lê de longe: um retângulo de aço mais fundo que largo, com o puxador claro embaixo. Material: `metal`. As outras versões
 * (aberto, fileira, arrombado) moram em `versoes/gaveteiroDeArquivoVersoes.ts`.
 */
import { ALTURA_DO_GAVETEIRO, corpoInteiro, CROMADO, GRAFITE, naFrente, naMedida, PAPEL_BRANCO, PASTA_PARDA, porCaixaDeArquivo, porPasta, RENTE } from './apoioDaDelegacia'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { liso } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, menos, type Ponto } from './formas'
import type { Cena } from './motor'

export const PEGADA_DO_GAVETEIRO: Ponto = [0.5 * G, 0.65 * G]
const GAVETAS = 4

/** Um arquivo de aço de `x0` a `x1`, com a frente em `y1`: o tampo, a dobra e as quatro gavetas. `aberta` = a gaveta de cima está fora. */
export function porArquivo(c: ContextoDoMovel, cena: Cena, [x0, x1]: Ponto, [y0, y1]: Ponto, sem: number, aberta = false): void {
  const corpo = caixa(x0, y0, x1, y1, 1.2)
  const meio = (x0 + x1) / 2
  corpoInteiro(cena, corpo, ALTURA_DO_GAVETEIRO)
  cena.partes.push(
    c.peca(corpo, c.m.metal, { tabua: 0, bisel: 1.5, contorno: 0.3, metal: 0.24, semente: sem }),
    c.peca(menos(caixa(x0 + 1.8, y0 + 1.8, x1 - 1.8, y1 - 1.8, 0.8), caixa(x0 + 2.5, y0 + 2.5, x1 - 2.5, y1 - 2.5, 0.5)), liso(GRAFITE), { ...RENTE, alfa: 0.3, semente: sem + 1 }),
  )
  for (let i = 0; i < GAVETAS; i += 1) {
    const z = ALTURA_DO_GAVETEIRO * (1 - (i + 0.32) / GAVETAS)
    // A junta entre as gavetas, o porta-etiqueta e o puxador.
    if (i > 0) naFrente(c, cena, [x0 + 1, x1 - 1], y1 + 0.02, 0.3, ALTURA_DO_GAVETEIRO * (1 - i / GAVETAS), liso(GRAFITE), sem + 2)
    if (i === 0 && aberta) continue
    naFrente(c, cena, [meio - 3.4, meio + 3.4], y1 + 0.35, 0.6, z, liso(PAPEL_BRANCO), sem + 3 + i)
    naFrente(c, cena, [meio - 4.6, meio + 4.6], y1 + 0.98, 1.2, z - 3.4, CROMADO, sem + 7 + i)
  }
}

export const montarGaveteiroDeArquivo: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_NEUTRO
  naMedida(c, cena, PEGADA_DO_GAVETEIRO, (daqui, a, b) => {
    porArquivo(c, daqui, [-a, a], [-b, b - 2], 1)
    porCaixaDeArquivo(c, daqui, { x: -1, y: -b + 10.5, ang: 0.05, a: 9, b: 6.6, sem: 20 })
    porPasta(c, daqui, { x: 1.4, y: b - 10.6, ang: -0.14, a: 7.4, b: 4.8, cor: PASTA_PARDA, sem: 30 })
  })
}
