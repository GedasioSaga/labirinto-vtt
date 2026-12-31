/** As outras ANTENAS GIRATÓRIAS: a pequena, de tripé, que também gira, a enferrujada, parada e com dois rombos no prato, e a Colossal, em cima da casa de máquinas (`../basePorFora/antenas.ts`). */
import { montarAntenaPequena, porBaseDaAntena, porPrato } from '../antenaGiratoria'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Pincel } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { dentro, enferrujado, puxar } from '../apoioDaTransmissao'
import { antenaColossal } from '../basePorFora/antenas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const ferrugem = enferrujado(0.9, 6)
/** A ferrugem do prato, com os rombos por onde se vê a base. */
const comRombos: Pincel = (x, y, s, z, topo) => {
  ferrugem(x, y, s, z, topo)
  const rombo = Math.min(Math.hypot(x - 20, y + 36) - 11, Math.hypot(x + 16, y - 30) - 8) + ruido(x * 0.3, y * 0.3) * 9
  if (topo) puxar(s, GRAFITE, dentro(rombo))
}

export const versoesDaAntenaGiratoria = {
  pequena: montarAntenaPequena,
  enferrujada: naPegada(3, 3, (o) => {
    porBaseDaAntena(o, enferrujado(0.7, 2))
    porPrato(o.em(0, 0, 0.7), 34, { pincel: comRombos })
  }),
  colossal: antenaColossal.inteira,
} as const satisfies VersoesDesenhadas
