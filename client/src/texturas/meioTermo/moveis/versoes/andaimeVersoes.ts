/** As versões do ANDAIME (28/12/2026): a 1ª, com pranchas, é o desenho de `../andaime.ts`. */
import { porArmacao, porPrancha } from '../andaime'
import { naPegada } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { porCano } from '../apoioDoLaboratorioEDaObra'
import { GRAFITE } from '../apoioDaDelegacia'
import { caixa, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

/** Um quadro deitado no chão: os dois montantes, as travessas e as sapatas. */
function porQuadroDeitado(o: Obra, z: number, n: number): void {
  o.sombra(caixa(-37, -16, 37, 16, 1), z + 2, 0.14)
  for (const y of [-15, 15]) {
    porCano(o, [-37, y], [37, y], z, n, { r: 1.6 })
    o.bloco(elipse(-37, y, 2.6, 2.6), z - 1.6, z + 2, GRAFITE, n + 1, { camada: 3 })
  }
  for (const x of [-30, -14, 2, 18, 33]) porCano(o, [x, -15], [x, 15], z, n + 2, { r: 1.2 })
}

export const versoesDoAndaime = {
  semPranchas: naPegada(2, 1, (o, a, b) => porArmacao(o, a, b)),
  // Tudo no chão, esperando a montagem: dois quadros um sobre o outro, os canos soltos e as pranchas empilhadas.
  desmontado: naPegada(2, 1, (o) => {
    porQuadroDeitado(o.em(-13, -4, 0.06), 2, 10)
    porQuadroDeitado(o.em(-10, -1, -0.12), 5.4, 20)
    for (const [i, z] of [0, 2.8, 5.6].entries()) porPrancha(o.em(22, 16, 0.05 - i * 0.05), -31, 31, 0, 6.4, z, 40 + i, 4)
    for (const [i, y] of [-22, -18.4].entries()) porCano(o.em(20, y, 0.03 - i * 0.07), [-34, 0], [34, 0], 1.4, 50 + i, { r: 1.4 })
  }),
} as const satisfies VersoesDesenhadas
