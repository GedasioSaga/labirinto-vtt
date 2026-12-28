/** As versões da AMBULÂNCIA (28/12/2026): a 1ª, fechada, é o desenho de `../ambulancia.ts`. */
import { AMBULANCIA, DA_AMBULANCIA } from '../ambulancia'
import { carro } from '../daCarroceria/carroceria'
import { portasDeTras, porMaca } from '../daCarroceria/portasAbertas'
import type { VersoesDesenhadas } from '.'

/** 4,6 x 1,7 casas: o mesmo carro, encostado na direita, com a maca saindo por trás. */
export const PORTAS_ABERTAS = { pegada: [128.8, 47.6], meio: [22.4, 0] } as const

export const versoesDaAmbulancia = {
  portasAbertas: (c, cena) =>
    carro(c, cena, {
      ...AMBULANCIA,
      ganchos: {
        ...DA_AMBULANCIA,
        emVolta: (v) => {
          const xTras = AMBULANCIA.traseira * v.L
          portasDeTras(v, xTras, c.m.pintura.rgb)
          porMaca(v, xTras - 46 * v.k, xTras + 6 * v.k)
        },
      },
    }, PORTAS_ABERTAS),
} as const satisfies VersoesDesenhadas
