/**
 * FURGÃO visto de cima (lote M8 da Cidade viva, 28/12/2026): o carro de entrega de lataria fechada, com o teto alto nervurado e
 * nenhum vidro atrás da porta do motorista. É o carro que ninguém nota parado na esquina.
 *
 * Como lê de longe: um retângulo comprido e liso com o para-brisa numa ponta. A frente é a direita. Material: `pintura`. As outras
 * versões (portas abertas, com escada) moram em `versoes/furgaoVersoes.ts`.
 */
import type { MontarMovel } from './contexto'
import { caixaNoTeto, carro, PLASTICO, VAN, type Ganchos, type Modelo } from './daCarroceria/carroceria'
import type { Ponto } from './formas'

/** 3,7 x 1,6 casas. */
export const PEGADA_DO_FURGAO: Ponto = [103.6, 44.8]

export const DO_FURGAO: Ganchos = {
  lado: ({ doChao, fx }, s) => {
    // O trilho da porta de correr.
    if (fx < 0.24 && fx > -0.62 && doChao > 21 && doChao < 22) s[3] -= 0.14
  },
  // As nervuras do teto, ao comprido.
  teto: ({ y, fx, daBeira }, s) => {
    if (fx > 0.3 || daBeira < 4) return
    const nervura = Math.abs(((Math.abs(y) / 7.2) % 1) - 0.5)
    if (nervura < 0.1) s[3] -= 0.09
    else if (nervura < 0.19) s[3] += 0.05
  },
  porCima: (v) => caixaNoTeto(v, [0.16 * v.L, -4.5 * v.k, 0.25 * v.L, 4.5 * v.k], 2.2, PLASTICO, 7986),
}

export const FURGAO: Modelo = { ...VAN, pegada: PEGADA_DO_FURGAO, meiaLataria: 35, raioDaRoda: 0.23, teto: 1.4, passoDaCabine: 1, ganchos: DO_FURGAO }

export const montarFurgao: MontarMovel = (c, cena) => carro(c, cena, FURGAO)
