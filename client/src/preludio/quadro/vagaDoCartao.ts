/**
 * ONDE ENTRA O CARTÃO POSTO SEM ARRASTAR (o clique na gaveta, Shift+Enter na
 * busca), sem tela: o meio da vista, ou a vaga livre mais perto dele. Quem já
 * se liga a um cartão do quadro entra ao lado dele com o vão da seta: encostado,
 * a seta sumia e o rótulo quebrava no meio da palavra ("aliad / o de").
 */

export interface Caixa {
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
}

export interface CartaoLigado {
  readonly caixa: Caixa
  /** O que a seta entre os dois vai dizer. */
  readonly rotulo: string
}

type Ponto = { readonly x: number; readonly y: number }

/** O tamanho em que todo cartão entra. */
export const CARTAO = { w: 240, h: 320 } as const
const FOLGA = 32
const ANEIS = 3
/** A letra da seta do tldraw (tamanho M, mão livre), na média, em px da página. */
const LARGURA_DA_LETRA = 11.5
/** O que o tldraw tira do vão antes de quebrar o rótulo (as pontas, a folga de cada lado e a borda dele). */
const SOBRA_DA_SETA = 104
/** De cima para baixo o rótulo fica deitado no meio: basta ver a linha dos dois lados dele. */
const VAO_EM_PE = 132

/** O vão que a seta com este rótulo pede, de lado (`x`) e de cima para baixo (`y`). */
export function espacoDaSeta(rotulo: string): Ponto {
  return { x: Math.round(Math.max(rotulo.length, 4) * LARGURA_DA_LETRA + SOBRA_DA_SETA), y: VAO_EM_PE }
}

export function vagaDoCartao(centro: Ponto, ocupadas: readonly Caixa[], ligados: readonly CartaoLigado[]): Ponto {
  const livre = ({ x, y }: Ponto) =>
    ocupadas.every((caixa) => x + CARTAO.w / 2 + FOLGA / 2 <= caixa.minX || x - CARTAO.w / 2 - FOLGA / 2 >= caixa.maxX || y + CARTAO.h / 2 + FOLGA / 2 <= caixa.minY || y - CARTAO.h / 2 - FOLGA / 2 >= caixa.maxY)
  const distancia = (ponto: Ponto) => Math.hypot(ponto.x - centro.x, ponto.y - centro.y)
  const maisPerto = (vagas: readonly Ponto[]) => [...vagas].sort((a, b) => distancia(a) - distancia(b)).find(livre)

  const aoLado = ligados.flatMap(({ caixa, rotulo }) => {
    const vao = espacoDaSeta(rotulo)
    const meio = { x: (caixa.minX + caixa.maxX) / 2, y: (caixa.minY + caixa.maxY) / 2 }
    return [
      { x: caixa.maxX + vao.x + CARTAO.w / 2, y: meio.y },
      { x: caixa.minX - vao.x - CARTAO.w / 2, y: meio.y },
      { x: meio.x, y: caixa.maxY + vao.y + CARTAO.h / 2 },
      { x: meio.x, y: caixa.minY - vao.y - CARTAO.h / 2 },
    ]
  })
  const grade: Ponto[] = []
  // Com ligação, a grade também abre: o cartão que não coube ao lado não pode voltar a encostar.
  const [passoX, passoY] = ligados.length === 0 ? [CARTAO.w + FOLGA, CARTAO.h + FOLGA] : [CARTAO.w + espacoDaSeta('').x, CARTAO.h + VAO_EM_PE]
  for (let i = -ANEIS; i <= ANEIS; i += 1) for (let j = -ANEIS; j <= ANEIS; j += 1) grade.push({ x: centro.x + i * passoX, y: centro.y + j * passoY })
  return maisPerto(aoLado) ?? maisPerto(grade) ?? centro
}
