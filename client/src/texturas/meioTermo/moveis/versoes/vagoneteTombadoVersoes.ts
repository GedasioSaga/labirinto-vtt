/**
 * AS VERSÕES DO VAGONETE TOMBADO (22/12/2026, família "Mina" do item 16 do goal). A 1ª versão do painel, o vazio, é o
 * desenho de `../vagoneteTombado.ts`.
 *
 * É sempre o mesmo vagonete, medido uma vez só, mas cada um caiu de um jeito, para a silhueta mudar junto com a história:
 * - COM MINÉRIO: a boca para baixo e para a esquerda, com o leque de pedra de ferro escorrido na frente dela;
 * - COM OURO: caído de pé na pegada, a boca para a direita, com a pedra de veio dourado e as pepitas correndo longe;
 * - SEM UMA RODA: a boca para a esquerda e vazia; no eixo falta uma roda, que ficou deitada no chão ali perto. De costas,
 *   com as rodas para baixo, ele lia como um carrinho em pé visto de lado.
 */
import type { MontarMovel } from '../contexto'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import type { Posto } from '../apoioDasMiudezasDeMesa'
import { cascalho, ESCURO_DA_CHAPA, migalhas, pedacos, PEGADA_DO_VAGONETE, pepita, rodaSolta, vagonete, type Pedaco } from '../vagoneteTombado'
import type { VersoesDesenhadas } from '.'

/** O que ficou dentro da boca, e o que escorreu: os grandes amontoados no beiço, os miúdos longe e sem ordem. */
const NA_BOCA: readonly Pedaco[] = [[-19.6, 19, 4.2], [-11, 17, 5.4], [0.6, 18, 6], [11.6, 17, 5.2], [19.4, 19.6, 3.6]]
const LEQUE: readonly Pedaco[] = [
  [-25.4, 35.8, 1.5], [21.6, 37.4, 1.7], [-1.6, 42.4, 1.8], [12.6, 41, 1.4], [-15.4, 39, 2.1], [28, 29.6, 1.9], [-29.4, 28.6, 2], [6, 42, 1.1],
  [14.6, 35.4, 3], [-20.4, 33, 2.8], [-7, 37.4, 3.3], [3.4, 37, 3.6], [22, 28.6, 3.4], [-26, 24.4, 3.6],
  [9.6, 31, 5], [-14, 30.6, 5.2], [-2.6, 31.4, 5.6], [17.4, 24, 5.2], [-20.2, 24.4, 5.2], [6.8, 24, 6.4], [-6.8, 24.2, 6.8],
]

const montarComMinerio: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CHAPA
  noTamanho(c, cena, PEGADA_DO_VAGONETE, (alvo) => {
    const posto: Posto = { x: 2.6, y: -6.8, ang: 0.17, k: 0.86 }
    vagonete(c, alvo, { posto, sem: 9610, naBoca: () => pedacos(c, alvo, posto, NA_BOCA, 'ferro', 9620, false) })
    cascalho(c, alvo, posto, [[-28, 21], [24, 21], [26, 31], [16, 39], [3, 42.6], [-10, 41], [-24, 36]], 9690)
    pedacos(c, alvo, posto, LEQUE, 'ferro', 9700)
  })
}

/** O ouro correu mais: um leque comprido. As pepitas grandes juntas no meio, para o dourado ser uma mancha só a 1x. */
const VEIO_NA_BOCA: readonly Pedaco[] = [[-15.4, 18.6, 4.4], [15.6, 18.8, 4], [6.2, 18, 5]]
const PEPITAS_NA_BOCA: readonly Pedaco[] = [[-5, 18.4, 3.8], [-0.4, 20.6, 2.8], [10.8, 21, 2.8]]
const VEIO_CORRIDO: readonly Pedaco[] = [
  [-6.6, 55, 1.4], [9.6, 51.6, 1.7], [-16.6, 44.8, 1.8], [17.4, 42.6, 2], [-22, 33.6, 2], [22.4, 32.6, 2.1],
  [8.8, 44.4, 3], [-9, 42, 3.2], [15.6, 35, 3.8], [-16, 34.4, 3.9], [-8, 34.6, 4.4], [16.6, 26.4, 4.6], [-16.4, 25.4, 5], [5.4, 26.4, 5.2],
]
const PEPITAS: readonly Pedaco[] = [
  [-11.6, 50.4, 1.5], [5.4, 56, 1.4], [20.6, 38.4, 1.6], [-20, 39.4, 1.4], [12.6, 47.8, 1.8], [-19.8, 30, 1.8], [21, 29.6, 1.7], [1.4, 50.4, 2.2], [-4, 45.4, 2.1],
  [1.2, 41.6, 3.1], [8.2, 38, 3.4], [-4, 38, 2.8], [2.2, 34, 4], [10, 30.8, 3.6], [-10.2, 28.6, 3.4], [-3.4, 27.6, 4], [12, 24, 2.8],
]

const montarComOuro: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CHAPA
  noTamanho(c, cena, PEGADA_DO_VAGONETE, (alvo) => {
    const posto: Posto = { x: -16.4, y: -2, ang: -1.32, k: 0.82 }
    const naBoca = (): void => {
      pedacos(c, alvo, posto, VEIO_NA_BOCA, 'ouro', 9820, false)
      PEPITAS_NA_BOCA.forEach((p, i) => pepita(c, alvo, posto, p, 9860 + i * 7))
    }
    vagonete(c, alvo, { posto, sem: 9810, naBoca })
    cascalho(c, alvo, posto, [[-21, 21], [20, 21], [21, 34], [13, 46], [1, 52], [-11, 46], [-20, 35]], 9890)
    pedacos(c, alvo, posto, VEIO_CORRIDO, 'ouro', 9900)
    PEPITAS.forEach((p, i) => pepita(c, alvo, posto, p, 9960 + i * 7))
  })
}

const montarSemUmaRoda: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DA_CHAPA
  noTamanho(c, cena, PEGADA_DO_VAGONETE, (alvo) => {
    const posto: Posto = { x: -11.6, y: -2.6, ang: 1.2, k: 0.82 }
    vagonete(c, alvo, { posto, sem: 10010, semARoda: 1 })
    rodaSolta(c, alvo, { x: 31.4, y: 16.8, ang: 0.3, k: 0.86 }, 10080)
    migalhas(c, alvo, { x: 0, y: 0, ang: 0 }, [[21.4, 23.4, 1.6], [25.6, 26.4, 1], [-35.6, 20.4, 1.4]], 10090)
  })
}

export const versoesDoVagoneteTombado: VersoesDesenhadas = {
  comMinerio: montarComMinerio,
  comOuro: montarComOuro,
  semUmaRoda: montarSemUmaRoda,
}
