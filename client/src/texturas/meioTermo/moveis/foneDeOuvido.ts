/**
 * FONE DE OUVIDO visto de cima (29/12/2026): pendurado no gancho de latão, com o arco por cima e as duas conchas acolchoadas dos lados. O
 * largado na mesa mora em `versoes/foneDeOuvidoVersoes.ts`.
 *
 * Mora em cima da mesa. Material: nenhum.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import type { Obra } from './apoioDaLoja'
import { aro, COURO_AZUL, LATAO, porHaste } from './apoioDaTransmissao'
import { cadeia, elipse, elipseGirada, type Ponto } from './formas'

/** Uma concha do fone: a almofada de couro e a tampa de latão com o aro. */
export function porConcha(o: Obra, x: number, y: number, z: number, ang: number, n: number, [rx, ry]: Ponto = [4.2, 6]): void {
  o.bloco(elipseGirada(x, y, rx, ry, ang), z, z + 5, COURO_AZUL, n, { camada: 3, bisel: 2, contorno: 0.44 })
  o.bloco(elipseGirada(x, y, rx * 0.66, ry * 0.66, ang), z + 5, z + 6.4, LATAO, n + 1, { camada: 4, bisel: 1, contorno: 0.4 })
}

export const montarFoneDeOuvido = naPegada(0.5, 0.5, (o) => {
  o.sombra(elipse(0, 1, 7, 7), 12)
  o.bloco(elipse(0, 1, 7, 7), 0, 2.4, LATAO, 1, { bisel: 1.6, contorno: 0.42 })
  o.chapa(aro(0, 1, 4.6, 0.8), 2.6, [0x9a, 0x7a, 0x4c], 2, { camada: 1, contorno: 0 })
  porHaste(o, [0, -8.6], [0, 5], 1.3, 13, 3, LATAO, 2)
  o.chapa(cadeia([[8.6, 4], [11.4, 8.6], [8, 11.8], [2, 11]], 0.75), 1, GRAFITE, 5, { camada: 1, contorno: 0.2 })
  o.bloco(cadeia([[-9, 0], [-7.6, -5.4], [-3, -8], [3, -8], [7.6, -5.4], [9, 0]], 1.5), 14, 17, GRAFITE, 7, { camada: 4, contorno: 0.42 })
  porConcha(o, -9, 1.6, 8, 0, 10)
  porConcha(o, 9, 1.6, 8, 0, 14)
})
