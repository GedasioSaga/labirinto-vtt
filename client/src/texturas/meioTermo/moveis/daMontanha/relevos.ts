/**
 * A CRISTA DE CADA TAMANHO DA MONTANHA (16/11/2026), tirada de `montanha.ts` na Fase 3 da arrumação (11/12/2026) sem
 * mudar nada: os cumes e os colos da pequena, da média e da grande, em fração da caixa.
 */

// ---------- a crista de cada tamanho ----------

/** Um ponto da crista principal: onde fica (fração da meia caixa), a altura (casas) e a meia largura do pé ali (fração do raio médio). */
interface PontoDaCrista {
  readonly x: number
  readonly y: number
  readonly altura: number
  readonly largura: number
}

export interface Relevo {
  readonly nome: 'pequena' | 'media' | 'grande'
  readonly casasW: number
  readonly casasH: number
  readonly semente: number
  /** A crista de uma ponta à outra; as pontas são baixas (a serra desce até o pé), os cumes são os picos da lista. */
  readonly crista: readonly PontoDaCrista[]
  /** Quantos esporões de cada lado da crista (cada cume ganha um de cada lado; o resto se espalha entre eles). */
  readonly esporoes: number
}

/**
 * Os três relevos. A crista é uma linha só, levemente torta e fora do centro: um cume na pequena, dois na média,
 * três na grande (o mais alto no meio, os outros dois de alturas diferentes), com colos bem mais baixos entre eles.
 * A largura do pé acompanha a altura, então o maciço é compacto e não tem lobo.
 */
export const RELEVOS: Readonly<Record<Relevo['nome'], Relevo>> = {
  pequena: {
    nome: 'pequena',
    casasW: 4,
    casasH: 4,
    semente: 11,
    esporoes: 3,
    crista: [
      { x: -0.56, y: 0.28, altura: 0.25, largura: 0.42 },
      { x: -0.28, y: 0.1, altura: 0.9, largura: 0.74 },
      { x: 0.06, y: -0.1, altura: 1.45, largura: 0.84 },
      { x: 0.38, y: -0.16, altura: 0.85, largura: 0.72 },
      { x: 0.58, y: -0.02, altura: 0.22, largura: 0.42 },
    ],
  },
  media: {
    nome: 'media',
    casasW: 6,
    casasH: 6,
    semente: 23,
    esporoes: 5,
    crista: [
      { x: -0.66, y: 0.26, altura: 0.25, largura: 0.34 },
      { x: -0.38, y: 0.1, altura: 1.6, largura: 0.7 },
      { x: -0.08, y: 0.02, altura: 1.1, largura: 0.76 },
      { x: 0.22, y: -0.1, altura: 2.2, largura: 0.8 },
      { x: 0.5, y: 0.0, altura: 1.2, largura: 0.7 },
      { x: 0.66, y: 0.16, altura: 0.25, largura: 0.34 },
    ],
  },
  grande: {
    nome: 'grande',
    casasW: 10,
    casasH: 8,
    semente: 37,
    esporoes: 8,
    crista: [
      { x: -0.74, y: 0.26, altura: 0.3, largura: 0.3 },
      { x: -0.52, y: 0.1, altura: 2.3, largura: 0.6 },
      { x: -0.28, y: -0.02, altura: 1.5, largura: 0.6 },
      { x: -0.03, y: -0.1, altura: 3.2, largura: 0.72 },
      { x: 0.25, y: -0.04, altura: 1.7, largura: 0.6 },
      { x: 0.5, y: 0.06, altura: 2.6, largura: 0.6 },
      { x: 0.74, y: 0.22, altura: 0.3, largura: 0.3 },
    ],
  },
}
