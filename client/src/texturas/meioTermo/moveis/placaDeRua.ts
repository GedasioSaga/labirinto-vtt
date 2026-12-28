/**
 * PLACA COM NOME DE RUA vista de cima (lote M3 da Cidade viva, 28/12/2026): a chapa de cor com o fio branco em volta, presa no poste
 * por duas braçadeiras. A chapa cresce bem mais que a de verdade, para o nome caber: ela sai LISA daqui, e quem escreve o nome por
 * cima é `pixi/luzesQueAndam.ts`, no lugar que `lib/mobilia/letreiros.ts` guarda.
 *
 * Como lê de longe: uma tarja de cor com o fio branco, no alto de um poste fino. Material: `pintura`. Na parede e torta moram em
 * `versoes/placaDeRuaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ACO, comObra, tinta, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Forma, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DA_PLACA: Ponto = [0.9 * G, 0.4 * G]
/** A altura da face: a mesma da linha da placa em `lib/mobilia/letreiros.ts`. */
export const FACE_NO_POSTE = 0.8 * G
/** A meia chapa, e onde fica o meio dela. */
export const MEIA_CHAPA: Ponto = [48, 15.6]
export const Y_DA_CHAPA = -5
export const FIO_BRANCO: Rgb = [0xe6, 0xe4, 0xda]

/** A chapa com o fio branco, de forma `forma`, com o meio em `o`. */
export function porChapa(o: Obra, pintura: MaterialDaPeca, face: number, forma: Forma = caixa(-MEIA_CHAPA[0], -MEIA_CHAPA[1], MEIA_CHAPA[0], MEIA_CHAPA[1], 3), amassado?: (x: number, y: number, s: Float32Array) => void): void {
  o.sombra(forma, face, 0.22, true)
  o.bloco(forma, face - 2.4, face, pintura, 10, {
    camada: 2,
    bisel: 0.9,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const beira = -forma.d(x, y)
      if (beira > 1.9 && beira < 3.2) tinta(s, FIO_BRANCO)
      amassado?.(x, y, s)
    },
  })
}

/** O poste fino com o pé no chão. */
export function porHaste(o: Obra, y: number, alto: number): void {
  o.sombra(elipse(0, y, 2.4, 2.4), alto)
  o.bloco(elipse(0, y, 5.6, 5.6), 0, 2, ACO, 1, { bisel: 1 })
  o.bloco(elipse(0, y, 2.6, 2.6), 2, alto, ACO, 2, { bisel: 1.2 })
}

export const montarPlacaDeRua: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DA_PLACA, (o, _a, b) => {
  porHaste(o, b - 6, FACE_NO_POSTE + 3)
  porChapa(o.em(0, Y_DA_CHAPA), c.m.pintura, FACE_NO_POSTE)
  o.bloco(caixa(-3.4, b - 13.4, 3.4, b - 5, 0.8), FACE_NO_POSTE - 1.4, FACE_NO_POSTE + 1, ACO, 5, { camada: 3 })
})
