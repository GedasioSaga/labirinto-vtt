/**
 * PINHEIRO VISTO DE CIMA (22/12/2026): o cone da mata fria olhado do alto, em saias de galho. O `pinheiro` de sempre é
 * de lado; este é o de cima, para o mapa em que tudo é visto do alto. Como lê a 25% de zoom: uma estrela verde-garrafa
 * de beira picada, com a ponta clara fora do centro.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { porPinheiro, type CoresDoPinheiro, type Pinheiro, type Saia } from './_pinheirosDeCima'
import { carimboPintado, type CarimboPintado } from './pintura'

const PX_DA_CASA = 56

const GARRAFA: CoresDoPinheiro = {
  escada: ['#1e5e48', '#267056', '#328664', '#469c75', '#67b389', '#9bd0a5'].map(rgb),
  marrom: rgb('#525a42'),
  nervura: rgb('#aed6ae'),
  piso: rgb('#1d4a3c'),
}
const ESMERALDA: CoresDoPinheiro = {
  escada: ['#286a42', '#307e4b', '#3f9459', '#57aa69', '#7cc082', '#acd8a2'].map(rgb),
  marrom: rgb('#5e6a44'),
  nervura: rgb('#c4e2ae'),
  piso: rgb('#235038'),
}

/** Entre as duas, e mais quente: o pinheiro velho. */
const ESMERALDA_ESCURA: CoresDoPinheiro = {
  escada: ['#26604a', '#2d6e52', '#387f5c', '#4a946b', '#68ab7e', '#97c79c'].map(rgb),
  marrom: rgb('#5a5a3e'),
  nervura: rgb('#b4d4a8'),
  piso: rgb('#214a3a'),
}

const SAIAS: readonly Saia[] = [
  { raio: 1, galhos: [13, 15], largura: 0.21, tom: 0.4 },
  { raio: 0.79, galhos: [12, 13], largura: 0.2, tom: 1.1 },
  { raio: 0.57, galhos: [10, 11], largura: 0.18, tom: 1.9 },
  { raio: 0.36, galhos: [8, 9], largura: 0.145, tom: 2.9 },
  { raio: 0.18, galhos: [6, 7], largura: 0.09, tom: 4 },
]
/** O fino: saias curtas e juntas, de poucos galhos, como o abeto novo no meio dos outros. */
const SAIAS_CURTAS: readonly Saia[] = [
  { raio: 1, galhos: [10, 11], largura: 0.23, tom: 0.7 },
  { raio: 0.83, galhos: [9, 10], largura: 0.23, tom: 1.3 },
  { raio: 0.65, galhos: [8, 9], largura: 0.21, tom: 2 },
  { raio: 0.46, galhos: [7, 8], largura: 0.18, tom: 2.8 },
  { raio: 0.25, galhos: [6, 6], largura: 0.12, tom: 3.9 },
]
/** O largo: o pinheiro velho, com saias de tamanho desigual e galhos compridos saindo da roda. */
const SAIAS_LARGAS: readonly Saia[] = [
  { raio: 1, galhos: [13, 14], largura: 0.22, tom: 0.6 },
  { raio: 0.78, galhos: [12, 13], largura: 0.21, tom: 1.2 },
  { raio: 0.62, galhos: [10, 11], largura: 0.18, tom: 1.9 },
  { raio: 0.37, galhos: [8, 9], largura: 0.14, tom: 3 },
  { raio: 0.16, galhos: [5, 6], largura: 0.075, tom: 4.1 },
]

function pinheiro(id: string, nome: string, casas: number, p: Omit<Pinheiro, 'raio'>): CarimboPintado {
  const inteiro: Pinheiro = { ...p, raio: (casas * PX_DA_CASA) / 2 - 1 }
  return carimboPintado({
    id,
    nome,
    casas,
    altura: 3.5,
    sombra: 'deitada',
    montar: (c, cena) => {
      porPinheiro(c, cena, inteiro)
    },
  })
}

export const carimbo = pinheiro('pinheiro-de-cima', 'Pinheiro visto de cima', 3, { cores: GARRAFA, saias: SAIAS, desvio: [24, 36], desigual: 0.14, torta: 0.07 })
export const esmeralda = pinheiro('pinheiro-de-cima-esmeralda', 'Pinheiro esmeralda visto de cima', 3, { cores: ESMERALDA, saias: SAIAS, desvio: [24, 36], desigual: 0.14, torta: 0.07, salto: 11 })
export const fino = pinheiro('pinheiro-de-cima-fino', 'Pinheiro fino visto de cima', 2.2, { cores: GARRAFA, saias: SAIAS_CURTAS, desvio: [20, 27], desigual: 0.16, torta: 0.05 })
export const largo = pinheiro('pinheiro-de-cima-largo', 'Pinheiro velho visto de cima', 3.5, { cores: ESMERALDA_ESCURA, saias: SAIAS_LARGAS, desvio: [26, 42], desigual: 0.26, torta: 0.1 })

export const paleta: readonly Rgb[] = [GARRAFA, ESMERALDA, ESMERALDA_ESCURA].flatMap((c) => [...c.escada, c.marrom, c.nervura])
