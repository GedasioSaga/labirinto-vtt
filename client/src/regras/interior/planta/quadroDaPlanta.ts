import type { Lado } from '../gradeDaSala'

/*
 * O QUADRO DA PLANTA: o gerador pensa sempre com a entrada embaixo. No quadro local, `x` corre ao longo da parede da
 * porta (largura `W`) e `y` vai da porta (0, a frente) para o fundo (`H - 1`). O espelho troca a esquerda pela direita.
 * Daqui à grade da casa e de volta, casa por casa (girar e espelhar não muda distância nem canto).
 */

/** O retângulo das casas da casa na grade, em casas. */
export interface CaixaNaGrade {
  readonly c0: number
  readonly l0: number
  readonly largura: number
  readonly altura: number
}

export interface QuadroDaPlanta {
  readonly W: number
  readonly H: number
  readonly colunas: number
  readonly caixa: CaixaNaGrade
  /** O lado da grade em que fica a porta da rua: vira o "sul" do quadro. */
  readonly lado: Lado
  readonly espelho: boolean
}

export function quadroDaPlanta(colunas: number, caixa: CaixaNaGrade, lado: Lado, espelho: boolean): QuadroDaPlanta {
  const deitado = lado === 'leste' || lado === 'oeste'
  return { W: deitado ? caixa.altura : caixa.largura, H: deitado ? caixa.largura : caixa.altura, colunas, caixa, lado, espelho }
}

/** A casa (x, y) do quadro, como índice da grade. */
export function daPlantaAGrade(q: QuadroDaPlanta, x: number, y: number): number {
  const xm = q.espelho ? q.W - 1 - x : x
  const { largura: CW, altura: CH } = q.caixa
  let c: number
  let l: number
  if (q.lado === 'sul') {
    c = xm
    l = CH - 1 - y
  } else if (q.lado === 'norte') {
    c = CW - 1 - xm
    l = y
  } else if (q.lado === 'leste') {
    l = xm
    c = CW - 1 - y
  } else {
    l = CH - 1 - xm
    c = y
  }
  return (q.caixa.l0 + l) * q.colunas + q.caixa.c0 + c
}

/** O índice da grade, como casa (x, y) do quadro; fora da caixa = `null`. */
export function daGradeAPlanta(q: QuadroDaPlanta, indice: number): { x: number; y: number } | null {
  const c = (indice % q.colunas) - q.caixa.c0
  const l = Math.floor(indice / q.colunas) - q.caixa.l0
  const { largura: CW, altura: CH } = q.caixa
  if (c < 0 || l < 0 || c >= CW || l >= CH) return null
  let xm: number
  let y: number
  if (q.lado === 'sul') {
    xm = c
    y = CH - 1 - l
  } else if (q.lado === 'norte') {
    xm = CW - 1 - c
    y = l
  } else if (q.lado === 'leste') {
    xm = l
    y = CW - 1 - c
  } else {
    xm = CH - 1 - l
    y = c
  }
  return { x: q.espelho ? q.W - 1 - xm : xm, y }
}
