/**
 * BICICLETÁRIO visto de cima (lote M3 da Cidade viva, 28/12/2026): os arcos de cano em U, um ao lado do outro, presos nos dois
 * trilhos do chão. Como lê de longe: quatro barras claras atravessadas em dois trilhos. Estica no comprimento: entram mais arcos.
 *
 * Material: `pintura`, os arcos. Com bicicletas e só com a roda moram em `versoes/bicicletarioVersoes.ts`; as bicicletas são as do
 * lote M8, na mesma escala.
 */
import { ACO, comObra, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { capsula, elipse, type Ponto } from './formas'
import type { MaterialDaPeca } from './motor'

export const PEGADA_DO_BICICLETARIO: Ponto = [G, 0.3 * G]
const PASSO = 28
const ALTO = 42
const VAO = 11.6

/** Os trilhos e os arcos de `-a` a `a`; devolve onde cada arco ficou. */
export function porArcos(o: Obra, pintura: MaterialDaPeca, a: number): readonly number[] {
  for (const y of [-VAO, VAO]) {
    o.sombra(capsula(-a + 2, y, a - 2, y, 1.8), 2, 0.2)
    o.bloco(capsula(-a + 2.4, y, a - 2.4, y, 2), 0, 2.4, ACO, 1)
  }
  const quantos = Math.max(1, Math.round((2 * a) / PASSO))
  const xs = Array.from({ length: quantos }, (_, i) => -a + ((i + 0.5) * 2 * a) / quantos)
  for (const [i, x] of xs.entries()) {
    for (const y of [-VAO, VAO]) {
      o.bloco(elipse(x, y, 3.4, 3.4), 2, 4, ACO, 2)
      o.bloco(elipse(x, y, 2, 2), 4, ALTO - 4, pintura, 3 + i)
    }
    o.sombra(capsula(x, -VAO, x, VAO, 1.4), ALTO, 0.22, true)
    // O alto do U: a curva sobe nas pontas e corre reta no meio.
    for (const [j, meia] of [VAO, VAO - 1, VAO - 3].entries()) o.bloco(capsula(x, -meia, x, meia, 2.1), ALTO - 4 + j * 1.4, ALTO - 2.6 + j * 1.4, pintura, 3 + i, { bisel: j === 2 ? 1.4 : 0.4, contorno: j === 0 ? 0.36 : 0.1 })
  }
  return xs
}

export const montarBicicletario: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_BICICLETARIO, (o, a) => { porArcos(o, c.m.pintura, a) })
