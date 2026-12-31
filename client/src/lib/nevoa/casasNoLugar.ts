/**
 * AS CASAS DE UM LUGAR FECHADO PARA ELA (31/12/2026), que na tela dela é chão como o de fora: dentro dele vale o que há em volta. A casa
 * de lá é a do lado de fora quando ele chega dos dois lados dela, na linha ou na coluna, ou quando é o canto dele: as duas beiras de fora
 * se encontram na quina do lugar e seguem até ali. O que o mestre pôs lá dentro não entra na conta. É a regra única do que se guarda por casas: o gás, a pincelada, a tinta e o lago do relevo, a área alta do barranco e o abismo por
 * pincel. As formas com contorno ou caminho são de `formaNoLugar.ts`. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Box } from './caixas'

export interface CasasDoLugar<T> {
  /** As caixas dos lugares, em px. */
  readonly lugares: readonly Box[]
  readonly dentro: (p: RegionPoint) => boolean
  /** O lado da casa, em px, e onde fica o canto da casa (0, 0). */
  readonly lado: number
  readonly origem: RegionPoint
  /** O que há em cada casa no mapa; `undefined` = nada. */
  readonly em: (x: number, y: number) => T | undefined
  /** A caixa, em casas, de tudo o que há: a casa fora dela não tem nada dos dois lados. */
  readonly caixa: Box
  /**
   * `em` é o que ela já viu, casa por casa, e nem sempre dos dois lados: fica a casa que ela viu e a que o de fora chega por algum.
   * Ausente = o que há no mapa agora.
   */
  readonly lembrado?: boolean
}

export interface CasaDeDentro<T> {
  readonly x: number
  readonly y: number
  /** O que ela tem na tela dela; `undefined` = nada. */
  readonly tem: T | undefined
}

/** A casa numa chave só, que cresce linha a linha. Os lados negativos cabem. */
const MEIO = 1 << 20
const LINHA = MEIO * 2
const chaveDe = (x: number, y: number): number => (y + MEIO) * LINHA + x + MEIO

/** As casas com o meio num dos lugares, linha a linha, e o que cada uma tem pelo lado de fora. */
export function casasDeDentro<T>({ lugares, dentro, lado, origem, em, caixa, lembrado = false }: CasasDoLugar<T>): CasaDeDentro<T>[] {
  const casas = new Map<number, readonly [x: number, y: number]>()
  for (const lugar of lugares) {
    const [x0, x1] = [Math.max(caixa.minX, Math.floor((lugar.minX - origem.x) / lado)), Math.min(caixa.maxX, Math.floor((lugar.maxX - origem.x) / lado))]
    const [y0, y1] = [Math.max(caixa.minY, Math.floor((lugar.minY - origem.y) / lado)), Math.min(caixa.maxY, Math.floor((lugar.maxY - origem.y) / lado))]
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const chave = chaveDe(x, y)
        if (!casas.has(chave) && dentro({ x: origem.x + (x + 0.5) * lado, y: origem.y + (y + 0.5) * lado })) casas.set(chave, [x, y])
      }
    }
  }
  if (casas.size === 0) return []
  const emOrdem = [...casas].sort(([a], [b]) => a - b)
  /** O que chega de um lado: o da casa vizinha, se ela é de fora; senão, o que chegou nela. */
  const deUmLado = (ordem: readonly (readonly [number, readonly [number, number]])[], dx: number, dy: number): ReadonlyMap<number, T | undefined> => {
    const chega = new Map<number, T | undefined>()
    for (const [chave, [x, y]] of ordem) {
      const vizinha = chaveDe(x + dx, y + dy)
      chega.set(chave, casas.has(vizinha) ? chega.get(vizinha) : em(x + dx, y + dy))
    }
    return chega
  }
  const aoContrario = [...emOrdem].reverse()
  const [esquerda, direita, cima, baixo] = [deUmLado(emOrdem, -1, 0), deUmLado(aoContrario, 1, 0), deUmLado(emOrdem, 0, -1), deUmLado(aoContrario, 0, 1)]
  const dosLados = (chave: number): (T | undefined)[] => [esquerda, direita, cima, baixo].map((lado) => lado.get(chave))
  if (lembrado) {
    return emOrdem.map(([chave, [x, y]]) => ({ x, y, tem: dosLados(chave).some((lado) => lado !== undefined) ? em(x, y) : undefined }))
  }
  /** O canto que vem de uma quina: a casa ao lado, a de cima (ou de baixo) e a da diagonal são de fora e têm, ou são deste canto. */
  const daQuina = (ordem: readonly (readonly [number, readonly [number, number]])[], dx: number, dy: number): ReadonlyMap<number, T> => {
    const canto = new Map<number, T>()
    const nela = (x: number, y: number): T | undefined => (casas.has(chaveDe(x, y)) ? canto.get(chaveDe(x, y)) : em(x, y))
    for (const [chave, [x, y]] of ordem) {
      const aoLado = nela(x + dx, y)
      if (aoLado !== undefined && nela(x, y + dy) !== undefined && nela(x + dx, y + dy) !== undefined) canto.set(chave, aoLado)
    }
    return canto
  }
  const deTras = [...emOrdem].sort(([, [ax, ay]], [, [bx, by]]) => ay - by || bx - ax)
  const quinas = [daQuina(emOrdem, -1, -1), daQuina(deTras, 1, -1), daQuina([...deTras].reverse(), -1, 1), daQuina(aoContrario, 1, 1)]
  return emOrdem.map(([chave, [x, y]]) => {
    const [e, d, c, b] = dosLados(chave)
    const canto = quinas.map((quina) => quina.get(chave)).find((tem) => tem !== undefined)
    return { x, y, tem: e !== undefined && d !== undefined ? e : c !== undefined && b !== undefined ? c : canto }
  })
}

export interface QuadradoDoMapa {
  readonly x: number
  readonly y: number
}

/**
 * A lista de quadrados como ela vai: os de fora como estão, e depois os de dentro, pelo que há em volta, linha a linha. A ordem em que o
 * mestre pintou os de lá não conta. Sem casa nenhuma lá dentro, a mesma lista.
 */
export function quadradosDeFora<Q extends QuadradoDoMapa>(quadrados: readonly Q[], onde: Pick<CasasDoLugar<Q>, 'lugares' | 'dentro' | 'lado' | 'origem' | 'lembrado'>): readonly Q[] {
  if (quadrados.length === 0) return quadrados
  const caixa = quadrados.reduce((c, { x, y }): Box => ({ minX: Math.min(c.minX, x), minY: Math.min(c.minY, y), maxX: Math.max(c.maxX, x), maxY: Math.max(c.maxY, y) }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity })
  const porChave = new Map(quadrados.map((q) => [chaveDe(q.x, q.y), q]))
  const deDentro = casasDeDentro({ ...onde, caixa, em: (x, y) => porChave.get(chaveDe(x, y)) })
  if (deDentro.length === 0) return quadrados
  for (const { x, y } of deDentro) porChave.delete(chaveDe(x, y))
  return [...porChave.values(), ...deDentro.flatMap(({ x, y, tem }): Q[] => (tem === undefined ? [] : [{ ...tem, x, y }]))]
}
