/** As outras ESTANTES DE ROLOS: a pela metade e a revirada, com os mapas no chão na frente dela. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { PAPEL_BRANCO } from '../apoioDaDelegacia'
import { MAPA_ANTIGO, MAPA_DOS_MARES, PAPEL_VELHO, pintarMapa, porRoloDePapel } from '../apoioDaTransmissao'
import { montarEstantePelaMetade, porEstanteDeRolos } from '../estanteDeRolos'
import { poligono } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDaEstanteDeRolos = {
  pelaMetade: montarEstantePelaMetade,
  revirada: naPegada(1.6, 1.1, (o, a, b, c) => {
    porEstanteDeRolos(o.em(0, -b + 14), a, 14, c.m.madeira, 0.25)
    const folha = poligono([[-32, 3], [-8, 0], [-4, 21], [-29, 25]])
    o.sombra(folha, 1)
    o.chapa(folha, 0.8, MAPA_ANTIGO.mar, 60, { camada: 5, contorno: 0.36, pincel: pintarMapa({ ...MAPA_ANTIGO, rosa: [-24, 18, 4] }) })
    const outra = poligono([[8, 14], [27, 9], [32, 24], [12, 28]])
    o.chapa(outra, 1, MAPA_DOS_MARES.mar, 62, { camada: 5, contorno: 0.36, pincel: pintarMapa({ ...MAPA_DOS_MARES, rosa: [26, 19, 4] }) })
    for (const [i, [x, y, ang]] of ([[9, 5, 0.3], [-10, 24, -0.2], [34, 8, 1.2], [-37, 9, 1.8]] as const).entries()) porRoloDePapel(o, x, y, ang, 9.4, 3, 0.4, i % 2 === 0 ? PAPEL_BRANCO : PAPEL_VELHO, 66 + i, null, 6)
  }),
} as const satisfies VersoesDesenhadas
