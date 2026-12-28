/**
 * COPIADORA (lote M9 da Cidade viva, 28/12/2026): o móvel do escritório que chega à cintura: a tampa com o alimentador, o painel
 * inclinado na frente, a bandeja de saída à esquerda e as gavetas de papel, que a 3/4 mostra.
 *
 * A versão copiando (a tampa erguida e o vidro aceso) mora em `versoes/copiadoraVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_CLARO, GRAFITE } from './apoioDaDelegacia'
import { folhaNaPilha, menuDoCaixa, noAparelho, PLASTICO_CLARO, PLASTICO_ESCURO, porLed, porTela, VERDE_LED } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa } from './formas'
import type { Cena } from './motor'

const VIDRO_ACESO: Rgb = [0xd6, 0xea, 0xd6]
/** O alto do corpo (px antes da escala). */
const ALTO = 42

/** 0,9 x 0,9 casa. */
export function copiadora(c: ContextoDoMovel, cena: Cena, copiando: boolean): void {
  noAparelho(c, cena, [25.2, 25.2], (k) => caixa(-17 * k, -20 * k, 22 * k, 17 * k, 2 * k), 34, (f, k) => {
    // A bandeja de saída, com as cópias.
    bloco(f, caixa(-24.6 * k, -13 * k, -16 * k, 9 * k, 1 * k), 25 * k, 27 * k, GRAFITE, k, 8580)
    folhaNaPilha(f, [-24, -11, -15, 7], 27.2, copiando ? 6 : 0, k, 8582)
    bloco(f, caixa(-17 * k, -20 * k, 23 * k, 17 * k, 2 * k), 0.6 * k, ALTO * k, CINZA_CLARO, k, 8584, (_u, _v, x, y, _p, s, ) => {
      if (y / k > 13.5 && x / k > -16) s[3] -= 0.04
    })
    // As três gavetas da frente, com os puxadores.
    for (const [z0, z1] of [[3, 11], [13, 21], [23, 31]] as const) {
      bloco(f, caixa(-14 * k, 16.4 * k, 20 * k, 17.8 * k, 0.4 * k), z0 * k, z1 * k, PLASTICO_CLARO, k, 8588)
      bloco(f, caixa(-3 * k, 17.4 * k, 9 * k, 18.6 * k, 0.4 * k), (z1 - 3) * k, (z1 - 1.4) * k, PLASTICO_ESCURO, k, 8590)
    }
    // O painel inclinado, com a telinha e as teclas.
    porTela(f, { x0: -13, x1: 21, y: 22.6, z0: ALTO - 3, z1: ALTO + 3, recuo: 8, espessura: 5, moldura: 0, corpo: GRAFITE, mostra: (u, v, s) => {
      if (u > 0.06 && u < 0.46 && v > 0.16 && v < 0.86) menuDoCaixa((u - 0.06) / 0.4, (v - 0.16) / 0.7, s)
      else if (u > 0.54 && u < 0.8 && v > 0.14 && v < 0.88 && ((u - 0.54) / 0.087) % 1 < 0.62 && ((v - 0.14) / 0.25) % 1 < 0.6) [s[0], s[1], s[2]] = PLASTICO_CLARO
      else if (Math.hypot((u - 0.9) * 34, (v - 0.5) * 9) < 2.4) {
        [s[0], s[1], s[2]] = VERDE_LED
        s[4] = 0.8
      }
    }, semente: 8594 }, k)
    if (copiando) {
      bloco(f, caixa(-14 * k, -14 * k, 20 * k, 12 * k, 0.8 * k), ALTO * k, (ALTO + 1) * k, PLASTICO_ESCURO, k, 8600, (_u, _v, x, y, _p, s) => {
        const [px, py] = [x / k, y / k]
        if (px < -12 || px > 18 || py < -12 || py > 10) return
        ;[s[0], s[1], s[2]] = VIDRO_ACESO
        s[4] = 0.95
        // A lâmpada que varre o vidro, e a folha virada para baixo.
        if (px > 7 && px < 10) [s[0], s[1], s[2]] = [0xf2, 0xf4, 0xe8]
        else if (px > -10 && px < 5 && py > -9 && py < 8) [s[0], s[1], s[2]] = [0xc2, 0xd2, 0xc4]
      })
      // A tampa erguida, presa atrás.
      porTela(f, { x0: -15, x1: 21, y: -13, z0: ALTO, z1: ALTO + 26, recuo: 9, espessura: 3, moldura: 1.4, corpo: PLASTICO_CLARO, mostra: (_u, _v, s) => { [s[0], s[1], s[2]] = [0xe2, 0xe0, 0xd4] }, semente: 8604 }, k)
      porLed(f, 21, 14, ALTO + 0.6, 1, VERDE_LED, true, k, 8608)
      return
    }
    // A tampa fechada e o alimentador em cima dela, com o maço de folhas a copiar.
    bloco(f, caixa(-15 * k, -18 * k, 21 * k, 12 * k, 1.6 * k), ALTO * k, (ALTO + 4) * k, PLASTICO_CLARO, k, 8610)
    bloco(f, caixa(-13 * k, -16 * k, -1 * k, 9 * k, 1.8 * k), (ALTO + 4) * k, (ALTO + 11) * k, CINZA_CLARO, k, 8612, (_u, _v, x, _y, _p, s) => {
      if (Math.abs(x / k + 7) < 0.4) s[3] -= 0.18
    })
    bloco(f, caixa(-2 * k, -14 * k, 18 * k, 7 * k, 1 * k), (ALTO + 4) * k, (ALTO + 6) * k, GRAFITE, k, 8614)
    folhaNaPilha(f, [-1, -12, 16, 5], ALTO + 6.4, 0, k, 8616)
  })
}

export const montarCopiadora: MontarMovel = (c, cena) => copiadora(c, cena, false)
