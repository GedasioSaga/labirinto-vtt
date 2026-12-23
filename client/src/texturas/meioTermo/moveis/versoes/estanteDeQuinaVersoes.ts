/**
 * As VERSÕES da estante de quina (22/12/2026, item 16 do goal): a 1ª, o canto reto, é o desenho de
 * `../estanteDeQuina.ts`. Em todas a parede fica no alto e à esquerda da pegada, e a ponta que emenda é a mesma.
 *
 * - CHANFRADA: o canto cortado em 45 graus, para a sala de quina quebrada: a estante dobra duas vezes, 45 graus de cada,
 *   e ganha um vão de livros de frente para o meio da sala. O corte tira metade da pegada de cada parede.
 * - TRECHO RETO: o pedaço que emenda, encostado no alto da pegada, com 0,6 casa de fundo. É com ele que a estante anda
 *   de um canto ao outro; esticado, ganha livro e montante.
 * - PONTA COMIDA: o braço da direita acaba em dentes de madeira, com a prateleira de dentro sumindo no escuro e dois
 *   livros caídos no chão da sala.
 * - VAZIA, COM TEIAS: ninguém volta aqui há anos. Prateleira escura com três livros esquecidos, pó no tampo e a teia
 *   aberta no canto da sala, de um braço ao outro.
 */
import {
  ALTURA, arrumar, CAPA, emGradeFina, FRANJA, FUNDO, livroAbertoNoChao, livroNoChao, livroNoTampo, madeiraDaEstante, poeira, porCorrida, porTeias, quebraDasTabuas, sombraDaEstante, teiaDeCanto, trechosNaParede,
  VAO_ESCURO, vaoComLivros, vaoEsquecido,
} from '../apoioDasEstantes'
import { liso } from '../apoioDosLivrosEPapeis'
import { lascaSolta } from '../apoioDosMoveisGastos'
import type { MontarMovel } from '../contexto'
import { naPegadaDaQuina, paredesDaQuina, porNaParede } from '../estanteDeQuina'
import { caixa, dentroDe, poligono, uniao } from '../formas'
import { passo } from '../fossoDeArena'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const montarChanfrada: MontarMovel = (c, movel) => {
  naPegadaDaQuina(c, movel, (m, cena) => {
    const corte = Math.min(m.w, m.h) / 2
    porNaParede(m, cena, [[-m.hw, m.hh], [-m.hw, -m.hh + corte], [-m.hw + corte, -m.hh], [m.hw, -m.hh]], { sem: 6480 })
  })
}

const montarTrechoReto: MontarMovel = (c, cena) => {
  const fundo = Math.min(FUNDO, c.h)
  porNaParede(c, cena, [[-c.hw, -c.hh], [c.hw, -c.hh]], { sem: 6520, fundo, franja: Math.min(FRANJA, fundo * 0.25) })
}

/** Que parte do braço da direita a ponta perdeu. */
const PARTE_COMIDA = 0.36
/** Até onde as lascas da quebra saem do tampo (px). */
const LASCA_MAIS_LONGA = 17
/** Quanto chão o lado de dentro precisa ter para caber mais um livro caído (px). */
const CHAO_PARA_DOIS_LIVROS = 30

