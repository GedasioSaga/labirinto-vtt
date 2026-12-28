/**
 * NOTEBOOK (lote M9 da Cidade viva, 28/12/2026): o tampo aberto e deitado para trás, a tela com duas janelas de blocos, o teclado
 * escuro e o quadradinho do toque. Sem marca na tampa.
 *
 * As outras versões (apagado, fechado) moram em `versoes/notebookVersoes.ts`.
 */
import { GRAFITE } from './apoioDaDelegacia'
import { ALUMINIO, janelas, noAparelho, PLASTICO_ESCURO, porTela, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa } from './formas'
import type { Cena, Textura } from './motor'

/** 0,6 x 0,5 casa. */
export function aberto(c: ContextoDoMovel, cena: Cena, mostra: Conteudo): void {
  noAparelho(c, cena, [16.8, 14], (k) => caixa(-16 * k, 0, 16 * k, 13 * k, 1.4 * k), 3, (f, k) => {
    const teclado: Textura = (_u, _v, x, y, _p, s) => {
      const [px, py] = [x / k, y / k]
      if (Math.abs(px) < 13.6 && py > 1.4 && py < 8) {
        [s[0], s[1], s[2]] = PLASTICO_ESCURO
        if (((px + 13.6) / 2.1) % 1 < 0.66 && ((py - 1.4) / 1.66) % 1 < 0.62) s[3] += 0.16
      } else if (Math.abs(px) < 4.2 && py > 9 && py < 12.2) s[3] -= 0.1
    }
    bloco(f, caixa(-16 * k, 0, 16 * k, 13.2 * k, 1.6 * k), 0.4 * k, 2.6 * k, ALUMINIO, k, 8430, teclado)
    bloco(f, caixa(-10 * k, -0.6 * k, 10 * k, 0.8 * k, 0.6 * k), 2.6 * k, 3.6 * k, GRAFITE, k, 8432)
    porTela(f, { x0: -16, x1: 16, y: 0.4, z0: 3, z1: 21, recuo: 13, espessura: 1.2, moldura: 1.2, corpo: GRAFITE, mostra, semente: 8434 }, k)
  })
}

export const montarNotebook: MontarMovel = (c, cena) => aberto(c, cena, janelas)
