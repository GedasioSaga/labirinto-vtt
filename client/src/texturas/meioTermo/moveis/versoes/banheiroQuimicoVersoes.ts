/** As versões do BANHEIRO QUÍMICO (28/12/2026): a 1ª, fechado, é o desenho de `../banheiroQuimico.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { BRANCO_GELO, entre, naRepeticao, tinta } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { mancha } from '../apoioDosCaixotes'
import { ALTO_DO_BANHEIRO, MEIA_CABINE, naFigura, PLASTICO, porCabine } from '../banheiroQuimico'
import { caixa, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const AZUL: Rgb = [0x6e, 0x8c, 0xae]
const AREIA: Rgb = [0xc2, 0xa4, 0x76]
const LIQUIDO: Rgb = [0x5c, 0x86, 0xa4]

export const versoesDoBanheiroQuimico = {
  // A porta escancarada para fora, e o banco lá dentro.
  aberto: naPegada(1.2, 2, (o, _a, b) => {
    porCabine(o.em(0, -b + MEIA_CABINE), PLASTICO, true)
    const p = o.em(-22, -b + 2 * MEIA_CABINE - 1, 0.12)
    p.sombra(caixa(-1.6, 0, 1.6, 40, 0.8), ALTO_DO_BANHEIRO * 0.7, 0.2)
    p.bloco(caixa(-1.6, 0, 1.6, 40, 0.8), 6, ALTO_DO_BANHEIRO - 14, PLASTICO, 40, { camada: 3, contorno: 0.42, pincel: (_x, y, s, z, topo) => { if (!topo && entre(y, 4, 36) && entre(z, 12, 40)) s[3] += 0.08; if (!topo && entre(z, 62, 70) && naRepeticao(z, 2.4) < 1.1) s[3] -= 0.26 } })
    p.bloco(caixa(1.4, 33, 3.4, 37, 0.6), 42, 46, BRANCO_GELO, 42, { camada: 4 })
  }),
  // Três lado a lado, cada um de uma cor.
  fileira: naPegada(3.6, 1.2, (o) => {
    for (const [i, cor] of [PLASTICO, AZUL, AREIA].entries()) porCabine(o.em((i - 1) * 67, 0), cor)
  }),
  // Deitado de costas, com a porta virada para cima e o líquido azul escorrendo pela base.
  tombado: naPegada(2.2, 1.2, (o) => {
    o.chapa(mancha([[-60, -8], [-50, -22], [-38, -26], [-30, -10], [-30, 14], [-40, 27], [-54, 22], [-59, 8]] as readonly Ponto[]), 0.4, LIQUIDO, 1, { camada: 0, alfa: 0.7, bisel: 1.4, contorno: 0.24, pincel: (x, y, s) => { if (Math.hypot(x + 48, (y + 9) * 1.6) < 4) s[3] += 0.24 } })
    const c = o.em(8, 0, 0.05)
    const m = MEIA_CABINE - 5
    const corpo = caixa(-42, -m, 41, m, 3)
    c.sombra(corpo, 46)
    c.bloco(corpo, 0, 52, PLASTICO, 3, {
      bisel: 1.8, contorno: 0.42,
      pincel: (x, y, s, z, topo) => {
        if (!topo) { if (naRepeticao(x, 6) < 1.4) s[3] -= 0.12; if (z < 4) s[3] -= 0.14; return }
        // A porta, vista de frente: a cabeça da cabine está para a direita.
        const alto = x + 42
        const py = Math.abs(y)
        if (py < 19 && entre(alto, 3, 72)) {
          if (Math.abs(py - 18.4) < 0.7 || Math.abs(alto - 71.4) < 0.7) s[3] -= 0.34
          const noQuadro = Math.max(py - 13.4, Math.abs(alto - 22) - 13)
          if (Math.abs(noQuadro) < 0.9) s[3] -= 0.18
          else if (noQuadro < 0) s[3] += 0.07
          if (py < 9 && entre(alto, 60, 68) && naRepeticao(alto, 2.4) < 1.1) s[3] -= 0.3
          if (naFigura(y, alto - 49)) tinta(s, [0xe6, 0xe4, 0xda])
          if (entre(y, -16, -12) && entre(alto, 40, 45)) tinta(s, [0xb6, 0x68, 0x5a])
        }
      },
    })
    c.bloco(caixa(-46, -m - 1, -41, m + 1, 1.6), 0, 53, GRAFITE, 10, { camada: 2, contorno: 0.42 })
    c.bloco(caixa(40, -m - 1, 45, m + 1, 2), 0, 53, PLASTICO, 12, { camada: 2, contorno: 0.42 })
    c.bloco(caixa(45, -m + 4, 48.4, m - 4, 2), 4, 48, [0xd2, 0xd8, 0xd2], 14, { camada: 2, bisel: 1.6, contorno: 0.4 })
  }),
} as const satisfies VersoesDesenhadas
