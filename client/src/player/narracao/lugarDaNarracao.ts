/**
 * O LUGAR DA FRASE (26/12/2026): no alto e no meio, desviando do que ela não pode cobrir (o placar do jogo aberto, a barra do
 * canhão, a REAÇÃO, o cartão de pista). Pura: quem mede a tela é `NarracaoNaTela.tsx`.
 */
export interface Retangulo {
  x: number
  y: number
  largura: number
  altura: number
}

export interface Medida {
  largura: number
  altura: number
}

/** Da borda da tela, e do que ela desvia. */
const MARGEM_PX = 24
const FOLGA_PX = 12
/** A frase é do alto: o pé dela não passa desta fração da tela. */
const ATE_ONDE = 0.62
/** Quanto vale sair do meio, contra descer: um painel de um lado só não manda a frase para o meio da tela. */
const PESO_DO_LADO = 0.35
/** Quanto custa cada px por cima do painel aberto: só vai para lá quando não há outro lugar. */
const PESO_DO_PAINEL = 0.5

const livre = (x: number, y: number, caixa: Medida, obstaculos: readonly Retangulo[]): boolean =>
  obstaculos.every((o) => x >= o.x + o.largura + FOLGA_PX || x + caixa.largura + FOLGA_PX <= o.x || y >= o.y + o.altura + FOLGA_PX || y + caixa.altura + FOLGA_PX <= o.y)

/**
 * O canto de cima à esquerda da frase, ou `null` se não cabe na parte de cima. Só olha os lugares que podem ser o melhor:
 * o alto e o meio, e a beira de cada obstáculo. `desde` = onde o mapa livre começa (depois do painel aberto): o meio é o dele.
 */
export function lugarDaNarracao(tela: Medida, caixa: Medida, obstaculos: readonly Retangulo[], desde = 0): { x: number; y: number } | null {
  const sobra = tela.largura - desde - caixa.largura
  const meio = sobra >= 2 * MARGEM_PX ? desde + sobra / 2 : (tela.largura - caixa.largura) / 2
  const xMax = tela.largura - MARGEM_PX - caixa.largura
  const xs = [meio, ...obstaculos.flatMap((o) => [o.x + o.largura + FOLGA_PX, o.x - FOLGA_PX - caixa.largura])].filter((x) => x === meio || (x >= MARGEM_PX && x <= xMax))
  const ys = [MARGEM_PX, ...obstaculos.map((o) => o.y + o.altura + FOLGA_PX)].filter((y) => y >= MARGEM_PX && y + caixa.altura <= tela.altura * ATE_ONDE)
  const custo = ({ x, y }: { x: number; y: number }): number => y + Math.abs(x - meio) * PESO_DO_LADO + Math.max(0, desde - x) * PESO_DO_PAINEL
  const lugares = ys.flatMap((y) => xs.map((x) => ({ x, y }))).filter(({ x, y }) => livre(x, y, caixa, obstaculos))
  const melhor = lugares.reduce<{ x: number; y: number } | null>((atual, lugar) => (atual === null || custo(lugar) < custo(atual) ? lugar : atual), null)
  return melhor === null ? null : { x: Math.round(melhor.x), y: Math.round(melhor.y) }
}
