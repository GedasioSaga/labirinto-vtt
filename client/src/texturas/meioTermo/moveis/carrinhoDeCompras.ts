/**
 * CARRINHO DE COMPRAS visto de cima (lote M2 da Cidade viva, 28/12/2026): o cesto de arame, mais estreito na frente (a leste), com
 * a barra de empurrar atrás (a oeste), o assento de criança e as quatro rodinhas. O chão aparece por entre os arames.
 *
 * Como lê de longe: um trapézio de grade clara com a barra colorida numa ponta. Material: `pintura`, a barra e o assento. Cheio,
 * tombado e a fileira encaixada moram em `versoes/carrinhoDeComprasVersoes.ts`.
 */
import { PRETO_FOSCO } from './apoioDaPericia'
import { ARAME, comObra, naRepeticao, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, menos, poligono, type Forma, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_CARRINHO: Ponto = [0.5 * G, 0.3 * G]
/** O fundo do cesto, a beira de cima e a barra. */
export const FUNDO_DO_CESTO = 22
export const BEIRA_DO_CESTO = 46
const BARRA = 50

/** A boca do cesto (ou o fundo, com `dentro` a mais): larga atrás e estreita na frente. */
export const bocaDoCesto = (dentro = 0): Forma => poligono([[-19 + dentro, -14 + dentro], [26 - dentro * 1.4, -11 + dentro], [26 - dentro * 1.4, 11 - dentro], [-19 + dentro, 14 - dentro]])
const beira: readonly Ponto[] = [[-19, -14], [26, -11], [26, 11], [-19, 14], [-19, -14]]

/** A trama de arame: o que não é arame fica transparente. */
const trama = (passo: number, fio: number) => (x: number, y: number, s: Float32Array): void => {
  if (naRepeticao(x, passo) > fio && naRepeticao(y + passo / 2, passo) > fio) s[5] = 0
}

/** O carrinho em pé com o meio em `o`. `encaixado` = está dentro do de trás: as rodas e o fundo ficam escondidos. */
export function porCarrinho(o: Obra, pintura: MaterialDaPeca, encaixado = false, semente = 1): void {
  o.sombra(menos(bocaDoCesto(), bocaDoCesto(2.4)), BEIRA_DO_CESTO, 0.16)
  o.sombra(capsula(-24, -13, -24, 13, 1.6), BARRA, 0.16)
  for (const [x, y] of [[-17, -11.4], [-17, 11.4], [20, -8.4], [20, 8.4]] as const) o.bloco(caixa(x - 3, y - 1.4, x + 3, y + 1.4, 1.2), 0, 5, PRETO_FOSCO, semente, { bisel: 0.7 })
  o.bloco(cadeia([[-19, -11.4], [22, -8.4], [22, 8.4], [-19, 11.4]], 1.1), 5, 7.4, [0x8e, 0x92, 0x94], semente + 1)
  if (!encaixado) o.chapa(bocaDoCesto(2.6), FUNDO_DO_CESTO, [0x9a, 0x9e, 0xa0], semente + 2, { camada: 1, contorno: 0.1, pincel: trama(5, 1.1) })
  // As paredes: a cada altura, só o fio da beira, que aperta para baixo.
  for (let z = FUNDO_DO_CESTO; z < BEIRA_DO_CESTO - 1; z += 4) {
    const d = 2.6 * (1 - (z - FUNDO_DO_CESTO) / (BEIRA_DO_CESTO - FUNDO_DO_CESTO))
    o.chapa(menos(bocaDoCesto(d), bocaDoCesto(d + 1)), z, [0xa2, 0xa6, 0xa8], semente + 3, { camada: 1, contorno: 0.16, frente: 0.9 })
  }
  o.bloco(cadeia(beira, 1.15), BEIRA_DO_CESTO - 1.2, BEIRA_DO_CESTO, ARAME, semente + 4, { bisel: 0.7 })
  // O assento de criança rente à barra, e os dois braços que a seguram.
  o.bloco(caixa(-17.4, -10.6, -11.4, 10.6, 1.4), BEIRA_DO_CESTO - 8, BEIRA_DO_CESTO - 2, pintura, semente + 5, { bisel: 0.8 })
  for (const y of [-12.4, 12.4]) o.bloco(capsula(-24, y, -18, y, 1.1), BEIRA_DO_CESTO - 1, BARRA - 1, ARAME, semente + 6)
  o.bloco(capsula(-24.4, -13, -24.4, 13, 1.9), BARRA - 2.6, BARRA, pintura, semente + 7, { bisel: 1.2 })
}

export const montarCarrinhoDeCompras: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_CARRINHO, (o) => porCarrinho(o, c.m.pintura))
