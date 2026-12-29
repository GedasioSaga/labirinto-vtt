/** As versões do BIOMBO HOSPITALAR (28/12/2026): a 1ª, de três folhas, é o desenho de `../biomboHospitalar.ts`. */
import { naPegada, SANGUE } from '../apoioDaCasaEDoHospital'
import { ACO, tinta, type Pincel } from '../apoioDaLoja'
import { porFolhas, ZIGUEZAGUE } from '../biomboHospitalar'
import { capsula, elipse } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

/** O respingo na folha do meio, com o escorrido, e um pouco na da direita. */
const respingo = (folha: number): Pincel => (x, _y, s, z, topo) => {
  if (folha === 0) return
  const [mx, mz, r] = folha === 1 ? [3, 46, 9] : [-9, 38, 4]
  const beira = r + 2.6 * ruido(x * 0.5 + folha * 9, z * 0.5)
  const escorre = z < mz && z > mz - 26 + Math.abs(x - mx) * 3 && Math.abs(Math.sin(x * 1.1)) > 0.8 && Math.abs(x - mx) < r * 0.8
  const gotas = folha === 1 && Math.hypot(x - mx, z - mz) < r * 1.9 && ruido(x * 0.9, z * 0.9) > 0.5
  if (topo ? Math.abs(x - mx) < r * 0.6 : Math.hypot(x - mx, z - mz) < beira || escorre || gotas) tinta(s, SANGUE)
}

export const versoesDoBiomboHospitalar = {
  // Uma folha só, com os dois pés atravessados.
  umaFolha: naPegada(0.9, 0.5, (o, a, _b, c) => {
    for (const x of [-a + 4, a - 4]) o.bloco(capsula(x, -10, x, 10, 1.4), 2, 4.4, ACO, 30)
    porFolhas(o, [[-a + 4, 0], [a - 4, 0]], c.m.pano)
  }),
  manchado: naPegada(2, 0.5, (o, _a, _b, c) => {
    for (const [i, [x, y, r]] of ([[2, 9, 2.6], [8, 11.4, 1.5], [-4, 11, 1.2], [12, 7.4, 1]] as const).entries()) o.chapa(elipse(x, y, r * 1.3, r), 0.3, SANGUE, 40 + i, { camada: 1, contorno: 0.16 })
    porFolhas(o, ZIGUEZAGUE, c.m.pano, respingo)
  }),
} as const satisfies VersoesDesenhadas
