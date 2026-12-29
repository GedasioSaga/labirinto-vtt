/** As versões do LAVA-OLHOS (28/12/2026): a 1ª, de pedestal, é o desenho de `../lavaOlhos.ts`. */
import { ESMALTE, naPegada, porGota } from '../apoioDaCasaEDoHospital'
import { ACO, tinta } from '../apoioDaLoja'
import { porCano } from '../apoioDoLaboratorioEDaObra'
import { ALTO_DA_CUBA, porCubaDeOlhos, VERDE_DE_EMERGENCIA } from '../lavaOlhos'
import { anel, caixa, elipse } from '../formas'
import { alturas } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const ALTO_DA_DUCHA = 92

export const versoesDoLavaOlhos = {
  // O conjunto inteiro: o cano alto atrás, a ducha larga e a argola de puxar, com a cuba na frente.
  comChuveiro: naPegada(0.9, 0.9, (o, _a, b) => {
    o.sombra(elipse(0, -b + 12, 9, 9), 3)
    o.bloco(elipse(-13, -b + 9, 7.4, 7.4), 0, 3, VERDE_DE_EMERGENCIA, 1, { bisel: 1.6, contorno: 0.42 })
    o.bloco(elipse(-13, -b + 9, 2.1, 2.1), 3, ALTO_DA_DUCHA, VERDE_DE_EMERGENCIA, 2, { contorno: 0.36 })
    o.em(-7, 8).sombra(elipse(0, 0, 3, 3), ALTO_DA_CUBA, 0.16)
    o.bloco(caixa(-15, -b + 9, -11, 9, 1.4), 24, 27, ACO, 4, { contorno: 0.4 })
    porCubaDeOlhos(o.em(-7, 10.6), 10)
    porCano(o, [-13, -b + 9], [8, -b + 13], ALTO_DA_DUCHA, 30, { r: 1.8, cor: VERDE_DE_EMERGENCIA, camada: 6 })
    // A ducha, com os furos: ela fica do lado, sem tapar a cuba.
    o.sombra(elipse(12, -b + 14, 9, 9), ALTO_DA_DUCHA * 0.5, 0.16, true)
    o.bloco(elipse(12, -b + 14, 10, 10), ALTO_DA_DUCHA - 7, ALTO_DA_DUCHA - 4, ACO, 32, { camada: 7, bisel: 2.4, contorno: 0.44 })
    o.bloco(elipse(12, -b + 14, 4, 4), ALTO_DA_DUCHA - 4, ALTO_DA_DUCHA, VERDE_DE_EMERGENCIA, 33, { camada: 8, bisel: 1.4, contorno: 0.42 })
    o.chapa(anel(12, -b + 14, 7.6, 7.6, 7, 7), ALTO_DA_DUCHA - 3.7, [0x7c, 0x84, 0x88], 34, { camada: 7, contorno: 0.1 })
    // A haste e a argola de puxar.
    o.bloco(anel(20.6, -1, 3.6, 3.6, 2.4, 2.4), 52, 53.6, VERDE_DE_EMERGENCIA, 36, { camada: 8, contorno: 0.44 })
    for (const z of alturas(53, 86, 0.8)) o.chapa(elipse(19 + (86 - z) * 0.048, -9 + (86 - z) * 0.14, 0.8, 0.8), z, ACO, 38, { camada: 7, bisel: 0, contorno: 0.1 })
  }),
  // A placa de aço presa na parede, com a cuba saindo dela.
  naParede: naPegada(0.6, 0.6, (o, a, b) => {
    o.bloco(caixa(-a + 2, -b + 0.6, a - 2, -b + 4, 1), 24, 74, ESMALTE, 1, { camada: 1, contorno: 0.42, pincel: (x, _y, s, z, topo) => { if (!topo && Math.abs(Math.max(Math.abs(x) - 11.6, Math.abs(z - 60) - 9.4)) < 0.8) tinta(s, VERDE_DE_EMERGENCIA) } })
    porCubaDeOlhos(o.em(0, 1.4), 10)
    porGota(o, 0, 8.6, ALTO_DA_CUBA - 0.4, 30, 2.3, 3)
  }),
} as const satisfies VersoesDesenhadas
