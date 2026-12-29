/** As versões do SOFÁ MODERNO (28/12/2026): a 1ª, de três lugares, é o desenho de `../sofaModerno.ts`. */
import type { Rgb } from '../../../ruido'
import { amassado, naPegada, porAlmofada } from '../apoioDaCasaEDoHospital'
import { naRepeticao, tinta } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { caixa, capsula, type Ponto } from '../formas'
import { ASSENTO_DO_SOFA, clarinho, porAlmofadinha, porSofaModerno } from '../sofaModerno'
import type { VersoesDesenhadas } from '.'

const ESPUMA: Rgb = [0xd8, 0xc0, 0x86]
const MANTA: Rgb = [0xc4, 0x9a, 0x6a]

export const versoesDoSofaModerno = {
  doisLugares: naPegada(1.6, 0.9, (o, a, b, c) => {
    porSofaModerno(o, a, b, c.m.estofado, 2)
    porAlmofadinha(o, -a + 17, -b + 21, 0.36, [0xc6, 0x96, 0x5e], 50)
  }),
  // A manta de lã jogada no canto, por cima do encosto e do assento, com a franja.
  comManta: naPegada(2, 0.9, (o, a, b, c) => {
    porSofaModerno(o, a, b, c.m.estofado, 3)
    porAlmofadinha(o, -a + 17, -b + 21, 0.4, clarinho(c.m.estofado), 50)
    const manta = o.em(a - 27, 0, 0.06)
    const rugas = amassado(0.12)
    const listras = (y: number, s: Float32Array): void => { const v = naRepeticao(y, 11); if (v < 2) tinta(s, [0xe2, 0xd2, 0xb0]); else if (v < 3) tinta(s, [0x9c, 0x66, 0x4a]) }
    manta.bloco(caixa(-11, -b + 1.6, 11, -b + 18, 2), 40, 46, MANTA, 60, { camada: 5, bisel: 1.8, contorno: 0.36, pincel: (x, y, s, z, topo) => { listras(y, s); rugas(x, y, s, z, topo) } })
    manta.bloco(caixa(-11.6, -b + 17, 11.6, b - 6, 2), 21, ASSENTO_DO_SOFA + 2.4, MANTA, 62, { camada: 5, bisel: 1.6, contorno: 0.36, pincel: (x, y, s, z, topo) => { listras(y, s); rugas(x, y, s, z, topo) } })
    for (let i = 0; i < 9; i += 1) manta.chapa(capsula(-10.6 + i * 2.65, b - 6.4, -10.8 + i * 2.7, b - 3.2, 0.6), ASSENTO_DO_SOFA + 1.6, [0xe2, 0xd2, 0xb0], 64, { camada: 5 })
  }),
  // Rasgado: a espuma saindo do assento, uma almofada arrancada e o encosto cortado.
  rasgado: naPegada(2, 0.9, (o, a, b, c) => {
    const [, meio, direita] = porSofaModerno(o, a, b, c.m.estofado, 3, 1)
    if (meio === undefined || direita === undefined) return
    o.chapa(caixa(meio.x - meio.meia, -b + 15, meio.x + meio.meia, b - 2.6, 1), 13.6, [0x6c, 0x60, 0x54], 40, { camada: 2, contorno: 0.4, pincel: (_x, y, s) => { if (naRepeticao(y, 5) < 1.4) tinta(s, [0x8e, 0x92, 0x92]) } })
    porAlmofada(o.em(meio.x - 3, 7, 0.32), caixa(-meio.meia, -10, meio.meia, 11, 4), 18, 29, c.m.estofado, 42, { camada: 5, pincel: amassado(0.08) })
    const corte = (pontos: readonly Ponto[], z: number, n: number): void => {
      o.chapa(mancha(pontos), z, ESPUMA, n, { camada: 6, bisel: 1.4, contorno: 0.4, pincel: amassado(0.24) })
    }
    corte([[direita.x - 9, 2], [direita.x - 1, -1], [direita.x + 9, 5], [direita.x + 7, 9], [direita.x - 2, 6], [direita.x - 8, 8]], ASSENTO_DO_SOFA + 0.6, 50)
    corte([[-a + 20, -b + 9], [-a + 30, -b + 8], [-a + 36, -b + 12], [-a + 28, -b + 13]], 44, 52)
    corte([[meio.x + 2, 4], [meio.x + 10, 8], [meio.x + 6, 11]], 30, 54)
  }),
} as const satisfies VersoesDesenhadas
