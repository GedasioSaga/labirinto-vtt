/**
 * SUPORTE DE SORO visto de cima (lote M5 da Cidade viva, 28/12/2026): a base de cinco pés com rodinhas, o mastro fino, a travessa
 * dos ganchos e a bolsa pendurada, virada para cima para se ver o líquido e o tubo que desce.
 *
 * Como lê de longe: a estrela de aço com a bolsa clara na frente. Material: nenhum. As outras três moram em
 * `versoes/suporteDeSoroVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, porBaseDeCinco, porBolsa, porTubo, SORO } from './apoioDaCasaEDoHospital'
import { ACO, ARAME, type Obra } from './apoioDaLoja'
import { capsula, elipse } from './formas'
import type { MontarMovel } from './contexto'

const ALTO = 66

/** O mastro com os dois ganchos no alto. */
export function porMastro(o: Obra): void {
  porBaseDeCinco(o, 11, ALTO, 1)
  o.bloco(capsula(-8.6, -1, 8.6, -1, 1.1), ALTO, ALTO + 1.6, ACO, 14, { camada: 2, contorno: 0.4 })
  for (const x of [-8.6, 8.6]) o.bloco(elipse(x, -1, 1.8, 1.8), ALTO, ALTO + 2.6, ARAME, 15, { camada: 2, contorno: 0.4 })
}

/** A bolsa no gancho da direita e o tubo até o chão. */
export const comBolsa = (liquido: Rgb, tubo: Rgb): MontarMovel => naPegada(0.5, 0.5, (o) => {
  porMastro(o)
  o.sombra(elipse(3.4, 6, 5, 6), ALTO - 6, 0.16, true)
  porTubo(o, [[3.4, 11.6], [1, 13], [-4, 11.6], [-8.4, 7], [-11.4, 9.4]], ALTO - 14, 30, tubo, 3)
  porBolsa(o, 3.4, -5.6, ALTO - 4, liquido, 20)
})

export const montarSuporteDeSoro = comBolsa(SORO, [0xc6, 0xd4, 0xd6])
