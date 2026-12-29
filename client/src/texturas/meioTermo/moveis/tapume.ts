/**
 * TAPUME visto de cima (lote M10 da Cidade viva, 28/12/2026): a parede de obra em chapas de madeirite rosado, com o sarrafo no alto e
 * as escoras atrás. Como lê de longe: uma parede fina e rosada, com um risco em cada emenda.
 *
 * ESTICA: ganha outra chapa a cada 1,1 casa, e nenhuma fica mais larga que isso. É parede: nasce barrando a passagem. Material:
 * nenhum. O metálico e o derrubado moram em `versoes/tapumeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, type Obra } from './apoioDaLoja'
import { GRAFITE } from './apoioDaDelegacia'
import { acaso, MADEIRA_DE_OBRA, veio } from './apoioDoLaboratorioEDaObra'
import { caixa, capsula, elipse } from './formas'
import { ruido } from './motor'

export const ALTO_DO_TAPUME = 82
const LARGURA_DA_CHAPA = 61.6
export const MADEIRITE: Rgb = [0xb2, 0x88, 0x74]

/** As emendas das chapas, da esquerda para a direita, na meia pegada `a`: nenhuma chapa passa de 1,1 casa. */
export function emendas(a: number): number[] {
  const chapas = Math.max(1, Math.ceil((2 * a) / LARGURA_DA_CHAPA - 0.02))
  return Array.from({ length: chapas + 1 }, (_, i) => -a + 0.6 + (i * (2 * a - 1.2)) / chapas)
}

/** A escora atrás de uma emenda: o caibro em pé e a mão-francesa que desce até a beira de trás. */
export function porEscora(o: Obra, x: number, b: number, n: number): void {
  o.bloco(caixa(x - 2, -4.6, x + 2, -1.2, 0.4), 0, ALTO_DO_TAPUME - 5, MADEIRA_DE_OBRA, n, { contorno: 0.36 })
  for (let i = 0; i < 9; i += 1) o.bloco(capsula(x, -b + 1.6 + i * 0.32, x, -b + 3 + i * 0.32, 1.3), 1 + i * 5, 6 + i * 5, MADEIRA_DE_OBRA, n + 1, { camada: 0, contorno: 0.14 })
  o.bloco(caixa(x - 2.6, -b + 0.4, x + 2.6, -b + 3.4, 0.4), 0, 3, MADEIRA_DE_OBRA, n + 2, { contorno: 0.36 })
}

export const montarTapume = naPegada(2, 0.3, (o, a, b) => {
  const linhas = emendas(a)
  o.sombra(caixa(-a + 0.6, -1, a - 0.6, 2.6, 0.4), ALTO_DO_TAPUME * 0.6)
  for (const [i, x] of linhas.entries()) porEscora(o, Math.max(-a + 2.8, Math.min(a - 2.8, x)), b, 4 + i * 3)
  for (const [i, x1] of linhas.slice(1).entries()) {
    const x0 = linhas[i]
    const meio = (x0 + x1) / 2
    const desenho = veio(i * 5 + 2)
    const tom = (acaso(i * 3 + 1) - 0.5) * 0.12
    o.bloco(caixa(x0 + 0.3, -1.2, x1 - 0.3, 2.8, 0.4), 0, ALTO_DO_TAPUME - (i % 2) * 1.6, MADEIRITE, 30 + i, {
      camada: 2, bisel: 0.7, contorno: 0.42, frente: 0.98,
      pincel: (x, _y, s, z, topo) => {
        if (topo) return
        desenho(x * 0.5, z * 0.35, s, z, topo)
        s[3] += tom + 0.03 - (z < 12 ? (12 - z) * 0.014 * (1 + ruido(x * 0.3, 1)) : 0)
        // Os pregos nas beiras e o retângulo mais claro de um cartaz que já saiu.
        if ((x - x0 < 3 || x1 - x < 3) && entre(naRepeticao(z, 16), 7, 8.6) && Math.min(x - x0, x1 - x) > 1.6) s[3] -= 0.4
        if (i % 2 === 0 && Math.abs(x - meio) < 9.4 && entre(z, 34, 62) && ruido(x * 0.4, z * 0.3) < 0.62) s[3] += 0.1
      },
    })
  }
  // O sarrafo do alto, que amarra as chapas.
  o.bloco(caixa(-a + 0.6, -3.4, a - 0.6, -1, 0.4), ALTO_DO_TAPUME - 9, ALTO_DO_TAPUME - 4, MADEIRA_DE_OBRA, 60, { camada: 1, contorno: 0.36, pincel: veio(9) })
  for (const x of linhas.slice(1, -1)) o.bloco(elipse(x, 3, 1, 0.6), ALTO_DO_TAPUME - 8, ALTO_DO_TAPUME - 6, GRAFITE, 62, { camada: 3 })
})
