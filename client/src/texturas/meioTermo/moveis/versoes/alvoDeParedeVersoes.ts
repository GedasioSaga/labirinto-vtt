/**
 * As outras versões do ALVO DE PAREDE (22/12/2026, item 16 do goal): o par de discos pequenos, o alvo caído no chão, a
 * flecha solta e as três flechas jogadas. A 1ª, o alvo encostado com duas flechas, mora em `alvoDeParede.ts`; o desenho do
 * disco e da flecha, em `apoioDoTreino.ts`.
 *
 * COMO SE DIFERENCIAM a 25% de zoom: o par são dois olhos rentes à parede; o caído é o único disco redondo, com os anéis
 * inteiros e um pedaço comido; as flechas são riscos finos, um só ou três cruzados.
 *
 * O ALVO CAÍDO é maior que a pegada (0,6 casa de disco em 0,4 de fundo): ele começa na linha da parede e passa para a
 * frente, como a folha da porta que abriu. Encolher o disco até caber dava um pires.
 */
import { poligono } from '../formas'
import { alvoDeitado, alvoEncostado, fiapos, flecha, flechaCravada, PENA_PARDA, tabua, tabuaPartida, voltaSolta, type Anel } from '../apoioDoTreino'
import { curva } from '../apoioDaPolvoraCaixaEMochila'
import { PARA_A_PAREDE, PAREDE, treino } from '../alvoDeParede'
import type { VersoesDesenhadas } from '.'

/** O segundo disco do par: a cal por fora e só o meio na tinta, para não ser a cópia do primeiro. */
const SO_O_MEIO: readonly Anel[] = [{ ate: 0.72, daTinta: false }, { ate: 0.36, daTinta: true }]

/** O pedaço de palha que falta no alvo caído, no referencial do disco. */
const MORDIDA = poligono(curva([[9.4, 9], [10.4, 6.2], [13.4, 5.4], [15, 3], [22, 2], [22, 20], [6, 20], [5.6, 15], [7.4, 12.8], [7, 10.6]], 3, true))

export const versoesDoAlvoDeParede: VersoesDesenhadas = {
  parDeDiscos: (c, cena) => {
    treino(c, cena, (q) => {
      for (const x of [-15.4, -6.6, 7.6, 15.6]) tabua(q, { x, y: 3.4, ang: Math.PI / 2 }, [3.6, 1.3], 9911 + x, 2.4)
      alvoEncostado(q, { x: -11, y: -3.5, R: 10.7, achata: 0.48, grossura: 3.4, parede: PAREDE, alto: 22, sem: 9912 })
      alvoEncostado(q, { x: 11.6, y: -3, R: 9.2, achata: 0.62, grossura: 3, parede: PAREDE, alto: 17, sem: 9913, aneis: SO_O_MEIO, gasta: 0.19, furos: [[-3.8, 1.6], [2.2, 3.6], [4.8, -2.6]] })
      tabua(q, { x: 0.2, y: 4, ang: 0 }, [21.6, 1.35], 9914, 3, 1.06)
      flechaCravada(q, { x: -14.6, y: -3.8, ang: PARA_A_PAREDE - 0.16 }, 12.2, 9915)
    })
  },
  caido: (c, cena) => {
    treino(c, cena, (q) => {
      // O pé quebrou na queda: a travessa, meio embaixo do disco. Com o toco pregado nela, a tábua virava um martelo.
      tabuaPartida(q, { x: 13.6, y: -5.6, ang: 0.42 }, [7.6, 1.5], 9921)
      alvoDeitado(q, { x: -3.6, y: 5.6, R: 16.4, achata: 1, sem: 9922, gasta: 0.13, furos: [[-3.4, 5.6], [-9.6, -2.6], [1.4, 3], [2.4, -9.6]] }, -0.3, MORDIDA)
      // A última volta abriu na mordida e ficou no chão, ainda quase no lugar: curvada para longe, virava um rabo.
      voltaSolta(q, [[11.6, 3.2], [13.4, 7], [13.9, 11], [12.6, 15.4], [10, 18.8]], 9926)
      fiapos(q, [[8.6, 12.6, 5.5, 0.95], [9.6, 11, 5.5, 0.6], [10.4, 9.4, 5, 0.3], [7.4, 14.6, 5, 1.25], [8.8, 20.2, 4.5, 2], [10.2, 20.6, 4, 1.5], [17.4, 14.6, 5, 0.7]])
      // A flecha que ficou sai por cima da beira: no meio, as penas vermelhas sumiam no olho vermelho.
      flechaCravada(q, { x: -9.2, y: 10.2, ang: -0.76 }, 12.6, 9924)
    })
  },
  umaFlecha: (c, cena) => {
    treino(c, cena, (q) => flecha(q, { x: 0, y: 0, ang: 0 }, 9931))
  },
  tresFlechas: (c, cena) => {
    treino(c, cena, (q) => {
      // Os cruzamentos caem nas hastes: ponta debaixo de pena não se lê.
      flecha(q, { x: 1.4, y: 5, ang: -0.14 }, 9941, { falha: 0.36 })
      flecha(q, { x: 0, y: -3.5, ang: 2.85 }, 9942, { pena: PENA_PARDA })
      flecha(q, { x: -1.5, y: 0, ang: 0.66 }, 9943, { falha: 0.62 })
    })
  },
}
