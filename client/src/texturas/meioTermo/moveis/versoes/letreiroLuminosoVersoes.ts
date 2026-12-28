/** As versões do LETREIRO LUMINOSO (28/12/2026): a 1ª, a caixa, é o desenho de `../letreiroLuminoso.ts`. */
import { PRETO_FOSCO } from '../apoioDaPericia'
import { ACO, comObra } from '../apoioDaLoja'
import { G } from '../contexto'
import { cadeia, caixa, capsula, dentroDe, elipse, poligono } from '../formas'
import { ACRILICO, acrilicoLiso, PEGADA_DO_LETREIRO, porCaixaDeLuz, porHastes, ROSTO_DO_LETREIRO, tubosAMostra } from '../letreiroLuminoso'
import type { VersoesDesenhadas } from '.'

export const versoesDoLetreiroLuminoso = {
  // A bandeira redonda, presa na parede por um braço.
  bandeira: (c, cena) => comObra(c, cena, [0.45 * G, 0.45 * G], (o, a, b) => {
    o.bloco(caixa(-7, -b, 7, -b + 2.6, 0.6), ROSTO_DO_LETREIRO - 8, ROSTO_DO_LETREIRO - 1, ACO, 6)
    // Esticada, ela segue redonda no meio da pegada, e é o braço que cresce.
    o.bloco(capsula(0, -b + 1, 0, -b + 8 + Math.max(0, b - a), 1.5), ROSTO_DO_LETREIRO - 6, ROSTO_DO_LETREIRO - 3, ACO, 7)
    const r = Math.min(a, b) - 1.8
    porCaixaDeLuz(o, c.m.pintura, elipse(0, 1.6, r, r), elipse(0, 1.6, r - 2.8, r - 2.8), (x, y, s) => {
      const beira = r - 2.8 - Math.hypot(x, y - 1.6)
      if (beira > 1.6 && beira < 2.3) s[3] -= 0.12
    })
  }),
  // O acrílico partido à direita, com os tubos à mostra, um fio solto e os cacos no chão. À esquerda sobra lugar para o nome.
  quebrado: (c, cena) => comObra(c, cena, PEGADA_DO_LETREIRO, (raiz, a, b) => {
    const o = raiz.em(0, 0.6, 0.02)
    porHastes(o, [-a * 0.62], b)
    const vao = caixa(-a + 3, -b + 4.2, a - 3, b - 3.4, 1.4)
    porCaixaDeLuz(o, c.m.pintura, caixa(-a + 0.8, -b + 2, a - 0.8, b - 1.2, 2.6), vao, tubosAMostra)
    for (const [i, caco] of ([
      [[-a, -b], [15, -b], [8, -3], [13, 2], [6, b], [-a, b]],
      [[33, -b], [a, -b], [a, b], [43, b], [46, 3], [37, 0]],
    ] as const).entries()) o.chapa(dentroDe(vao, poligono(caco)), ROSTO_DO_LETREIRO + 0.6, ACRILICO, 3 + i, { camada: 3, contorno: 0.36, pincel: acrilicoLiso(a - 3, b - 3.4) })
    for (const [i, risco] of ([[[8, -3], [0, -6], [-3, -9]], [[44, 3], [47, -2], [51, -7]]] as const).entries()) o.chapa(cadeia(risco, 0.35), ROSTO_DO_LETREIRO + 0.8, [0x8a, 0x88, 0x80], 8 + i, { camada: 4, contorno: 0 })
    o.bloco(cadeia([[24, 3], [26, 8], [23, 11.6]], 0.7), ROSTO_DO_LETREIRO + 0.8, ROSTO_DO_LETREIRO + 2, PRETO_FOSCO, 10, { camada: 4 })
    for (const [i, [x, y]] of ([[14, 9.6], [27, 11], [34, 8.6]] as const).entries()) raiz.chapa(poligono([[x - 2.4, y], [x + 0.6, y - 1.8], [x + 2.4, y + 0.8], [x - 0.4, y + 1.8]]), 0.3, ACRILICO, 12 + i, { camada: 1, contorno: 0.3 })
  }),
} as const satisfies VersoesDesenhadas
