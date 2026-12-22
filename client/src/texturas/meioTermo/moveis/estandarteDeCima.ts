/**
 * ESTANDARTE DE PAREDE VISTO DO ALTO (22/12/2026, item 16 do goal, família Muro de castelo): o pano com um sinal, pendurado do
 * varão, em par dos lados de uma porta ou um por viga do salão. O estandarte de pé e a tapeçaria são desenhados de frente;
 * este é visto do alto, como o resto do mapa.
 *
 * ONDE VAI: a parede é o lado de CIMA da pegada, onde ficam os ganchos do varão. O pano cai para baixo.
 *
 * Como lê a 25% de zoom: uma tira de cor de ponta em bico, com um borrão de ouro no meio, presa num pau. O pano troca de cor; no
 * pano claro o bordado sai escuro. As outras versões (`versoes/estandarteDeCimaVersoes.ts`) trocam a ponta, o porte e o sinal.
 *
 * Materiais: `pano` (a cor), `madeira` (o varão) e `metal` (as ponteiras e os ganchos).
 */
import type { Ponto } from './formas'
import type { MontarMovel } from './contexto'
import { porAlcas, porPano, porVarao, TORRE, type Dobra } from './apoioDoEstandarteDeCima'

/** A altura do varão na pegada de partida (px) e onde o pano começa. */
export const VARAO = -35.8
/** Onde as quatro alças seguram o pano. */
export const ALCAS = [-16.8, -5.6, 5.6, 16.8] as const
/** O pano: a meia largura em cima e no pé dos lados. */
const EM_CIMA = 20.4
const NO_PE = 17.4

/** A beira de cima, que cede um pouco entre uma alça e outra. */
export const BEIRA_DE_CIMA: readonly Ponto[] = [[-EM_CIMA, -32.6], [-16.8, -33.4], [-11.2, -31.4], [-5.6, -33.4], [0, -31.4], [5.6, -33.4], [11.2, -31.4], [16.8, -33.4], [EM_CIMA, -32.6]]

/** Os dois lados do pano, que afinam até o pé: da direita de cima para baixo, e da esquerda de baixo para cima. */
export function lados(pe: number): { desce: Ponto[]; sobe: Ponto[] } {
  const alto = -32.6
  const em = (t: number): number => EM_CIMA + (NO_PE - EM_CIMA) * t
  const y = (t: number): number => alto + (pe - alto) * t
  const onda = [0.3, 0.55, 0.8].map((t, i) => [em(t) + (i === 1 ? -0.7 : 0.5), y(t)] as const)
  return {
    desce: [...onda.map(([a, b]): Ponto => [a, b]), [NO_PE, pe]],
    sobe: [[-NO_PE, pe], ...onda.map(([a, b]): Ponto => [-a + 0.6, b]).reverse()],
  }
}

/** Três dobras que abrem para baixo, fora do meio, onde está o sinal. */
export const DOBRAS: readonly Dobra[] = [
  { emCima: -12.4, embaixo: -11, meia: 3.4, forca: 0.62 },
  { emCima: 3.4, embaixo: 1.6, meia: 3.6, forca: 0.44 },
  { emCima: 14.2, embaixo: 11.6, meia: 3.2, forca: 0.6 },
]

export const montarEstandarteDeCima: MontarMovel = (c, cena) => {
  const { desce, sobe } = lados(24)
  porPano(c, cena, { contorno: [...BEIRA_DE_CIMA, ...desce, [0, 40.6], ...sobe], alto: VARAO, pe: 40, dobras: DOBRAS, sem: 401, sinal: { marca: TORRE, x: 0, y: -2, k: 1.02 }, galao: true })
  porVarao(c, cena, VARAO)
  porAlcas(c, cena, VARAO, ALCAS)
}
