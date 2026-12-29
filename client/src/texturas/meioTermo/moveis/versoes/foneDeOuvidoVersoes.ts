/** O outro FONE DE OUVIDO: largado na mesa, deitado, com o fio enrolado do lado. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { GRAFITE } from '../apoioDaDelegacia'
import { cadeia, elipse, uniao, type Ponto } from '../formas'
import { porConcha } from '../foneDeOuvido'
import type { VersoesDesenhadas } from '.'

const FIO: readonly Ponto[] = [[5, 8.4], [10, 10.6], [11.4, 6], [7.6, 4.6], [5.6, 8], [9, 11.6], [12, 10.2]]

export const versoesDoFoneDeOuvido = {
  naMesa: naPegada(0.5, 0.5, (o) => {
    o.sombra(uniao(elipse(-6.4, 6.4, 5, 5), elipse(8, 1, 5, 5)), 4)
    o.chapa(cadeia(FIO, 0.8), 0.6, GRAFITE, 1, { camada: 1, contorno: 0.2 })
    o.bloco(cadeia([[-8.6, 4], [-11, -3.4], [-7.4, -9.4], [-0.6, -11.2], [6, -8.4], [9.2, -2.6]], 1.6), 1, 4, GRAFITE, 3, { camada: 2, contorno: 0.42 })
    porConcha(o, -6.8, 6.4, 0, 0.4, 6, [5.2, 5.6])
    porConcha(o, 8, 1.2, 0, 1.1, 10, [5.2, 5.6])
  }),
} as const satisfies VersoesDesenhadas
