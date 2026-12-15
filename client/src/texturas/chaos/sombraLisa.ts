import { empacotar, fbm, hash, luz, rgb, type Rgb } from '../ruido'

/**
 * SOMBRA LISA: não é chão. É para pintar sombra POR CIMA de outro chão, com força de 0,3 a 0,5: a sombra comprida de uma
 * torre, a de um paredão, a de uma cúpula. Uma cor só, quase preta e arroxeada, sem junta, sem mancha e sem desenho
 * nenhum. Quem se lê é o chão de baixo, escurecido.
 *
 * Cor chapada de verdade, numa área de cinquenta casas, vira recorte de papel. Por isso a luz anda menos de 2% de uma
 * ponta à outra do ladrilho, numa onda do tamanho de meia sala, e um grão de meio nível desmancha o degrau entre um tom
 * e o vizinho. Nenhum dos dois se vê sozinho.
 */

const SEMENTE = 15360
const SOMBRA: Rgb = rgb('#0e0b12')
/** A onda larga: quantas cabem no lado do ladrilho (a cada quatro casas) e quanto da própria cor ela tira ou põe. */
const ONDA = { vezes: 2, oitavas: 1, quanto: 0.16 } as const
/** O grão, em níveis de cor para cada lado, e a malha dele: um ponto por pixel do ladrilho. */
const GRAO = { niveis: 0.5, malha: 1024 } as const

function naVolta(t: number): number {
  return t - Math.floor(t)
}

/** A cor da sombra lisa no ponto (u, v) do ladrilho. */
export function texturaSombraLisa(u: number, v: number): number {
  const uu = naVolta(u)
  const vv = naVolta(v)
  const onda = Math.max(-1, Math.min(1, fbm(uu, vv, ONDA.vezes, ONDA.oitavas, SEMENTE)))
  const [r, g, b] = luz(SOMBRA, onda * ONDA.quanto)
  const grao = (hash(Math.floor(uu * GRAO.malha), Math.floor(vv * GRAO.malha), SEMENTE + 1) - 0.5) * 2 * GRAO.niveis
  return empacotar([r + grao, g + grao, b + grao])
}
