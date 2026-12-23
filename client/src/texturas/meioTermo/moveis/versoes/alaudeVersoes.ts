/**
 * As outras versões do ALAÚDE (22/12/2026, item 16 do goal): a rabeca com o arco ao lado, a flauta de seis furos e o
 * alaúde quebrado. A 1ª, o alaúde inteiro, mora em `alaude.ts`; o desenho de cada um, em `apoioDaMusica.ts`.
 *
 * COMO SE DIFERENCIAM a 25% de zoom: a rabeca é um oito avermelhado com um risco curvo ao lado; a flauta, uma vara clara
 * de pontas escuras; o quebrado, a gota do alaúde com um rombo e o braço solto, caído de viés ao lado dela.
 */
import { alaudeQuebrado, arcoDaRabeca, flauta, rabeca } from '../apoioDaMusica'
import { instrumento } from '../alaude'
import type { VersoesDesenhadas } from '.'

export const versoesDoAlaude: VersoesDesenhadas = {
  rabeca: (c, cena) => {
    instrumento(c, cena, (q) => {
      arcoDaRabeca(q, { x: 0.4, y: 6.6, ang: 0.03 }, 9831)
      rabeca(q, { x: -1.2, y: -4.4, ang: -0.03, k: 1.02 }, 9821)
    })
  },
  flauta: (c, cena) => {
    instrumento(c, cena, (q) => flauta(q, { x: 0, y: -3.6, ang: 0, k: 1.04 }, 9841))
  },
  quebrado: (c, cena) => {
    instrumento(c, cena, (q) => alaudeQuebrado(q, 9851))
  },
}
