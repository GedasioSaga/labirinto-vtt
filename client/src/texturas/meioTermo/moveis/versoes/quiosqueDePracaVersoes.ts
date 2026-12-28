/** As versões do QUIOSQUE DE PRAÇA (28/12/2026): a 1ª, de lanche, é o desenho de `../quiosqueDePraca.ts`. */
import type { Rgb } from '../../../ruido'
import { GRAFITE } from '../apoioDaDelegacia'
import { ACO, comObra, entre, naRepeticao, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { caixa, capsula, elipse } from '../formas'
import { BICO, PEGADA_DO_QUIOSQUE, porAguas, porBalcaoDeQuatroLados, porToldo } from '../quiosqueDePraca'
import type { VersoesDesenhadas } from '.'

const FLORES: readonly Rgb[] = [[0xc4, 0x7c, 0x84], [0xd8, 0xb8, 0x66], [0xe4, 0xdc, 0xd4], [0x9c, 0x82, 0xac], [0xc8, 0x8a, 0x5c]]
const FOLHA: Rgb = [0x74, 0x8c, 0x62]

/** O balde de lata com o maço de uma flor só. */
function porBalde(o: Obra, n: number, r = 7.4): void {
  const flor = FLORES[n % FLORES.length] ?? FLORES[0]
  o.sombra(elipse(0, 0, r - 1, r - 1), 16)
  o.bloco(elipse(0, 0, r - 1, r - 1), 0, 13, ACO, 1 + n, { camada: 4, pincel: (_x, _y, s, z, topo) => { if (!topo && entre(z, 8, 9.4)) s[3] -= 0.16 } })
  o.bloco(elipse(0, 0, r, r), 14, 18, FOLHA, 2 + n, { camada: 4, bisel: 2 })
  for (let i = 0; i < 9; i += 1) {
    const [t, longe] = [i * 2.4, i === 0 ? 0 : r * (0.36 + sorteado(n * 9 + i) * 0.5)]
    const [x, y] = [Math.cos(t) * longe, Math.sin(t) * longe]
    o.bloco(elipse(x, y, 2.3, 2.3), 18 + (i % 3), 20.4 + (i % 3), flor, 20 + i, { camada: 5, bisel: 1, pincel: (px, py, s, _z, topo) => { if (topo && Math.hypot(px - x, py - y) < 0.8) s[3] -= 0.2 } })
  }
}

export const versoesDoQuiosqueDePraca = {
  // De flores: o toldo menor no meio e os baldes em volta, na calçada.
  flores: (c, cena) => comObra(c, cena, PEGADA_DO_QUIOSQUE, (o, a, b) => {
    porBalcaoDeQuatroLados(o, c.m.pintura, 34, 40)
    porToldo(o, c.m.pintura, 45, -8, [0xdc, 0xe0, 0xd0])
    o.bloco(elipse(0, -8, 4, 4), BICO, BICO + 5, ACO, 9, { camada: 5, bisel: 2 })
    for (let i = 0; i < 7; i += 1) porBalde(o.em(-a + 9.4 + i * ((2 * a - 18.8) / 6), b - 9), i)
    for (let i = 0; i < 6; i += 1) porBalde(o.em(-a + 15 + i * ((2 * a - 30) / 5), b - 23.6), i + 2, 6.8)
    for (const lado of [-1, 1]) for (let i = 0; i < 4; i += 1) porBalde(o.em(lado * (a - 9.4), -42 + i * 19), i * 2 + (lado > 0 ? 1 : 3))
  }),
  // Fechado: as portas de enrolar baixadas nos quatro lados, o toldo recolhido e a corrente com o cadeado.
  fechado: (c, cena) => comObra(c, cena, PEGADA_DO_QUIOSQUE, (o, a, b) => {
    const meia = a - 11
    const corpo = caixa(-meia, -meia, meia, meia, 3)
    o.sombra(corpo, 58)
    o.bloco(corpo, 0, 58, c.m.pintura, 1, { pincel: (x, _y, s, z, topo) => { if (!topo && Math.abs(x) < meia - 6 && entre(z, 32, 54)) { tinta(s, [0xa6, 0xa8, 0xa4]); if (naRepeticao(z, 3.4) < 1.2) s[3] -= 0.16 } else if (!topo && z < 4) s[3] -= 0.24 } })
    // O telhado de chapa, em quatro águas baixas, sem o toldo.
    porAguas(o, [0xa8, 0xaa, 0xa4], a - 8, 0, 58, 69, (x, y, s) => {
      const vertical = Math.abs(y) > Math.abs(x)
      s[3] += vertical ? (y < 0 ? 0.09 : -0.08) : x < 0 ? 0.04 : -0.13
      if (naRepeticao(vertical ? x : y, 9) < 1.1) s[3] -= 0.14
      if (Math.abs(Math.abs(x) - Math.abs(y)) < 0.9) s[3] -= 0.12
    })
    o.bloco(elipse(0, 0, 9, 9), 68, 75, GRAFITE, 3, { camada: 5, bisel: 2 })
    // O toldo enrolado na beira da frente e o cavalete dobrado encostado.
    o.bloco(capsula(-meia + 2, b - 9.4, meia - 2, b - 9.4, 3.4), 50, 57, c.m.pintura, 4, { camada: 3, bisel: 2.2, pincel: (x, _y, s) => { if (naRepeticao(x + 6, 12) > 6) tinta(s, [0xe4, 0xda, 0xc4]) } })
    o.bloco(caixa(-52, b - 5, -36, b - 1.4, 0.8), 0, 24, [0x9a, 0x7a, 0x58], 5, { camada: 4 })
  }),
} as const satisfies VersoesDesenhadas
