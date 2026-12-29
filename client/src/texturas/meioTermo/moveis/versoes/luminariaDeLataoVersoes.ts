/** As outras LUMINÁRIAS DE LATÃO: a de braço articulado e a tombada, com a lâmpada quebrada. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { LATAO, LATAO_FUNDO, porHaste } from '../apoioDaTransmissao'
import { elipse, elipseGirada, poligono } from '../formas'
import { CUPULA_DO_BRACO, porCupula, porPeDaLuminaria } from '../luminariaDeLatao'
import type { VersoesDesenhadas } from '.'

export const versoesDaLuminariaDeLatao = {
  deBraco: naPegada(0.5, 0.5, (o) => {
    porPeDaLuminaria(o, -5.4, 5.6, 1)
    o.sombra(elipse(CUPULA_DO_BRACO.x, CUPULA_DO_BRACO.y, 6.4, 6.4), 18, 0.2, true)
    o.bloco(elipse(-5.4, 4.6, 1.6, 1.6), 2.6, 12, LATAO_FUNDO, 3, { camada: 3, contorno: 0.42 })
    porHaste(o, [-5.4, 5.4], [-9.6, -4.4], 1, 12, 4, LATAO, 3)
    porHaste(o, [-9.6, -4.4], [3, -5], 1, 18, 5, LATAO, 4)
    o.bloco(elipse(-9.6, -4.4, 1.9, 1.9), 13, 20, LATAO_FUNDO, 6, { camada: 4, contorno: 0.42 })
    porCupula(o, CUPULA_DO_BRACO, 10)
  }),
  tombada: naPegada(0.5, 0.5, (o) => {
    o.sombra(elipse(3, -2, 9, 8), 6)
    o.bloco(elipseGirada(-8.4, 7, 3.2, 6.4, -0.7), 0, 7, LATAO, 1, { bisel: 1.6, contorno: 0.44 })
    porHaste(o, [-7, 5.4], [0, 0], 1.2, 4, 3, LATAO_FUNDO, 2)
    o.bloco(poligono([[-2.6, 3.4], [2, -4], [12.4, -6], [6, 8.6]]), 0, 7, LATAO, 5, { camada: 3, bisel: 2.2, contorno: 0.44, pincel: (x, y, s) => { s[3] += 0.12 - Math.abs(x * 0.3 - y * 0.6 - 0.6) * 0.03 } })
    o.chapa(elipseGirada(9.2, 1.2, 3, 7.8, 0.42), 7.2, [0x74, 0x5e, 0x42], 7, { camada: 4, contorno: 0.42 })
    for (const [i, [x, y]] of ([[10.6, 9.6], [6.4, 11.4], [12, -9.4]] as const).entries()) o.chapa(poligono([[x - 1.4, y], [x + 0.6, y - 1.6], [x + 1.4, y + 1]]), 0.6, [0xda, 0xe0, 0xd8], 10 + i, { camada: 4, contorno: 0.34 })
  }),
} as const satisfies VersoesDesenhadas
