/**
 * ARARA DE ROUPAS vista de cima (lote M2 da Cidade viva, 28/12/2026): a barra de metal nos dois pés, com as peças penduradas de
 * ombro a ombro, coladas umas nas outras, cada uma no seu cabide. Como lê de longe: uma fila de ombros coloridos atravessados na
 * barra clara. Estica no comprimento: entram mais peças.
 *
 * Material: nenhum. Poucas peças, a redonda e a vazia moram em `versoes/araraDeRoupasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ARAME, comObra, sorteado, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { capsula, elipse, uniao, type Ponto } from './formas'

export const PEGADA_DA_ARARA: Ponto = [0.75 * G, 0.3 * G]
export const ALTO_DA_BARRA = 60
/** Os tecidos: contidos, com claros entre os escuros para cada ombro se separar do vizinho. */
const ROUPAS: readonly Rgb[] = [
  [0x7c, 0x92, 0xa8], [0xd2, 0xca, 0xba], [0xae, 0x6c, 0x62], [0x60, 0x68, 0x7c], [0xc6, 0xa6, 0x6e], [0x86, 0x9a, 0x7e], [0xb6, 0xb4, 0xb0], [0x8e, 0x74, 0x8c], [0xd6, 0xb8, 0xa8], [0x66, 0x7e, 0x80],
]

export function porPes(o: Obra, a: number, b: number): void {
  for (const x of [-a + 2, a - 2]) {
    o.sombra(capsula(x, -b + 2, x, b - 2, 1.2), 2, 0.2)
    o.bloco(capsula(x, -b + 2, x, b - 2, 1.5), 1, 3.4, ARAME, 1)
    o.bloco(elipse(x, 0, 1.6, 1.6), 3, ALTO_DA_BARRA, ARAME, 2)
  }
}

export function porBarra(o: Obra, a: number): void {
  o.sombra(capsula(-a + 2, 0, a - 2, 0, 1.2), ALTO_DA_BARRA, 0.14)
  o.bloco(capsula(-a + 2, 0, a - 2, 0, 1.4), ALTO_DA_BARRA - 2, ALTO_DA_BARRA, ARAME, 3, { camada: 2, bisel: 0.9 })
}

/** Uma peça no cabide, com o meio em `o`: os ombros caídos nas pontas, a gola e o gancho por cima da barra. */
export function porPeca(o: Obra, n: number, meia = 13.4): void {
  const cor = ROUPAS[Math.floor(sorteado(n * 3 + 2) * ROUPAS.length)] ?? ROUPAS[0]
  const [comprida, larga] = [8 + sorteado(n + 30) * 16, meia - sorteado(n + 11) * 2.4]
  const corpo = elipse(0, 0, 3.1, larga)
  o.sombra(corpo, 40, 0.14)
  o.bloco(corpo, comprida, ALTO_DA_BARRA - 6, cor, 10 + n, { bisel: 1.6, contorno: 0.36, pincel: (_x, y, s, z, topo) => { s[3] -= topo ? 0.16 * Math.max(0, Math.abs(y) / larga - 0.5) : z < comprida + 2 ? 0.1 : 0 } })
  o.chapa(uniao(elipse(0, 0, 1.6, 3.4), elipse(0, 0, 1, 4.4)), ALTO_DA_BARRA - 5, [cor[0] * 0.72, cor[1] * 0.72, cor[2] * 0.72], 11 + n, { contorno: 0.14 })
  o.chapa(capsula(0, -1.6, 0, 1.8, 0.7), ALTO_DA_BARRA + 0.8, [0xd6, 0xd8, 0xd8], 12 + n, { camada: 3 })
}

export const montarAraraDeRoupas: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DA_ARARA, (o, a, b) => {
  porPes(o, a, b)
  porBarra(o, a)
  const quantas = Math.floor((2 * a - 13) / 5.6)
  for (let i = 0; i <= quantas; i += 1) porPeca(o.em(-a + 6.5 + (i * (2 * a - 13)) / quantas, 0, (sorteado(i) - 0.5) * 0.12), i)
})
