/**
 * IMPRESSORA (lote M9 da Cidade viva, 28/12/2026): a caixa clara com a tampa do vidro, o papel em pé atrás, o painel com a luzinha
 * e a bandeja de saída na frente.
 *
 * As outras versões (imprimindo, sem papel) moram em `versoes/impressoraVersoes.ts`.
 */
import { CINZA_CLARO, GRAFITE } from './apoioDaDelegacia'
import { AMBAR_LED, folhaNaPilha, noAparelho, papelEmPe, PLASTICO_ESCURO, porLed, porTela, VERDE_LED } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa } from './formas'
import type { Cena } from './motor'

export type EstadoDaImpressora = 'pronta' | 'imprimindo' | 'semPapel'

/** 0,65 x 0,6 casa. */
export function impressora(c: ContextoDoMovel, cena: Cena, estado: EstadoDaImpressora): void {
  noAparelho(c, cena, [18.2, 16.8], (k) => caixa(-17 * k, -9 * k, 17 * k, 8 * k, 2 * k), 14, (f, k) => {
    // O suporte do papel atrás, com o maço.
    porTela(f, { x0: -10.6, x1: 10.6, y: -7.4, z0: 8, z1: 24, recuo: 7.6, espessura: 1, moldura: 0, corpo: GRAFITE, mostra: (u, v, s) => { if (estado !== 'semPapel' && u > 0.05 && u < 0.95 && v < 0.92) papelEmPe(u, v, s) }, semente: 8550 }, k)
    bloco(f, caixa(-17 * k, -8 * k, 17 * k, 7 * k, 2 * k), 0.4 * k, 14 * k, CINZA_CLARO, k, 8554, (_u, _v, x, y, _p, s) => {
      const [px, py] = [x / k, y / k]
      // A tampa do vidro, com a fresta em volta, e o painel escuro à direita.
      if (px > 10.4 && px < 15.6 && py > -5.6 && py < 5) [s[0], s[1], s[2]] = GRAFITE
      else if (px > 11.4 && px < 14.6 && py > 5) s[3] -= 0.1
      else if (px < 9.4 && (Math.abs(py + 6) < 0.35 || Math.abs(py - 5.2) < 0.35 || Math.abs(px + 15.4) < 0.35 || Math.abs(px - 9) < 0.35)) s[3] -= 0.2
    })
    porTela(f, { x0: 11, x1: 15, y: -1, z0: 14.2, z1: 15.6, recuo: 4, espessura: 0.6, moldura: 0, corpo: GRAFITE, mostra: (_u, _v, s) => { [s[0], s[1], s[2]] = [0x9c, 0xbc, 0xc4]; s[4] = 0.8 }, semente: 8558 }, k)
    porLed(f, 12, 2.4, 14.4, 0.9, estado === 'semPapel' ? AMBAR_LED : VERDE_LED, true, k, 8560)
    porLed(f, 14.4, 2.4, 14.4, 0.9, VERDE_LED, false, k, 8561)
    // A boca escura e a bandeja de saída.
    bloco(f, caixa(-11 * k, 6.4 * k, 9 * k, 7.6 * k, 0.4 * k), 3 * k, 7 * k, PLASTICO_ESCURO, k, 8562)
    bloco(f, caixa(-11 * k, 7 * k, 9 * k, 15.8 * k, 1 * k), 0.6 * k, 2 * k, GRAFITE, k, 8564)
    if (estado === 'imprimindo') {
      folhaNaPilha(f, [-9, 6, 7, 15], 2.2, 0, k, 8566)
      folhaNaPilha(f, [-8.6, 6.8, 7.4, 16.4], 3, 4, k, 8568)
    }
  })
}

export const montarImpressora: MontarMovel = (c, cena) => impressora(c, cena, 'pronta')
