/**
 * As VERSÕES da estante curva (22/12/2026, item 16 do goal): a 1ª, o arco de 45 graus, é o desenho de
 * `../estanteCurva.ts`. Em todas a parede fica no alto da pegada e o raio é o mesmo: trocar a versão de uma peça não
 * tira a estante da parede da torre.
 *
 * - ARCO DE 30 GRAUS: o pedaço menor, para completar a volta entre uma porta e uma janela. Ocupa o meio da largura.
 * - EM TRÊS DEGRAUS: três níveis que descem para dentro da sala, cada um com a sua fila de livros e com a sombra do de
 *   cima caindo no tampo. É a mais funda (1,2 casa): a de observatório.
 * - VAZIA, COM TEIAS: a prateleira escura com uns poucos livros esquecidos, o pó e a teia nas cabeceiras.
 */
import {
  arrumar, CAPA, ESCURO_DA_ESTANTE, FUNDO, livroNoTampo, madeiraDaEstante, poeira, porTeias, sombraDaEstante, teiaDeCanto, trechoEmArco, vaoComLivros, vaoEsquecido,
} from '../apoioDasEstantes'
import { arcoNaPegada, CABECEIRA, FRANJA_DA_CURVA, porEmArco } from '../estanteCurva'
import type { MontarMovel } from '../contexto'
import type { VersoesDesenhadas } from '.'

const montarArcoDe30: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_ESTANTE
  porEmArco(c, cena, { arco: arcoNaPegada(c, 30), sem: 6740 })
}

/** Os três níveis, do mais alto ao mais baixo: até onde cada um chega da parede (px), a altura (casas) e o tom da madeira. */
const NIVEIS = [
  { ate: 26.4, altura: 1.2, tom: 1 },
  { ate: 47.6, altura: 0.8, tom: 0.95 },
  { ate: 68.8, altura: 0.42, tom: 0.9 },
] as const
/** Quanto o nível de baixo entra debaixo do de cima (px). */
const POR_BAIXO = 6
/** Numa pegada rasa os três degraus afinam juntos, até esta parte da medida deles. */
const DEGRAU_MAIS_FINO = 0.4

const montarEmDegraus: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_ESTANTE
  const fundo = NIVEIS[NIVEIS.length - 1].ate
  const desce = c.hw * Math.tan(arcoNaPegada(c, 45, 0).meio / 2)
  const k = Math.min(1, Math.max(DEGRAU_MAIS_FINO, (c.h - desce) / fundo))
  const arco = arcoNaPegada(c, 45, fundo * k)
  const inteira = trechoEmArco(arco, 0, c.giro)
  for (const [i, n] of NIVEIS.entries()) {
    const de = i === 0 ? 0 : NIVEIS[i - 1].ate * k
    sombraDaEstante(c, cena, inteira.corpo(n.ate * k), n.altura, inteira.dentro, inteira.faixa(de, n.ate * k))
  }
  for (let i = NIVEIS.length - 1; i >= 0; i -= 1) {
    const { ate, tom } = NIVEIS[i]
    const de = i === 0 ? 0 : NIVEIS[i - 1].ate * k - POR_BAIXO
    const { rgb } = c.m.madeira
    porEmArco(c, cena, {
      arco: { ...arco, raio: arco.raio - de },
      fundo: ate * k - de,
      franja: FRANJA_DA_CURVA * (0.4 + 0.6 * k),
      m: madeiraDaEstante({ ...c.m.madeira, rgb: [rgb[0] * tom, rgb[1] * tom, rgb[2] * tom] }),
      livros: (p) => arrumar(p, vaoComLivros(6760 + i * 37)),
      altura: 0,
      noDeBaixo: { dist: 5, forca: 0.32, suave: 1.8 },
    })
  }
}

const montarVazia: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_ESTANTE
  const arco = arcoNaPegada(c)
  const t = porEmArco(c, cena, {
    arco,
    pele: poeira(c, 0.44, 11.3),
    livros: (p) => arrumar(p, vaoEsquecido(6810, { 0: [[0.7, 'deitado']], 1: [[0.02, 'emPe'], [0.1, 'emPe'], [0.2, 'tombado']], 3: [[0.6, 'emPe']] })),
  })
  const fim = t.fim(0)
  const tampo = FUNDO - FRANJA_DA_CURVA
  const [x, y] = t.em(fim * 0.63, 13)
  livroNoTampo(c, cena, { x, y, ang: 1.1, a: 4.8, b: 6.8, capa: CAPA.vinho, gravado: 'losango', sem: 6830 })
  const longe = Math.min(42, fim * 0.3)
  porTeias(c, cena, [
    ...teiaDeCanto(t.em(CABECEIRA, 1.5), t.em(CABECEIRA + longe, 1.5), t.em(CABECEIRA, tampo - 3), 91, 6, 5),
    ...teiaDeCanto(t.em(fim - CABECEIRA, tampo + 0.5), t.em(fim - CABECEIRA - longe * 0.7, tampo + 0.5), t.em(fim - CABECEIRA, 4), 95, 5, 4),
    ...teiaDeCanto(t.em(CABECEIRA, tampo), t.em(CABECEIRA + 24, tampo + 0.6), t.em(CABECEIRA, FUNDO - 0.8), 97, 4, 3),
  ], [-c.hw, -c.hh, c.hw, c.hh], 99)
}

export const versoesDaEstanteCurva: VersoesDesenhadas = {
  arcoDe30: montarArcoDe30,
  emDegraus: montarEmDegraus,
  vazia: montarVazia,
}