const montarPontaComida: MontarMovel = (c, movel) => {
  naPegadaDaQuina(c, movel, (m, cena) => {
    const { hw, hh } = m
    const madeira = madeiraDaEstante(m.m.madeira)
    const trechos = trechosNaParede(paredesDaQuina(m), m.giro)
    const tampo = FUNDO - FRANJA
    // Onde o tampo acaba, junto da parede e na frente (px, no referencial do móvel).
    const some = (m.w - FUNDO) * PARTE_COMIDA
    const [atras, naFrente] = [hw - some * 0.72, hw - some * 1.12]
    const [y0, y1] = [-hh, -hh + tampo]
    // No braço curto as lascas encurtam junto: nenhuma sai da pegada.
    const lascaDoTampo = Math.min(LASCA_MAIS_LONGA, some * 0.72 + 4)
    const lascaDeDentro = Math.min(LASCA_MAIS_LONGA, some * 0.72)
    sombraDaEstante(m, cena, uniao(trechos[0].corpo(FUNDO), caixa(-hw, -hh, naFrente, -hh + FUNDO)), ALTURA, trechos[0].dentro)
    // A ponta que some no escuro: o vão da estante, que desmancha no chão antes do fim da pegada.
    cena.partes.push(m.peca(caixa(naFrente - 14, -hh + 1.5, hw - 3, -hh + FUNDO - 2, 7), liso(VAO_ESCURO), {
      tabua: 0,
      bisel: 0,
      contorno: 0,
      suave: 3,
      textura: (_u, _v, x, y, _p, s) => {
        s[5] = passo(hw - 1, hw - some * 0.62, x + ruido(x * 0.12, y * 0.19) * 9 + 1)
      },
    }))
    porCorrida(m, cena, {
      trechos,
      fundo: FUNDO,
      franja: FRANJA,
      m: madeira,
      livros: (p, i) => arrumar(p, vaoComLivros(6560 + i * 211)).filter((q) => i === 0 || q.x1 < naFrente + hw - FUNDO - 2),
      fileira: (i, inteira) => (i === 0 ? inteira : dentroDe(inteira, poligono([[-hw, -hh], [naFrente + 1, -hh], [naFrente + 4, -hh + tampo + 3], [naFrente - 1, -hh + tampo + 5], [naFrente + 2.4, -hh + FUNDO], [-hw, -hh + FUNDO]]))),
      tampo: (i, inteiro) => {
        if (i === 0) return inteiro
        const comida = poligono([[-hw - 9, y0 - 9], [atras - 6, y0 - 9], ...quebraDasTabuas([atras - 6, y0], [naFrente - 4, y1], [1, 0], lascaDoTampo, 6571), [naFrente - 4, y1 + 9], [-hw - 9, y1 + 9]])
        return emGradeFina(dentroDe(inteiro, comida))
      },
      // A prateleira de dentro partiu mais adiante e fica à vista, escura, debaixo dos dentes do tampo.
      debaixoDoTampo: () => {
        const deDentro = emGradeFina(poligono([[atras - 26, y0 + 2], ...quebraDasTabuas([atras - 1, y0 + 2], [naFrente + 1, y1 + 2], [1, 0], lascaDeDentro, 6577), [naFrente - 26, y1 + 2]]))
        cena.partes.push(m.peca(deDentro, madeira.mat, { tabua: 7, bisel: 0.8, contorno: 0.2, tom: 0.54, semente: 6573, projeta: { dist: 2, forca: 0.4, suave: 1 } }))
      },
    })
    livroNoChao(m, cena, [hw - Math.max(some * 0.5, 9), -hh + FUNDO + 9, 0.62, 5.2, 7.2], CAPA.vinho, 6581)
    if (m.h - FUNDO > CHAO_PARA_DOIS_LIVROS) livroAbertoNoChao(m, cena, { x: hw - some * 1.35, y: -hh + FUNDO + 19, ang: -0.36 }, 0.6, CAPA.azul, 6587)
    for (const [i, [x, y, l, ang]] of ([[hw - Math.max(some * 0.16, 5), -hh + FUNDO - 6, 8, 0.4], [hw - some * 0.92, -hh + FUNDO + 5, 6.5, -0.5]] as const).entries()) lascaSolta(m, cena, x, y, l, ang, madeira.mat, { semente: 6590 + i, tom: 1.12 })
  })
}

const montarVazia: MontarMovel = (c, movel) => {
  naPegadaDaQuina(c, movel, (m, cena) => {
    const { hw, hh } = m
    const [px, py] = [-hw + FUNDO, -hh + FUNDO]
    porNaParede(m, cena, paredesDaQuina(m), {
      pele: poeira(m, 0.44, 7.7, (x, y) => Math.min(hw - x, hh - y)),
      livros: (p, i) => arrumar(p, vaoEsquecido(6610 + i * 17, i === 0 ? { 0: [[0.1, 'deitado']], 1: [[0.62, 'emPe']] } : { 0: [[0.52, 'tombado']], 1: [[0.02, 'emPe'], [0.16, 'emPe']] })),
    })
    livroNoTampo(m, cena, { x: Math.min(-hw + FUNDO * 1.75, hw - 9), y: -hh + 11, ang: 1.9, a: 4.8, b: 6.8, capa: CAPA.azul, gravado: 'medalhao', sem: 6630 })
    const longe = Math.min(m.w, m.h) - FUNDO
    // A do canto da sala, perto do chão, é uma peça só dela: a vista de 3/4 sobe as outras duas com o tampo.
    porTeias(m, cena, teiaDeCanto([px - 2, py - 2], [px + longe * 0.66, py - 1], [px - 1, py + longe * 0.56], 71, 7, 6), [-hw, -hh, hw, hh], 81)
    porTeias(m, cena, [
      ...teiaDeCanto([-hw + 1.5, -hh + 1.5], [-hw + 30, -hh + 1.5], [-hw + 1.5, -hh + 25], 77, 5, 4),
      ...teiaDeCanto([hw - 0.6, -hh + FUNDO - FRANJA], [hw - 20, -hh + FUNDO - FRANJA + 0.6], [hw - 0.8, -hh + FUNDO - 0.6], 79, 4, 3),
    ], [-hw, -hh, hw, hh], 83)
  })
}

export const versoesDaEstanteDeQuina: VersoesDesenhadas = {
  chanfrada: montarChanfrada,
  trechoReto: montarTrechoReto,
  pontaComida: montarPontaComida,
  vazia: montarVazia,
}
