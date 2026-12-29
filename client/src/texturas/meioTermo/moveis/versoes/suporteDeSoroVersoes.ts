/** As versões do SUPORTE DE SORO (28/12/2026): a 1ª, com a bolsa, é o desenho de `../suporteDeSoro.ts`. */
import { BORRACHA, naPegada, porBolsa, porTubo, SANGUE, SORO } from '../apoioDaCasaEDoHospital'
import { ACO, ARAME } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { capsula, elipse, type Ponto } from '../formas'
import { comBolsa, porMastro } from '../suporteDeSoro'
import type { VersoesDesenhadas } from '.'

export const versoesDoSuporteDeSoro = {
  comSangue: comBolsa(SANGUE, [0x9c, 0x5c, 0x54]),
  vazio: naPegada(0.5, 0.5, porMastro),
  // Caído: a estrela de lado, o mastro no chão e a bolsa estourada na poça.
  tombado: naPegada(1.5, 0.5, (o, a) => {
    const pe = -a + 7
    o.sombra(capsula(pe, 0, a - 8, 1, 1.4), 7)
    o.sombra(capsula(pe, -11, pe, 11, 2.4), 18)
    o.chapa(mancha([[12, 2], [20, -7], [32, -8], [40, -1], [36, 9], [24, 11], [14, 9]] as readonly Ponto[]), 0.3, SORO, 1, { camada: 1, alfa: 0.6, bisel: 0.8, contorno: 0.22, suave: 1 })
    for (const [i, [x, y, z]] of ([[pe, -10.4, 14], [pe, 10.4, 14], [pe + 4, -6, 2], [pe + 4, 6, 2], [pe - 2, 0, 20]] as const).entries()) {
      o.bloco(capsula(pe + 2, 0, x, y, 1.3), Math.min(z, 8), Math.max(z, 8) + 2, ACO, 4 + i, { contorno: 0.36 })
      o.bloco(elipse(x, y, 2.2, 2.2), z, z + 4, BORRACHA, 9 + i)
    }
    o.bloco(capsula(pe + 2, 0, a - 9, 1, 1.4), 5, 8, ARAME, 16)
    o.bloco(capsula(a - 9, -7.4, a - 9, 9, 1.1), 4, 7, ACO, 17, { contorno: 0.4 })
    porTubo(o, [[21, 6], [12, 10], [2, 8], [-8, 11], [-18, 8]], 0.8, 20)
    porBolsa(o.em(27, 1.6, 1.1), 0, -7, 2.4, SORO, 24, 0.3)
  }),
} as const satisfies VersoesDesenhadas
