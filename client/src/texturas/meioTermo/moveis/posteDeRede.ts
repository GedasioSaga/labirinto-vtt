/**
 * POSTE DE REDE visto de cima (lote M3 da Cidade viva, 28/12/2026): o poste alto de concreto da rua, com a travessa e os quatro
 * isoladores. É pintado como o Poste de fio da Marinha: o pé embaixo e a travessa em cima, como se ele deitasse um pouco para o
 * norte, e igual nas duas vistas, porque o fio esticado não sobe na 3/4.
 *
 * O Fio esticado prende aqui: a travessa fica 0,13 casa acima do meio e os isoladores caem nos quatro cabos (`lib/mobilia/fio.ts`,
 * `TRAVESSA_ACIMA` e `CABOS`). Quem mudar um muda o outro. Material: nenhum. Com transformador e quebrado moram em
 * `versoes/posteDeRedeVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { GRAFITE } from './apoioDaDelegacia'
import { ACO, BRANCO_GELO, comObra, type Obra } from './apoioDaLoja'
import { G, type MontarMovel } from './contexto'
import { caixa, capsula, elipse, poligono, type Ponto } from './formas'
import { ruido } from './motor'

export const PEGADA_DO_POSTE: Ponto = [0.5 * G, 0.5 * G]
export const CONCRETO_DO_POSTE: Rgb = [0xb0, 0xac, 0xa2]
/** A travessa, em px acima do meio (0,13 casa), e os isoladores (0,2 e 0,353 casa). */
export const Y_DA_TRAVESSA = -0.13 * G
export const X_DOS_ISOLADORES = [-0.353 * G, -0.2 * G, 0.2 * G, 0.353 * G] as const

const grao = (x: number, y: number, s: Float32Array): void => { s[3] += ruido(x * 0.4, y * 0.25) * 0.07 }

/** O pé no calçamento e o corpo do poste, que afina para cima. */
export function porCorpoDoPoste(o: Obra): void {
  o.sombra(elipse(0, 14, 4, 4), 66, 0.26)
  o.sombra(capsula(-21, 14, 21, 14, 2), 66, 0.18, true)
  o.chapa(elipse(0, 14, 9.4, 9), 0.2, [0x92, 0x8c, 0x80], 1, { camada: 1, pincel: grao })
  o.chapa(poligono([[-4.8, 14.6], [4.8, 14.6], [3.4, Y_DA_TRAVESSA], [-3.4, Y_DA_TRAVESSA]]), 1, CONCRETO_DO_POSTE, 2, {
    camada: 2, bisel: 1.6, contorno: 0.36,
    pincel: (x, y, s) => { grao(x, y, s); s[3] -= x > 1.6 ? 0.1 : 0; if (Math.abs(y - 3) < 0.7 || Math.abs(y - 9) < 0.7) s[3] -= 0.16 },
  })
  o.chapa(elipse(0, 14.4, 5, 2.2), 1.2, [0x8a, 0x86, 0x7c], 3, { camada: 2, alfa: 0.5, contorno: 0 })
}

/** Um isolador de louça na travessa, com o pino. */
export function porIsolador(o: Obra, x: number, y: number, n: number): void {
  o.chapa(elipse(x, y, 3.7, 3.7), 8, [0x8c, 0x5e, 0x4a], 20 + n, { camada: 5, bisel: 1.2, contorno: 0.4 })
  o.chapa(elipse(x - 0.2, y - 0.3, 2.2, 2.2), 8.4, [0xb4, 0x80, 0x66], 21 + n, { camada: 5, bisel: 1, contorno: 0.2 })
  o.chapa(elipse(x - 0.2, y - 0.3, 0.9, 0.9), 8.8, BRANCO_GELO, 22 + n, { camada: 5, contorno: 0.3 })
}

/** A travessa de concreto com as duas mãos-francesas. */
export function porTravessa(o: Obra): void {
  for (const lado of [-1, 1]) o.chapa(capsula(0, 3, lado * 13, Y_DA_TRAVESSA + 1, 0.9), 4, ACO, 5, { camada: 3 })
  o.chapa(caixa(-24.4, Y_DA_TRAVESSA - 3, 24.4, Y_DA_TRAVESSA + 3, 0.8), 6, [0xa0, 0x84, 0x64], 6, { camada: 4, bisel: 1.2, contorno: 0.36, pincel: (x, y, s) => { s[3] += ruido(x * 0.08, y * 0.9) * 0.12 } })
}

export const montarPosteDeRede: MontarMovel = (c, cena) => comObra(c, cena, PEGADA_DO_POSTE, (o) => {
  porCorpoDoPoste(o)
  porTravessa(o)
  X_DOS_ISOLADORES.forEach((x, i) => porIsolador(o, x, Y_DA_TRAVESSA, i * 3))
  o.chapa(elipse(0, Y_DA_TRAVESSA, 4.2, 4), 9, CONCRETO_DO_POSTE, 40, { camada: 5, bisel: 1.6, contorno: 0.36, pincel: grao })
  o.chapa(elipse(0, Y_DA_TRAVESSA, 1.2, 1.2), 9.4, GRAFITE, 41, { camada: 5 })
})
