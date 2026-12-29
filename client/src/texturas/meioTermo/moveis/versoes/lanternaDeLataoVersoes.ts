/** As outras LANTERNAS DE LATÃO: a pendurada no teto por um gancho e a quebrada, torta no braço e sem metade do vidro. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { VIDRARIA } from '../apoioDoLaboratorioEDaObra'
import { aro, LATAO_BACO, LATAO_FUNDO, porLanterna } from '../apoioDaTransmissao'
import { elipse, poligono } from '../formas'
import { LANTERNA_NA_PAREDE, LANTERNA_PENDURADA, porBracoDaLanterna } from '../lanternaDeLatao'
import type { VersoesDesenhadas } from '.'

export const versoesDaLanternaDeLatao = {
  pendurada: naPegada(0.5, 0.6, (o) => {
    const { x, y, raio, z } = LANTERNA_PENDURADA
    o.sombra(elipse(x, y, raio, raio), 40, 0.2, true)
    porLanterna(o, x, y, raio, z, 10, { camada: 4 })
    o.bloco(aro(x, y, 5, 1.5), z + 9, z + 11, LATAO_FUNDO, 20, { camada: 5, contorno: 0.44 })
  }),
  quebrada: naPegada(0.5, 0.6, (o) => {
    const { y, raio, z } = LANTERNA_NA_PAREDE
    o.sombra(elipse(1.6, y, raio, raio), 24, 0.2, true)
    porBracoDaLanterna(o)
    porLanterna(o.em(1.6, y + 0.6, 0.3), 0, 0, raio - 0.6, z, 10, { camada: 4, vidro: [0x72, 0x6c, 0x5e], metal: LATAO_BACO })
    for (const [i, [cx, cy]] of ([[-9, 13], [6, 14.4], [11, 9.6], [-11.4, 5]] as const).entries()) o.chapa(poligono([[cx - 1.8, cy + 0.6], [cx + 0.4, cy - 1.8], [cx + 1.8, cy + 1.2]]), 0.6, VIDRARIA, 30 + i, { camada: 1, contorno: 0.38 })
  }),
} as const satisfies VersoesDesenhadas
