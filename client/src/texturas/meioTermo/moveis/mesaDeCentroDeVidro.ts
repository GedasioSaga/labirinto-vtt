/**
 * MESA DE CENTRO DE VIDRO vista de cima (lote M4 da Cidade viva, 28/12/2026): o tampo de vidro com a beira esverdeada, a armação de
 * aço e a prateleira de madeira aparecendo por baixo, com o chão em volta dela.
 *
 * Como lê de longe: um retângulo claro que deixa ver o que está embaixo, com o reflexo de viés. Material: nenhum. Com revistas e
 * quebrada moram em `versoes/mesaDeCentroDeVidroVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada, VIDRO } from './apoioDaCasaEDoHospital'
import { ACO, entre, type Obra } from './apoioDaLoja'
import { caixa, elipse, menos } from './formas'
import { ruido } from './motor'

export const ALTO_DO_VIDRO = 23
const PRATELEIRA: Rgb = [0x9a, 0x78, 0x56]

/** Os pés, a armação e a prateleira de baixo. */
export function porArmacao(o: Obra, a: number, b: number): void {
  o.sombra(caixa(-a + 3, -b + 3, a - 3, b - 3, 3), ALTO_DO_VIDRO, 0.18, true)
  for (const [i, [x, y]] of ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).entries()) o.bloco(elipse(x * (a - 5), y * (b - 5), 1.7, 1.7), 0, ALTO_DO_VIDRO - 1, ACO, 1 + i)
  o.bloco(caixa(-a + 7, -b + 5.4, a - 7, b - 5.4, 1), 7, 9, PRATELEIRA, 6, { contorno: 0.36, pincel: (x, y, s, _z, topo) => { if (topo) s[3] += ruido(x * 0.06, y * 0.8) * 0.12 } })
  o.bloco(menos(caixa(-a + 3, -b + 3, a - 3, b - 3, 3), caixa(-a + 5.4, -b + 5.4, a - 5.4, b - 5.4, 2)), ALTO_DO_VIDRO - 3, ALTO_DO_VIDRO - 1, ACO, 8, { camada: 2, contorno: 0.36 })
}

export function porVidro(o: Obra, a: number, b: number): void {
  const beira = caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 4)
  o.bloco(menos(beira, caixa(-a + 2, -b + 2, a - 2, b - 2, 3)), ALTO_DO_VIDRO - 1, ALTO_DO_VIDRO + 1, [0x8c, 0xb4, 0xaa], 10, { camada: 3, contorno: 0.36 })
  o.chapa(caixa(-a + 1.6, -b + 1.6, a - 1.6, b - 1.6, 3), ALTO_DO_VIDRO + 1, VIDRO, 12, {
    camada: 3, alfa: 0.46, contorno: 0.1, bisel: 0.4,
    pincel: (x, y, s) => { const vies = x + y * 0.7; if (entre(vies, -17, -8) || entre(vies, -5, -2.6)) s[3] += 0.34 },
  })
}

export const montarMesaDeCentroDeVidro = naPegada(1.2, 0.6, (o, a, b) => {
  porArmacao(o, a, b)
  porVidro(o, a, b)
})
