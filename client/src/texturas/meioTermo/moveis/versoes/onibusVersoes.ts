/** As versões do ÔNIBUS (28/12/2026): a 1ª, o urbano, é o desenho de `../onibus.ts`. */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { caixaNoTeto, carro, LANTERNA, pintar, PLASTICO, type Ganchos } from '../daCarroceria/carroceria'
import { ONIBUS } from '../onibus'
import type { VersoesDesenhadas } from '.'

/** O amarelo do escolar é o que ele é: a cor escolhida pinta a chapa do meio do teto. */
const AMARELO: Rgb = [0xcc, 0xa4, 0x5e]
const PRETO_DA_FAIXA: Rgb = [0x4a, 0x46, 0x42]

function doEscolar(c: ContextoDoMovel): Ganchos {
  const cor = c.m.pintura.rgb
  return {
    lado: ({ doChao }, s) => {
      if ((doChao > 14 && doChao < 16.4) || (doChao > 25 && doChao < 27.4)) pintar(s, PRETO_DA_FAIXA)
    },
    teto: ({ daBeira, fx, x }, s) => {
      if (daBeira > 12 && fx < 0.72 && fx > -0.88) pintar(s, cor)
      if (daBeira > 10.4 && daBeira < 12 && fx < 0.72 && fx > -0.88) pintar(s, PRETO_DA_FAIXA)
      if (Math.abs((((x / 30) % 1) + 1) % 1) < 0.05) s[3] -= 0.08
    },
    porCima: (v) => {
      const { k, L, W, teto } = v
      for (const x of [-0.56, 0.2]) caixaNoTeto(v, [(x - 0.055) * L, -11 * k, (x + 0.055) * L, 11 * k], 3, AMARELO, 8034)
      // Os quatro faroletes de parada, nas quinas.
      for (const x of [teto.x0 + 3 * k, teto.x1 - 9 * k]) for (const lado of [-1, 1]) caixaNoTeto(v, [x, lado * (W - 12 * k) - 4 * k, x + 5 * k, lado * (W - 12 * k) + 4 * k], 3.4, LANTERNA, 8038)
      caixaNoTeto(v, [teto.x1 - 9 * k, -16 * k, teto.x1 - 3 * k, 16 * k], 3.2, PLASTICO, 8042)
    },
  }
}

export const versoesDoOnibus = {
  escolar: (c, cena) => carro(c, cena, { ...ONIBUS, cor: AMARELO, ganchos: doEscolar(c) }),
} as const satisfies VersoesDesenhadas
