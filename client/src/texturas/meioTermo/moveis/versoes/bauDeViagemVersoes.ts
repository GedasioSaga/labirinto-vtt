/** Os outros BAÚS DE VIAGEM: o aberto, com a roupa, o livro e o cachecol à vista, e o que leva duas maletas em cima. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { porMacio } from '../apoioDoLaboratorioEDaObra'
import { COURO_AZUL, COURO_PARDO, LATAO, porCantoneiras, porLivro } from '../apoioDaTransmissao'
import { ALTO_DO_BAU, montarBauComMaletas, porCaixaDoBau } from '../bauDeViagem'
import { caixa } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDoBauDeViagem = {
  aberto: naPegada(1.2, 1, (o, a, b, c) => {
    const meia = 19.6
    const q = o.em(0, b - meia)
    porCaixaDoBau(q, a, meia, ALTO_DO_BAU - 4, c.m.madeira)
    const z = ALTO_DO_BAU - 4
    // O forro, a roupa dobrada e o livro.
    q.chapa(caixa(-a + 5, -meia + 4.4, a - 5, meia - 5, 1), z + 0.2, [0x7c, 0x68, 0x5c], 20, { camada: 2, contorno: 0.4 })
    porMacio(q, caixa(-a + 7, -meia + 6.4, -3, meia - 7, 2), [z, z + 3], [0xd8, 0xd0, 0xbe], 22, { encolhe: 0.8, camada: 3, pincel: (_x, y, s) => { s[3] += Math.sin(y * 0.9) * 0.05 } })
    porMacio(q, caixa(0, -meia + 6.4, a - 8, -1, 2), [z, z + 3], COURO_AZUL, 24, { encolhe: 0.8, camada: 3, pincel: (x, _y, s) => { s[3] += Math.sin(x * 0.8) * 0.05 } })
    porLivro(q, 12.6, 6.4, [8, 4.6], 0.1, z + 0.4, [0x9c, 0x60, 0x50], 26, 4)
    // A tampa virada para trás, com o forro e as cantoneiras.
    const topo = -b + 1.4
    o.bloco(caixa(-a + 2, topo, a - 2, topo + 15.4, 2), z, z + 12, c.m.madeira, 30, { camada: 5, bisel: 1.8, contorno: 0.46 })
    o.chapa(caixa(-a + 5, topo + 3, a - 5, topo + 13, 1), z + 12.2, [0x8a, 0x74, 0x64], 32, { camada: 5, contorno: 0.34, pincel: (x, y, s) => { if (Math.abs(x + (y - topo - 8) * 0.4) < 1.4) s[3] += 0.14 } })
    o.chapa(caixa(-a + 9, topo + 7, -a + 22, topo + 11.6, 0.6), z + 12.4, COURO_PARDO, 34, { camada: 5, contorno: 0.3 })
    porCantoneiras(o.em(0, topo + 7.7), a - 2.4, 7.5, z + 12.5, 36, 5, LATAO, 6)
  }),
  comMaletas: montarBauComMaletas,
} as const satisfies VersoesDesenhadas
