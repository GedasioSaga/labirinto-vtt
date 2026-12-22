/** O QUE CHEGA EM CADA CASA DA GRADE (22/12/2026, item 22): a pergunta "o que há neste ponto?" sem varrer o mapa inteiro. Pura. */

export interface CaixaNoMapa {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

export interface PorCasa<T> {
  /** Os itens cuja caixa encosta nas casas que `caixa` cobre (o mesmo item pode vir mais de uma vez). */
  em(caixa: CaixaNoMapa): readonly T[]
  readonly vazio: boolean
}

/** Colunas por linha na chave da casa: passa de qualquer mapa, e a coluna negativa não repete chave. */
const COLUNAS_NA_CHAVE = 2 ** 20

export function caixaDosPontos(pontos: readonly { readonly x: number; readonly y: number }[]): CaixaNoMapa {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { x, y } of pontos) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  return { minX, minY, maxX, maxY }
}

/** `chaves` das casas que a caixa cobre. */
function* casasDaCaixa(c: CaixaNoMapa, grid: number): Generator<number> {
  const col1 = Math.floor(c.maxX / grid)
  const lin1 = Math.floor(c.maxY / grid)
  for (let lin = Math.floor(c.minY / grid); lin <= lin1; lin += 1) {
    for (let col = Math.floor(c.minX / grid); col <= col1; col += 1) yield lin * COLUNAS_NA_CHAVE + col
  }
}

const NADA: readonly never[] = []

/** `limite`: a caixa do mapa; o que passa dela (coordenada estragada) não enche a memória. */
export function repartirPelasCasas<T>(itens: readonly { item: T; caixa: CaixaNoMapa }[], grid: number, limite: CaixaNoMapa): PorCasa<T> {
  const daCasa = new Map<number, T[]>()
  for (const { item, caixa } of itens) {
    const noMapa = { minX: Math.max(caixa.minX, limite.minX), minY: Math.max(caixa.minY, limite.minY), maxX: Math.min(caixa.maxX, limite.maxX), maxY: Math.min(caixa.maxY, limite.maxY) }
    for (const chave of casasDaCaixa(noMapa, grid)) {
      const lista = daCasa.get(chave)
      if (lista === undefined) daCasa.set(chave, [item])
      else lista.push(item)
    }
  }
  return {
    vazio: daCasa.size === 0,
    em: (caixa) => {
      const listas = [...casasDaCaixa(caixa, grid)].flatMap((chave) => daCasa.get(chave) ?? [])
      return listas.length === 0 ? NADA : listas
    },
  }
}
