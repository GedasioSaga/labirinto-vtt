import type { Ponto } from '../../regras/canhao'

/** Uma caixa por cima do mapa (a barra, a carta do tiro), em px do canvas. */
export interface Caixa extends Ponto {
  readonly largura: number
  readonly altura: number
}

export const ALTURA_DA_PILULA = 24
/** Do anel ao meio da pílula. */
const DO_ANEL = 22
/** Entre a pílula e a caixa ou a beira da tela. */
const FOLGA = 8

/**
 * O meio da pílula do motivo da recusa: em cima do anel da mira; se a barra ou uma carta cobre esse lugar, embaixo dele; se
 * também está coberto, logo abaixo de uma das caixas. Nada livre = em cima, como sem caixa nenhuma.
 */
export function lugarDaPilula(anel: Ponto, raio: number, largura: number, tela: Pick<Caixa, 'largura' | 'altura'>, caixas: readonly Caixa[]): Ponto {
  const meia = ALTURA_DA_PILULA / 2
  const x = Math.max(largura / 2 + FOLGA, Math.min(anel.x, tela.largura - largura / 2 - FOLGA))
  const livre = (y: number) =>
    y - meia >= 0 && y + meia <= tela.altura && caixas.every((c) => x + largura / 2 <= c.x || x - largura / 2 >= c.x + c.largura || y + meia <= c.y || y - meia >= c.y + c.altura)
  const abaixoDasCaixas = caixas.map((c) => c.y + c.altura + FOLGA + meia).sort((a, b) => a - b)
  return { x, y: [anel.y - raio - DO_ANEL, anel.y + raio + DO_ANEL, ...abaixoDasCaixas].find(livre) ?? anel.y - raio - DO_ANEL }
}
