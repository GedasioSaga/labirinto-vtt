/** As versões da CAIXA DE CORREIO (28/12/2026): a 1ª, de rua, é o desenho de `../caixaDeCorreio.ts`. */
import { comObra } from '../apoioDaLoja'
import { ALTO_DA_CAIXA, PEGADA_DO_CORREIO, porCaixaDeCorreio, porCarta } from '../caixaDeCorreio'
import { caixa } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDaCaixaDeCorreio = {
  // Ninguém recolhe há dias: as cartas saem pela boca e já caíram no chão.
  abarrotada: (c, cena) => comObra(c, cena, PEGADA_DO_CORREIO, (o) => {
    for (const [i, [x, y, ang]] of ([[-10, 12.6, 0.4], [9.6, 13, -0.3]] as const).entries()) porCarta(o.em(x, y, ang), 0.3 + i * 0.1, i, 1)
    porCaixaDeCorreio(o.em(0, -2.4), c.m.pintura)
    for (const [i, [x, y, ang]] of ([[-5.4, 5.4, -0.5], [5, 5.8, 0.36], [0.4, 4.2, 1.4], [-1.4, 8, 0.1]] as const).entries()) porCarta(o.em(x, y, ang), ALTO_DA_CAIXA - 1.6 + i * 0.6, i + 1, 4)
  }),
  // A porta da frente arrancada, no chão, e as cartas espalhadas.
  arrombada: (c, cena) => comObra(c, cena, PEGADA_DO_CORREIO, (o) => {
    porCaixaDeCorreio(o.em(-0.6, -3.4, -0.05), c.m.pintura, true)
    const porta = o.em(6.4, 11.4, 0.36)
    porta.sombra(caixa(-9.6, -4.4, 9.6, 4.4, 1), 2, 0.2)
    porta.bloco(caixa(-9.6, -4.4, 9.6, 4.4, 1), 0, 1.6, c.m.pintura, 20, { camada: 3, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(x + 3 - y * 0.8) < 0.6) s[3] -= 0.22 } })
    for (const [i, [x, y, ang]] of ([[-9.4, 11.6, -0.4], [-3, 13.4, 0.7], [13, 5.6, 1.2]] as const).entries()) porCarta(o.em(x, y, ang), 0.3 + i * 0.2, i, 3)
  }),
} as const satisfies VersoesDesenhadas
