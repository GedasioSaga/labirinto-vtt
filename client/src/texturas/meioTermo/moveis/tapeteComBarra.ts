/**
 * TAPETE COM BARRA (29/12/2026): o tapete de sala importante, de campo liso com uma barra dourada larga em volta e o emblema da casa no meio (o
 * anel com a estrela de quatro pontas, `noEmblema`). No pano claro o emblema sai escuro.
 *
 * Tudo se mede da beira para dentro, em px: esticado, a barra continua com a mesma grossura. A versão "Imagem sua" é o pano liso, e a imagem
 * do mestre vai por cima, dentro da barra (`lib/mobilia/pintura.ts`). Material: `tecido`. O liso, o gasto e o da imagem moram em
 * `versoes/tapeteComBarraVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { MontarMovel } from './contexto'
import { noEmblema, puxar, tomDoEmblema } from './apoioDaTransmissao'
import { pintarFiletes, type Filete } from './apoioDosTapetes'
import { ruido } from './motor'
import { cobre } from './tapete'
import { comecarPanoReto, medirPanoReto, texDoPanoReto } from './tapeteLiso'

const OURO: Rgb = [0xce, 0xae, 0x6c]
const OURO_FUNDO: Rgb = [0xa0, 0x82, 0x4e]
/** Onde a barra começa e acaba, da beira para dentro. */
const BARRA = { de: 6.4, ate: 13.4 } as const
const FILETES: readonly Filete[] = [{ a: 17.2, meia: 0.7, forca: 0.9 }]
/** O raio do emblema, em vezes a meia altura do tapete. */
const EMBLEMA = 0.56

export interface DoTapeteComBarra {
  readonly emblema: boolean
  readonly gasto?: boolean
}

export const tapeteComBarra = ({ emblema, gasto = false }: DoTapeteComBarra): MontarMovel => (c, cena) => {
  const p = medirPanoReto(c)
  const raio = Math.min(p.a, p.b) * EMBLEMA
  const ouro = tomDoEmblema(p.tons.campo)
  comecarPanoReto(c, cena, p.corpo)
  cena.partes.push(c.peca(p.corpo, { classe: 'liso', rgb: p.tons.campo }, {
    bisel: 1.5, contorno: 0.2,
    textura: texDoPanoReto(p, FILETES, (x, y, dentro, s, S) => {
      const rota = gasto ? Math.max(0, ruido(x * 0.07, y * 0.07 + 11) * 2.4 + ruido(x * 0.3, y * 0.3) * 0.8) : 0
      // A barra, com o risco escuro que a borda dos dois lados.
      const naBarra = cobre(Math.abs(dentro - (BARRA.de + BARRA.ate) / 2) - (BARRA.ate - BARRA.de) / 2, S)
      puxar(s, OURO, naBarra * (0.92 - rota * 0.5))
      pintarFiletes(s, [{ a: BARRA.de, meia: 0.5, forca: 0.8 }, { a: BARRA.ate, meia: 0.5, forca: 0.8 }], OURO_FUNDO, dentro, 0, S)
      if (emblema) puxar(s, ouro, noEmblema(x, y, raio) * (0.92 - rota * 0.7))
      if (gasto) puxar(s, p.tons.avesso, Math.min(0.5, rota * 0.55))
    }),
  }))
}

export const montarTapeteComBarra = tapeteComBarra({ emblema: true })
