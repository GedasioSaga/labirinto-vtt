/** As versões da FAIXA DE PEDESTRE (28/12/2026): a 1ª, nova, é o desenho de `../faixaDePedestre.ts`. */
import { comObra } from '../apoioDaLoja'
import { G } from '../contexto'
import { PEGADA_DA_FAIXA, porListras, poros, porTinta } from '../faixaDePedestre'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

/** De uma marca de roda à outra. */
const RODAS = 100

export const versoesDaFaixaDePedestre = {
  // A tinta some no caminho das rodas e fica quase inteira na beira.
  gasta: (c, cena) => comObra(c, cena, PEGADA_DA_FAIXA, (o, a, b) => porListras(o, a, -b + 1, b - 1, (x, y) => {
    const roda = Math.min(Math.abs(Math.abs(x) - RODAS / 4), Math.abs(Math.abs(x) - (RODAS * 3) / 4))
    const base = 0.3 + 0.55 * Math.exp(-((roda / 13) ** 2))
    const furo = ruido(x * 0.16 + 9, y * 0.07) + ruido(x * 0.55, y * 0.55) * 0.55
    return Math.max(0, Math.min(1, (base + furo * 0.62 - 0.32) * 1.5))
  })),
  // Com a linha onde o carro para, só na mão de quem vem.
  comRetencao: (c, cena) => comObra(c, cena, [2.25 * G, 1.35 * G], (o, a, b) => {
    porListras(o, a, -b + 39, b - 1, poros)
    porTinta(o, [2, -b + 1, a - 2, -b + 14], poros, 20)
    for (const [i, y0] of [-b + 1, -b + 19].entries()) porTinta(o, [-3, y0, 0.6, y0 + 13], poros, 21 + i)
  }),
} as const satisfies VersoesDesenhadas
