/** As versões do NOTEBOOK (28/12/2026): a 1ª, aceso, é o desenho de `../notebook.ts`. */
import { GRAFITE } from '../apoioDaDelegacia'
import { ALUMINIO, noAparelho, telaApagada } from '../apoioDosAparelhos'
import { bloco } from '../apoioDosBlocos'
import { caixa } from '../formas'
import { aberto } from '../notebook'
import type { VersoesDesenhadas } from '.'

export const versoesDoNotebook = {
  apagado: (c, cena) => aberto(c, cena, telaApagada),
  // 0,6 x 0,4 casa: a tampa lisa, a dobradiça atrás e a reentrância do dedo na frente.
  fechado: (c, cena) =>
    noAparelho(c, cena, [16.8, 11.2], (k) => caixa(-16 * k, -10.4 * k, 16 * k, 10.4 * k, 2 * k), 4, (f, k) => {
      bloco(f, caixa(-16 * k, -10.4 * k, 16 * k, 10.4 * k, 2 * k), 0.4 * k, 2 * k, GRAFITE, k, 8436)
      bloco(f, caixa(-16 * k, -10.4 * k, 16 * k, 10.4 * k, 2 * k), 2.2 * k, 4 * k, ALUMINIO, k, 8438, (_u, _v, x, y, _p, s) => {
        const [px, py] = [Math.abs(x / k), y / k]
        if (py < -8.8 && px < 11) s[3] -= 0.26
        else if (py > 9 && px < 3) s[3] -= 0.2
        else if (Math.abs(px - 13.4) < 0.3 || Math.abs(py + 7.2) < 0.3) s[3] -= 0.05
      })
    }),
} as const satisfies VersoesDesenhadas
