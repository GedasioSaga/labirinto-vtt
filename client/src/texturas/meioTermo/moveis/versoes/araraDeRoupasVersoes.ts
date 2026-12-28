/** As versões da ARARA DE ROUPAS (28/12/2026): a 1ª, cheia, é o desenho de `../araraDeRoupas.ts`. */
import { ARAME, comObra, sorteado, type Obra } from '../apoioDaLoja'
import { ALTO_DA_BARRA, PEGADA_DA_ARARA, porBarra, porPeca, porPes } from '../araraDeRoupas'
import { G } from '../contexto'
import { anel, cadeia, capsula, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

/** O cabide sem roupa: o arame em triângulo, que de cima é uma linha com o gancho. */
function porCabide(o: Obra, n: number): void {
  o.sombra(capsula(0, -9, 0, 9, 0.8), ALTO_DA_BARRA - 6, 0.12)
  o.bloco(cadeia([[0.6, -9.4], [0, 0], [0.6, 9.4]], 1), ALTO_DA_BARRA - 7, ALTO_DA_BARRA - 5, [0xa8, 0x86, 0x62], 40 + n)
  o.chapa(capsula(0, -1.6, 0, 1.8, 0.7), ALTO_DA_BARRA + 0.8, [0xd6, 0xd8, 0xd8], 41 + n, { camada: 3 })
}

export const versoesDaAraraDeRoupas = {
  poucas: (c, cena) => comObra(c, cena, PEGADA_DA_ARARA, (o, a, b) => {
    porPes(o, a, b)
    porBarra(o, a)
    for (const [i, x] of [-0.78, -0.62, -0.1, 0.42, 0.58].entries()) porPeca(o.em(x * a, 0, (sorteado(i + 4) - 0.5) * 0.3), i * 2 + 3)
    for (const [i, x] of [-0.36, 0.14, 0.8].entries()) porCabide(o.em(x * a, 0, (sorteado(i) - 0.5) * 0.5), i)
  }),
  // O aro no pé do meio, com as peças em roda.
  redonda: (c, cena) => comObra(c, cena, [0.6 * G, 0.6 * G], (o) => {
    for (const ang of [0, Math.PI / 2]) o.em(0, 0, ang + 0.4).bloco(capsula(-15, 0, 15, 0, 1.6), 1, 3.4, ARAME, 1)
    o.bloco(elipse(0, 0, 2.2, 2.2), 3, ALTO_DA_BARRA - 2, ARAME, 2)
    for (const ang of [0.4, 0.4 + Math.PI / 2]) o.em(0, 0, ang).bloco(capsula(-20, 0, 20, 0, 0.9), ALTO_DA_BARRA - 3, ALTO_DA_BARRA - 1.6, ARAME, 3, { camada: 2 })
    o.bloco(anel(0, 0, 21.4, 21.4, 18.8, 18.8), ALTO_DA_BARRA - 2, ALTO_DA_BARRA, ARAME, 4, { camada: 2, bisel: 0.9 })
    const quantas = 23
    for (let i = 0; i < quantas; i += 1) {
      const t = (i / quantas) * Math.PI * 2
      porPeca(o.em(Math.cos(t) * 20, Math.sin(t) * 20, t + Math.PI / 2 + (sorteado(i) - 0.5) * 0.1), i + 5, 12.4)
    }
  }),
  vazia: (c, cena) => comObra(c, cena, PEGADA_DA_ARARA, (o, a, b) => {
    porPes(o, a, b)
    porBarra(o, a)
    for (const [i, x] of [-0.74, -0.66, -0.2, 0.3, 0.36, 0.72].entries()) porCabide(o.em(x * a, 0, (sorteado(i + 9) - 0.5) * 0.7), i)
  }),
} as const satisfies VersoesDesenhadas
