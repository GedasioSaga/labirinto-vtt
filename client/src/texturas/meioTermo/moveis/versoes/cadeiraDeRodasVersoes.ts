/** As versões da CADEIRA DE RODAS (28/12/2026): a 1ª, vazia, é o desenho de `../cadeiraDeRodas.ts`. */
import type { Rgb } from '../../../ruido'
import { amassado, naPegada, porBolsa, porTubo, SORO } from '../apoioDaCasaEDoHospital'
import { ACO, ARAME, naRepeticao, tinta } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { ASSENTO_DA_CADEIRA, porCadeira } from '../cadeiraDeRodas'
import { capsula, elipse, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const LA: Rgb = [0xb4, 0x74, 0x62]

export const versoesDaCadeiraDeRodas = {
  // A manta xadrez largada no assento, caindo na frente.
  comManta: naPegada(0.7, 1, (o, a, b) => {
    porCadeira(o, a, b)
    const manta = mancha([[-10.4, -6], [0, -8.4], [10.6, -5], [11, 6], [9, 17], [1, 19.6], [-7, 16.6], [-11.4, 8]] as readonly Ponto[])
    o.bloco(manta, 20, ASSENTO_DA_CADEIRA + 4, LA, 40, {
      camada: 3, bisel: 2.4, contorno: 0.36,
      pincel: (x, y, s, z, topo) => {
        if (naRepeticao(x + 1, 7) < 1.6) tinta(s, [0xdc, 0xc8, 0xa4])
        if (naRepeticao(y + 1, 7) < 1.6) tinta(s, naRepeticao(x + 1, 7) < 1.6 ? [0xee, 0xe2, 0xc8] : [0xcc, 0xa8, 0x88])
        amassado(0.16)(x, y, s, z, topo)
      },
    })
  }),
  // O mastro preso atrás, com a bolsa pendurada por cima do ombro.
  comSoro: naPegada(0.7, 1, (o, a, b) => {
    porCadeira(o, a, b)
    o.sombra(elipse(9, -8, 5, 6), 70, 0.16, true)
    o.bloco(elipse(9.6, -17, 1.4, 1.4), 20, 74, ARAME, 40, { camada: 4 })
    o.bloco(capsula(4.6, -17, 13, -17, 1), 74, 76, ACO, 41, { camada: 5, contorno: 0.4 })
    porTubo(o, [[8, 0], [5, 3], [-2, 1], [-9, 4]], 56, 42, undefined, 5)
    porBolsa(o, 8, -16, 72, SORO, 44)
  }),
} as const satisfies VersoesDesenhadas
