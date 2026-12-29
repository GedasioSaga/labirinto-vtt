/** As versões da ESTANTE DE REAGENTES (28/12/2026): a 1ª, cheia, é o desenho de `../estanteDeReagentes.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { acaso, tampa, vidroDoFrasco } from '../apoioDoLaboratorioEDaObra'
import { porEstanteDeReagentes } from '../estanteDeReagentes'
import { caixa, capsula, poligono, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const POCAS: readonly Rgb[] = [[0x9c, 0x84, 0x5c], [0x8c, 0xa8, 0xa4]]

/** Um frasco deitado no chão, com a tampa e o rótulo. */
function porFrascoCaido(o: Obra, n: number): void {
  o.sombra(capsula(-3, 0, 3, 0, 3), 5, 0.2)
  o.bloco(capsula(-3, 0, 2.4, 0, 3.1), 0, 5.4, vidroDoFrasco(n), n, { camada: 3, bisel: 1.8, contorno: 0.4 })
  o.chapa(caixa(-3.4, -2.2, 1, 2.2, 0.4), 5.8, [0xe4, 0xe0, 0xd4], n + 1, { camada: 3, contorno: 0.14 })
  o.bloco(caixa(5, -1.7, 7.4, 1.7, 0.5), 1, 4.4, tampa(n), n + 2, { camada: 3, contorno: 0.4 })
}

export const versoesDaEstanteDeReagentes = {
  meia: naPegada(1.4, 0.5, (o, a, b) => porEstanteDeReagentes(o, a, b, 0.46)),
  // Alguém varreu a prateleira com o braço: os frascos no chão, os cacos e as duas poças.
  revirada: naPegada(1.4, 1, (o, a, b) => {
    porEstanteDeReagentes(o.em(0, -b + 14.4), a, 14, 0.3)
    for (const [i, [x, y, r]] of ([[-17, 14, 10], [16, 17, 8]] as const).entries()) {
      const poca = mancha(Array.from({ length: 9 }, (_, q): Ponto => [x + Math.cos(q * 0.7) * r * (0.8 + acaso(q + i * 9) * 0.5), y + Math.sin(q * 0.7) * r * 0.7 * (0.8 + acaso(q + i * 5) * 0.4)]))
      o.chapa(poca, 0.4, POCAS[i] ?? POCAS[0], 50 + i, { camada: 1, alfa: 0.78, bisel: 1, contorno: 0.26 })
    }
    for (const [i, [x, y, ang]] of ([[-30, 9, 0.4], [-20, 21, 2.2], [-4, 11, -0.6], [6, 23, 0.2], [24, 10, 1.1], [32, 22, 2.8]] as const).entries()) porFrascoCaido(o.em(x, y, ang), i * 4 + 2)
    for (let i = 0; i < 12; i += 1) o.em(-26 + i * 4.6, 13 + (acaso(i + 2) - 0.4) * 14, acaso(i) * 3).chapa(poligono([[-2.3, -1.4], [2.2, -0.6], [0, 1.9]] as readonly Ponto[]), 0.9, i % 3 === 0 ? [0xa2, 0x78, 0x54] : VIDRO, 70 + i, { camada: 2, alfa: 0.92, contorno: 0.46 })
  }),
  vazia: naPegada(1.4, 0.5, (o, a, b) => porEstanteDeReagentes(o, a, b, 0)),
} as const satisfies VersoesDesenhadas
