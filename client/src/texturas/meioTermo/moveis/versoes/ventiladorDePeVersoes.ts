/** As versões do VENTILADOR DE PÉ (28/12/2026): a 1ª, de pé, é o desenho de `../ventiladorDePe.ts`. */
import { naPegada, porTubo } from '../apoioDaCasaEDoHospital'
import { ACO, ARAME, BRANCO_GELO, PRETO_DE_PLASTICO } from '../apoioDaLoja'
import { caixa, capsula, elipseGirada } from '../formas'
import { porAro, porGrade } from '../ventiladorDePe'
import type { VersoesDesenhadas } from '.'

export const versoesDoVentiladorDePe = {
  // Caído de costas: o pé de lado, o cano deitado e as três pás paradas atrás da grade.
  tombado: naPegada(1.2, 0.6, (o, a) => {
    o.sombra(caixa(-a + 1.4, -9.4, -a + 5, 9.4, 1.6), 17)
    o.sombra(capsula(-a + 5, 0, 8, 1, 1.6), 8)
    o.sombra(elipseGirada(a - 16, 0, 14, 14, 0), 6)
    porTubo(o, [[-a + 6, 4], [-22, 11], [-12, 9], [-7, 14], [2, 13]], 0.6, 1, PRETO_DE_PLASTICO, 1)
    o.bloco(caixa(-a + 1.4, -9.4, -a + 4.8, 9.4, 1.6), 0, 17, BRANCO_GELO, 4, { contorno: 0.4 })
    o.bloco(capsula(-a + 5, 0, 6, 0.6, 1.5), 7, 10, ARAME, 5)
    o.bloco(caixa(1, -4.4, 11, 5.4, 2.4), 2, 9, ACO, 6)
    porGrade(o, a - 16, 0, 6, 10)
    for (const i of [0, 1, 2]) o.em(a - 16, 0, 0.5 + (i * 2 * Math.PI) / 3).chapa(elipseGirada(7, 0.8, 5.6, 3.4, 0.24), 6.4, [0xb6, 0xc8, 0xd2], 14 + i, { camada: 3, bisel: 1.4, contorno: 0.36 })
    porAro(o, a - 16, 0, 7, 20)
  }),
} as const satisfies VersoesDesenhadas
