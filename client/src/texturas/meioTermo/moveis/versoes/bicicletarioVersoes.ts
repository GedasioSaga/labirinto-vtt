/** As versões do BICICLETÁRIO (28/12/2026): a 1ª, vazio, é o desenho de `../bicicletario.ts`. */
import type { Rgb } from '../../../ruido'
import { GRAFITE } from '../apoioDaDelegacia'
import { ACO, comObra } from '../apoioDaLoja'
import { porBicicleta } from '../bicicleta'
import { PEGADA_DO_BICICLETARIO, porArcos } from '../bicicletario'
import { G } from '../contexto'
import { aroEmPe } from '../daCarroceria/duasRodas'
import { cadeia, caixa, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

const QUADROS: readonly Rgb[] = [[0x6c, 0x88, 0xa0], [0xb0, 0x66, 0x58], [0x7a, 0x92, 0x74]]

export const versoesDoBicicletario = {
  // Três presas, cada uma encostada no seu arco, e um arco livre.
  comBicicletas: (c, cena) => comObra(c, cena, [1.1 * G, 0.7 * G], (o) => {
    porArcos(o, c.m.pintura, 1.02 * G)
    for (const [i, [x, y, ang]] of ([[-49, 0, -Math.PI / 2 + 0.04], [-20, -0.6, Math.PI / 2 - 0.05], [9, 0.4, -Math.PI / 2 - 0.03]] as const).entries()) {
      const lugar = o.em(x + 3, y, ang)
      const { f, k } = lugar.pilha()
      porBicicleta(f, k, QUADROS[i] ?? QUADROS[0])
      lugar.sombra(caixa(-34, -1.6, 34, 1.6, 1.4), 26, 0.2)
      // A trava em volta do arco.
      o.bloco(cadeia([[x + 1, -4], [x - 3, -1], [x - 2, 4], [x + 2, 5]], 1), 28, 31, GRAFITE, 60 + i, { camada: 2 })
    }
  }),
  // Levaram a bicicleta: ficou a roda presa e a corrente cortada.
  soARoda: (c, cena) => comObra(c, cena, PEGADA_DO_BICICLETARIO, (o, a) => {
    const xs = porArcos(o, c.m.pintura, a)
    const x = xs[1] ?? 0
    const lugar = o.em(x + 5, 0, Math.PI / 2 + 0.06)
    const { f, k } = lugar.pilha()
    aroEmPe(f, 0, 15 * k, 2.6 * k, 3.8 * k, k, 8300)
    lugar.sombra(caixa(-13, -1.8, 13, 1.8, 1.4), 26, 0.2)
    o.bloco(cadeia([[x + 7, -3], [x - 3, -4], [x - 4, 3], [x + 6, 4]], 1), 26, 29, GRAFITE, 60, { camada: 2 })
    // O pedaço da outra corrente, com o cadeado aberto.
    o.bloco(cadeia([[xs[2] ?? 14, 5], [(xs[2] ?? 14) + 6, 8], [(xs[2] ?? 14) + 11, 5], [(xs[2] ?? 14) + 16, 7.4]], 1.1), 0, 2.4, ACO, 61, { camada: 1 })
    o.bloco(elipse((xs[2] ?? 14) + 19, 8.4, 2.6, 2.2), 0, 2.4, [0xb8, 0x9c, 0x60], 62, { camada: 1 })
  }),
} as const satisfies VersoesDesenhadas
