/** As versões do FREEZER HORIZONTAL (28/12/2026): a 1ª, com os sorvetes sob o vidro, é o desenho de `../freezerHorizontal.ts`. */
import type { Rgb } from '../../../ruido'
import { GRAFITE } from '../apoioDaDelegacia'
import { embalagem, entre, naRepeticao, tinta, BRANCO_GELO } from '../apoioDaLoja'
import { caixa, capsula } from '../formas'
import { ALTO_DO_FREEZER, comFreezer, porMiolo, porVidro } from '../freezerHorizontal'
import type { VersoesDesenhadas } from '.'

const TAMPA: Rgb = [0xc8, 0xce, 0xcc]
const NEVOA: Rgb = [0xe6, 0xee, 0xf0]

export const versoesDoFreezerHorizontal = {
  // A tampa da direita corrida para cima da outra: metade do miolo fica aberta, com o frio saindo.
  tampaAberta: comFreezer((o, a, b) => {
    porMiolo(o, a, b, true)
    porVidro(o, -a + 4, 2, b, ALTO_DO_FREEZER + 1.4, 5)
    porVidro(o, -a + 9, 7, b, ALTO_DO_FREEZER + 2.6, 6)
    o.bloco(capsula(4.4, -5, 4.4, 5, 1.1), ALTO_DO_FREEZER + 2.6, ALTO_DO_FREEZER + 4.6, GRAFITE, 7, { camada: 4 })
    o.chapa(caixa(10, -b + 6, a - 7, b - 6, 6), ALTO_DO_FREEZER + 3, NEVOA, 8, { camada: 4, alfa: 0.22, contorno: 0, suave: 5 })
    o.bloco(caixa(17, b - 11, 26, b - 4, 0.8), ALTO_DO_FREEZER + 0.4, ALTO_DO_FREEZER + 5, embalagem(12), 9, { camada: 4, pincel: (_x, y, s, _z, topo) => { if (topo && entre(y, b - 8.4, b - 6.6)) tinta(s, BRANCO_GELO) } })
  }),
  // As duas tampas de lata, com a dobradiça atrás: o freezer de depósito, que esconde o que tem dentro.
  fechado: comFreezer((o, a, b) => {
    for (const [i, [x0, x1]] of ([[-a + 1.2, -0.8], [0.8, a - 1.2]] as const).entries()) {
      o.bloco(caixa(x0, -b + 1.2, x1, b - 1.2, 3), ALTO_DO_FREEZER, ALTO_DO_FREEZER + 5, TAMPA, 3 + i, {
        camada: 2,
        bisel: 2,
        pincel: (x, y, s, _z, topo) => {
          const vinco = Math.min(x - x0 - 6, x1 - 6 - x, y + b - 7, b - 9 - y)
          if (topo && entre(vinco, 0, 1.1)) s[3] -= 0.13
          else if (topo && entre(vinco, 1.1, 2)) s[3] += 0.1
        },
      })
      const meio = (x0 + x1) / 2
      o.bloco(capsula(meio - 6, b - 3.4, meio + 6, b - 3.4, 1.3), ALTO_DO_FREEZER + 4, ALTO_DO_FREEZER + 7, GRAFITE, 6 + i, { camada: 3 })
      for (const x of [meio - 11, meio + 11]) o.bloco(caixa(x - 2.4, -b + 0.4, x + 2.4, -b + 3.4, 0.6), ALTO_DO_FREEZER + 2, ALTO_DO_FREEZER + 6.4, [0x86, 0x8c, 0x8e], 8 + i, { camada: 3 })
    }
  }),
  vazio: comFreezer((o, a, b) => {
    porMiolo(o, a, b, false)
    // O gelo que juntou nos cantos e uma caixinha esquecida.
    for (const [i, [x, y, p]] of ([[-a + 10, -b + 9, 5], [a - 12, b - 9, 6], [4, -b + 8, 4]] as const).entries()) o.chapa(caixa(x - p, y - 3, x + p, y + 3, 3), ALTO_DO_FREEZER + 0.8, NEVOA, 10 + i, { alfa: 0.8, contorno: 0.06, suave: 2 })
    o.bloco(caixa(-22, 2, -14, 8, 0.8), ALTO_DO_FREEZER + 0.5, ALTO_DO_FREEZER + 3, embalagem(6), 14, { camada: 3, pincel: (x, _y, s, _z, topo) => { if (topo && naRepeticao(x, 8) < 3) s[3] += 0.2 } })
    porVidro(o, -a + 4, 2, b, ALTO_DO_FREEZER + 3.6, 5)
  }),
} as const satisfies VersoesDesenhadas
