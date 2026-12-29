/** O outro LUSTRE DE LANTERNAS: o caído, com a corrente no chão, três lanternas apagadas e os cacos em volta. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { VIDRARIA } from '../apoioDoLaboratorioEDaObra'
import { aro, LATAO_FUNDO } from '../apoioDaTransmissao'
import { elipse, poligono } from '../formas'
import { porLustre } from '../lustreDeLanternas'
import type { VersoesDesenhadas } from '.'

const CACOS = [[-20, 34, 3], [-8, 45, 2.2], [31, 27, 2.6], [15, 13, 2], [-46, 10, 2.4], [6, 30, 1.8], [44, -26, 2]] as const

export const versoesDoLustreDeLanternas = {
  caido: naPegada(2, 2, (o) => {
    const q = o.em(0, 0, 0.34)
    q.sombra(elipse(0, 0, 46, 46), 5, 0.2)
    // A corrente partida, elo por elo.
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10
      o.bloco(aro(6 + t * 34, -4 - Math.sin(t * 3.4) * 30, 3, 1.1), 12 - t * 10, 14 - t * 10, LATAO_FUNDO, 80 + i, { camada: i < 3 ? 8 : 2, contorno: 0.42 })
    }
    porLustre(q, { z: 1, inteiras: [1, 4] })
    for (const [i, [x, y, r]] of CACOS.entries()) o.chapa(poligono([[x - r, y + r * 0.4], [x + r * 0.2, y - r], [x + r, y + r * 0.7]]), 0.6, VIDRARIA, 100 + i, { camada: 9, contorno: 0.36 })
  }),
} as const satisfies VersoesDesenhadas
