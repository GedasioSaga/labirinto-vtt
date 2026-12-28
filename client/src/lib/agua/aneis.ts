/**
 * ÁGUA: a conta dos ANÉIS (28/12/2026), as listas fechadas [x, y, x, y...] em px de mundo: o contorno do lago e do mar e a
 * areia pintada neles (`Agua.bancos`). Dentro é par ou ímpar entre todos os anéis: o de fora com areia, o de dentro dele, o
 * buraco. Pura e sem importar o resto da pasta: `forma.ts` lê daqui.
 */

export type Aneis = readonly (readonly number[])[]

/** Teto de anéis e de pontos de toda a areia de uma água (o arquivo não passa de uns 250 KB por mar). */
export const BANCOS_MAX = 600
export const PONTOS_DOS_BANCOS_MAX = 20_000

/** A área com sinal: positiva quando o lado de dentro fica à direita de quem anda no anel, com o y para baixo. */
export function areaComSinal(xy: readonly number[]): number {
  let soma = 0
  const n = xy.length / 2
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) soma += xy[j * 2] * xy[i * 2 + 1] - xy[i * 2] * xy[j * 2 + 1]
  return soma / 2
}

/** A mesma linha andada ao contrário. */
export function invertido(xy: readonly number[]): number[] {
  const out: number[] = []
  for (let i = xy.length - 2; i >= 0; i -= 2) out.push(xy[i], xy[i + 1])
  return out
}

/** Os anéis prontos para muitas perguntas: cada linha de casas guarda só os lados que passam por ela. */
export interface IndiceDosAneis {
  dentro: (x: number, y: number) => boolean
  /** Onde a linha de altura `y` cruza os anéis, em ordem. */
  cruzamentos: (y: number) => number[]
}

/** O índice dos anéis, em faixas de `faixa` px. A conta de dentro é a de `dentroDoContorno` (`forma.ts`). */
export function indiceDosAneis(aneis: Aneis, faixa: number): IndiceDosAneis {
  const lado = Math.max(1, faixa)
  const daFaixa = new Map<number, number[]>()
  for (const xy of aneis) {
    const n = xy.length / 2
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const yi = xy[i * 2 + 1]
      const yj = xy[j * 2 + 1]
      if (yi === yj) continue
      const fim = Math.floor(Math.max(yi, yj) / lado)
      for (let f = Math.floor(Math.min(yi, yj) / lado); f <= fim; f += 1) {
        const lista = daFaixa.get(f)
        if (lista === undefined) daFaixa.set(f, [xy[i * 2], yi, xy[j * 2], yj])
        else lista.push(xy[i * 2], yi, xy[j * 2], yj)
      }
    }
  }
  return {
    dentro: (x, y) => {
      const lista = daFaixa.get(Math.floor(y / lado))
      if (lista === undefined) return false
      let sim = false
      for (let k = 0; k < lista.length; k += 4) {
        const yi = lista[k + 1]
        const yj = lista[k + 3]
        if (yi > y !== yj > y && x < ((lista[k + 2] - lista[k]) * (y - yi)) / (yj - yi) + lista[k]) sim = !sim
      }
      return sim
    },
    cruzamentos: (y) => {
      const xs: number[] = []
      const lista = daFaixa.get(Math.floor(y / lado)) ?? []
      for (let k = 0; k < lista.length; k += 4) {
        const yi = lista[k + 1]
        const yj = lista[k + 3]
        if (yi > y !== yj > y) xs.push(((lista[k + 2] - lista[k]) * (y - yi)) / (yj - yi) + lista[k])
      }
      return xs.sort((a, b) => a - b)
    },
  }
}

/** Guardado pela própria lista (a areia pintada de novo é outra lista). */
const guardados = new WeakMap<Aneis, { faixa: number; indice: IndiceDosAneis }>()

export function indiceGuardado(aneis: Aneis, faixa: number): IndiceDosAneis {
  const ja = guardados.get(aneis)
  if (ja !== undefined && ja.faixa === faixa) return ja.indice
  const indice = indiceDosAneis(aneis, faixa)
  guardados.set(aneis, { faixa, indice })
  return indice
}

/** A caixa dos anéis, ou `null` sem ponto nenhum. */
export function caixaDosAneis(aneis: Aneis): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const xy of aneis) {
    for (let i = 0; i + 1 < xy.length; i += 2) {
      x0 = Math.min(x0, xy[i])
      y0 = Math.min(y0, xy[i + 1])
      x1 = Math.max(x1, xy[i])
      y1 = Math.max(y1, xy[i + 1])
    }
  }
  return x0 <= x1 ? { x0, y0, x1, y1 } : null
}

/** Os anéis do arquivo: o torto sai só ele; nenhum = ausente. */
export function lerBancos(raw: unknown): number[][] | undefined {
  if (!Array.isArray(raw)) return undefined
  const saida: number[][] = []
  let pontos = 0
  for (const anel of raw.slice(0, BANCOS_MAX)) {
    if (!Array.isArray(anel) || anel.length < 6 || anel.length % 2 === 1 || !anel.every((v): v is number => typeof v === 'number' && Number.isFinite(v))) continue
    pontos += anel.length / 2
    if (pontos > PONTOS_DOS_BANCOS_MAX) break
    saida.push(anel.slice())
  }
  return saida.length === 0 ? undefined : saida
}
