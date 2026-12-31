/**
 * O CASTELO da cidade murada, com as medidas do protótipo aprovado: a volta de oito lados com ameias, uma torre em cada quina, o portão aberto na
 * frente, a torre grande colada na sala e as duas alas do pátio, tudo coberto de ardósia. É um monumento como os da capital: a parede barra, e os
 * prédios têm porta. O desenho é o do tamanho de catálogo, 36 por 36. Puro.
 */
import type { Canteiro, Cor } from '../imperio/tiposDasObras'

const LADOS = 8
/** Do meio até a quina da volta, e até o meio de um lado dela. */
const ATE_A_QUINA = 14.6
const ATE_O_LADO = ATE_A_QUINA * Math.cos(Math.PI / LADOS)
const COMPRIDO = 2 * ATE_A_QUINA * Math.sin(Math.PI / LADOS)
const [GROSSURA, VAO_DO_PORTAO] = [2.6, 4]
/** Em alturas de parede: a volta, a passarela do portão, as torres, a sala e as alas. */
const [MURO, POR_CIMA_DO_PORTAO, TORRE, TORRE_DE_DENTRO, TORRE_GRANDE, SALA, ALA] = [5, 3.6, 7, 9, 12, 7.5, 5]

const PEDRA: Cor = [168, 162, 150]
const LAJE: Cor = [186, 178, 162]
const CHAPEU: Cor = [92, 102, 112]
const [ARDOSIA_ESCURA, ARDOSIA]: readonly [Cor, Cor] = [[91, 102, 112], [111, 124, 136]]

/** O chapéu redondo, um pouco mais largo que a torre. */
const torre = (k: Canteiro, u: number, v: number, raio: number, alto: number): void => k.corpo('cupula', u, v, raio * 2.08, raio * 2.08, alto, { f: 1, tom: CHAPEU, cumeeira: CHAPEU, gomos: 10 })

export function castelo(k: Canteiro): void {
  for (const [w, d] of [[24, 10], [10, 24], [18, 18]]) k.piso('lajota', 0, 0, w, d, { tom: LAJE })
  for (let lado = 0; lado < LADOS; lado += 1) {
    const rumo = (lado / LADOS) * Math.PI * 2
    const muro = (aoLado: number, comprido: number, z0 = 0): void =>
      k.corpo('plano', -Math.sin(rumo) * ATE_O_LADO + Math.cos(rumo) * aoLado, Math.cos(rumo) * ATE_O_LADO + Math.sin(rumo) * aoLado, comprido, GROSSURA, MURO, { giro: rumo, tom: PEDRA, ameias: true, z0 })
    if (lado !== 0) muro(0, COMPRIDO)
    else {
      const pedaco = (COMPRIDO - VAO_DO_PORTAO) / 2
      k.dosLados((s) => muro((s * (VAO_DO_PORTAO + pedaco)) / 2, pedaco))
      muro(0, VAO_DO_PORTAO, POR_CIMA_DO_PORTAO)
    }
  }
  for (let quina = 0; quina < LADOS; quina += 1) {
    const rumo = ((quina + 0.5) / LADOS) * Math.PI * 2
    torre(k, -Math.sin(rumo) * ATE_A_QUINA, Math.cos(rumo) * ATE_A_QUINA, 2.3, TORRE)
  }
  k.corpo('telha', 0, -4.4, 13, 9.6, SALA, { aguas: 4, tom: ARDOSIA_ESCURA, cumeeira: ARDOSIA })
  k.dosLados((s) => {
    k.corpo('telha', s * 8.2, 5.4, 4.2, 8, ALA, { aguas: 2, tom: ARDOSIA, cumeeira: ARDOSIA_ESCURA })
    torre(k, s * 6.6, -9.4, 1.55, TORRE_DE_DENTRO)
    torre(k, s * 6.6, 0.6, 1.55, TORRE_DE_DENTRO)
  })
  torre(k, 0, -4.4, 3.7, TORRE_GRANDE)
}
