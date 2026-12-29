/**
 * ANDAIME visto de cima (lote M10 da Cidade viva, 28/12/2026): os quadros de tubo de aço em fila, com as pranchas no piso, o
 * guarda-corpo dos dois lados e a escada de cada quadro. Como lê de longe: três pranchas compridas dentro de uma armação de canos.
 *
 * ESTICA: um quadro novo a cada duas casas, sempre do mesmo tamanho; o vão entre eles nunca passa disso. Material: nenhum. Sem as
 * pranchas e desmontado moram em `versoes/andaimeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { ACO, embalagem, tinta, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { CIMENTO, MADEIRA_DE_OBRA, porCano, porCanoDeVies, veio } from './apoioDoLaboratorioEDaObra'
import { anel, caixa, elipse } from './formas'

const VAO = 112
export const PISO = 50
const GUARDA = 76

/** Onde cada quadro fica, na meia pegada `a`: um a cada duas casas, no máximo. */
export function quadrosDoAndaime(a: number): number[] {
  const vaos = Math.max(1, Math.ceil((2 * a - 1) / VAO))
  return Array.from({ length: vaos + 1 }, (_, i) => -a + 3 + (i * (2 * a - 6)) / vaos)
}

/** A armação: os postes com a sapata, os degraus de cada quadro, as travessas compridas e o cano de viés. */
export function porArmacao(o: Obra, a: number, b: number): void {
  const quadros = quadrosDoAndaime(a)
  const y = b - 3
  o.sombra(caixa(-a + 3, -y - 1, a - 3, -y + 1, 0.6), GUARDA, 0.16, true)
  o.sombra(caixa(-a + 3, y - 1, a - 3, y + 1, 0.6), GUARDA, 0.16, true)
  for (const [i, x] of quadros.entries()) {
    for (const lado of [-y, y]) {
      o.sombra(elipse(x, lado, 1.6, 1.6), GUARDA, 0.2)
      o.bloco(caixa(x - 3, lado - 3, x + 3, lado + 3, 0.6), 0, 1.4, GRAFITE, 1 + i, { camada: 0 })
      o.bloco(elipse(x, lado, 1.8, 1.8), 1.4, GUARDA + 4, ACO, 2 + i, { camada: 4, contorno: 0.42 })
      o.bloco(elipse(x, lado, 2.7, 2.7), PISO - 4, PISO - 1, GRAFITE, 3 + i, { camada: 4 })
    }
    for (const z of [13, 26, 38]) porCano(o, [x, -y], [x, y], z, 6 + i, { r: 1.1, camada: 1 })
    porCano(o, [x, -y], [x, y], PISO - 2, 8 + i, { camada: 2 })
    porCano(o, [x, -y], [x, y], GUARDA, 9 + i, { camada: 5 })
  }
  for (const lado of [-y, y]) {
    porCano(o, [-a + 3, lado], [a - 3, lado], PISO - 2, 20, { camada: 2 })
    porCano(o, [-a + 3, lado], [a - 3, lado], 63, 22, { r: 1.1, camada: 4 })
    porCano(o, [-a + 3, lado], [a - 3, lado], GUARDA, 24, { camada: 5 })
    for (const [i, x] of quadros.slice(1).entries()) porCanoDeVies(o, lado, i % 2 === 0 ? [quadros[i], 4] : [x, 4], i % 2 === 0 ? [x, PISO - 4] : [quadros[i], PISO - 4], 26 + i, lado < 0 ? 1 : 3)
  }
}

/** Uma prancha de madeira, com a cinta de ferro nas duas pontas. */
export function porPrancha(o: Obra, x0: number, x1: number, y: number, meia: number, z: number, n: number, camada = 3): void {
  const desenho = veio(n)
  o.bloco(caixa(x0, y - meia, x1, y + meia, 0.8), z, z + 2.6, MADEIRA_DE_OBRA, n, {
    camada, bisel: 0.8, contorno: 0.36,
    pincel: (px, py, s, pz, topo) => { desenho(px, py - y, s, pz, topo); s[3] += ((n % 3) - 1) * 0.05; if (topo && Math.min(px - x0, x1 - px) < 3.4 && Math.min(px - x0, x1 - px) > 1.4) tinta(s, [0x9a, 0x9e, 0xa0]) },
  })
}

/** O balde de massa, com a alça. */
export function porBalde(o: Obra, x: number, y: number, z: number, cheio: Rgb, n: number, camada = 4): void {
  for (const [i, r] of [4, 4.4, 4.8, 5.2].entries()) o.bloco(elipse(x, y, r, r), z + i * 2, z + i * 2 + 2, embalagem(2), n + i, { camada, contorno: i === 3 ? 0.42 : 0.08 })
  o.chapa(elipse(x, y, 4, 4), z + 8.3, cheio, n + 5, { camada, contorno: 0.36 })
  o.bloco(anel(x, y + 1, 5.6, 5, 4.9, 4.3), z + 8, z + 9, ACO, n + 6, { camada, contorno: 0.36 })
}

export const montarAndaime = naPegada(2, 1, (o, a, b) => {
  porArmacao(o, a, b)
  const quadros = quadrosDoAndaime(a)
  for (const [i, x] of quadros.slice(1).entries()) {
    for (const [fila, y] of [-14, 0, 14].entries()) porPrancha(o, quadros[i] + 0.6, x - 0.6, y, 6.6, PISO, 40 + i * 3 + fila)
  }
  porBalde(o, quadros[1] - 16, -4, PISO + 2.6, CIMENTO, 60)
})
