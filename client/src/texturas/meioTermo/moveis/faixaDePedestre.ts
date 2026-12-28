/**
 * FAIXA DE PEDESTRE vista de cima (lote M3 da Cidade viva, 28/12/2026): as listras brancas pintadas no asfalto. É só tinta: o chão
 * do mapa aparece entre elas, e a ficha anda por cima. Quem atravessa vai da esquerda para a direita; os carros passam ao longo
 * das listras.
 *
 * REGRA DO TAMANHO: esticada no comprimento, entram mais listras do mesmo tamanho. Material: nenhum. A gasta e a que tem a linha
 * de retenção moram em `versoes/faixaDePedestreVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { comObra, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, type Ponto } from './formas'
import { ruido } from './motor'

export const PEGADA_DA_FAIXA: Ponto = [2.25 * G, G]
export const TINTA_BRANCA: Rgb = [0xe2, 0xe0, 0xd6]
/** De uma listra à outra, e a largura dela. */
const PASSO = 50.4
const LISTRA = 25

/** Quanto da tinta some no ponto, de 0 a 1. */
export type Desgaste = (x: number, y: number) => number

/** Nova, a tinta só tem os poros do asfalto. */
export const poros: Desgaste = (x, y) => Math.max(0, ruido(x * 0.8, y * 0.8) - 0.5) * 0.9

/** Um retângulo de tinta no chão. */
export function porTinta(o: Obra, [x0, y0, x1, y1]: readonly [number, number, number, number], desgaste: Desgaste, semente: number): void {
  o.chapa(caixa(x0, y0, x1, y1, 0.8), 0, TINTA_BRANCA, semente, {
    camada: 1,
    bisel: 0,
    contorno: 0.1,
    alfa: 0.92,
    pincel: (x, y, s) => {
      s[3] += ruido(x * 0.12, y * 0.12) * 0.05
      s[5] *= Math.max(0, 1 - desgaste(x, y))
    },
  })
}

/** As listras de `y0` a `y1`, ao longo do comprimento todo. */
export function porListras(o: Obra, a: number, y0: number, y1: number, desgaste: Desgaste): void {
  const quantas = Math.max(1, Math.round((2 * a) / PASSO))
  const passo = (2 * a) / quantas
  for (let i = 0; i < quantas; i += 1) {
    const x = -a + (i + 0.5) * passo
    porTinta(o, [x - LISTRA / 2, y0, x + LISTRA / 2, y1], desgaste, 1 + i)
  }
}

export const montarFaixaDePedestre: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DA_FAIXA, (o, a, b) => porListras(o, a, -b + 1, b - 1, poros))
