/**
 * A VISÃO NO FIO (R0.3, envio menor): o polígono da visão de uma tela sai com os pontos em pixel inteiro do mundo.
 *
 * A medida de 14/12 (`docs/desempenho/rotina-r03/RELATORIO.md`) achou a `vision` como o maior pedaço do envio que leva
 * a vida: cada ponto do raio vinha com 13 casas decimais, e o gzip quase não comprime isso. Meio pixel do mundo não se
 * vê na névoa da jogadora; o ponto repetido que o arredondamento cria sai junto.
 *
 * Só o que SAI muda: a sessão segue com a visão exata (o recorte, os patches e o espelho das janelas a usam), e a
 * visão vai inteira em cada tela que a muda, então a página nunca soma um erro sobre o outro. Puro; quem chama é
 * `net/ponte/saidaNaPonte.ts`.
 */
import type { RegionPoint } from '../../types/map'

/** Um anel com os pontos em pixel inteiro, sem o ponto que repete o anterior. */
function anelInteiro(anel: readonly RegionPoint[]): RegionPoint[] {
  const saida: RegionPoint[] = []
  for (const p of anel) {
    const x = Math.round(p.x)
    const y = Math.round(p.y)
    const antes = saida[saida.length - 1]
    if (antes !== undefined && antes.x === x && antes.y === y) continue
    saida.push({ x, y })
  }
  return saida
}

/** Os anéis da visão em pixel inteiro (o anel que ficou com menos de 3 pontos não cobre nada e sai). */
export function visaoInteira(visao: readonly (readonly RegionPoint[])[]): RegionPoint[][] {
  return visao.map(anelInteiro).filter((anel) => anel.length >= 3)
}

/**
 * A mensagem como vai ao fio: a tela inteira (`snapshot`) e o `patch` com a visão em pixel inteiro; o resto sai como
 * veio (a mesma referência).
 */
export function comAVisaoNoFio<M extends { type: string }>(msg: M): M {
  if (msg.type !== 'snapshot' && msg.type !== 'patch') return msg
  const visao: unknown = Reflect.get(msg, 'vision')
  if (!Array.isArray(visao)) return msg
  return { ...msg, vision: visaoInteira(visao) }
}
