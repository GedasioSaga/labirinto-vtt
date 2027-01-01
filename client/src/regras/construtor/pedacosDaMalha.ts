/**
 * OS PEDAÇOS DE UMA MALHA DE MEIA CASA (P78): cada mancha marcada vira os contornos de que uma peça de Chão é feita. Usada pelo chão que o
 * mestre põe (`chaoNaMao.ts`) e pelo que a jogadora vê dele no piso da caverna (`lib/nevoa/chaoNaCavernaDela.ts`). Pura.
 */
import type { FloorPiece } from '../../types/map'
import type { Malha, Ponto } from '../cidade/contas'
import { contornoDaMancha } from './indice'

/** O meio desta meia casa. */
export const centro = (M: Malha, q: number): Ponto => [M.x0 + ((q % M.L) + 0.5) / 2, M.y0 + (Math.floor(q / M.L) + 0.5) / 2]

export const CHEIA = 1
/** Menos que isto de meias casas é farelo de um corte, e não chão. */
const FARELO = 4
/** Anda pelas meias casas vizinhas que `serve` aceita, a partir destas. Devolve as alcançadas. */
function alcancar(M: Malha, comeco: readonly number[], serve: (q: number) => boolean, vistas: Uint8Array): readonly number[] {
  const fila = comeco.filter((q) => vistas[q] === 0 && serve(q))
  for (const q of fila) vistas[q] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const q = fila[k]
    const [i, j] = [q % M.L, Math.floor(q / M.L)]
    for (const v of [i > 0 ? q - 1 : -1, i < M.L - 1 ? q + 1 : -1, j > 0 ? q - M.L : -1, j < M.A - 1 ? q + M.L : -1]) {
      if (v < 0 || vistas[v] === 1 || !serve(v)) continue
      vistas[v] = 1
      fila.push(v)
    }
  }
  return fila
}
/** Só estas meias casas, numa malha rente a elas e com uma volta vazia em torno. */
function recortada(M: Malha, celulas: readonly number[]): Malha {
  const colunas = celulas.map((q) => q % M.L)
  const linhas = celulas.map((q) => Math.floor(q / M.L))
  const menor = (v: readonly number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity)
  const maior = (v: readonly number[]): number => v.reduce((a, b) => Math.max(a, b), -Infinity)
  const [i0, j0] = [menor(colunas) - 1, menor(linhas) - 1]
  const [L, A] = [maior(colunas) - i0 + 2, maior(linhas) - j0 + 2]
  const m = new Uint8Array(L * A)
  celulas.forEach((_, k) => { m[(linhas[k] - j0) * L + colunas[k] - i0] = CHEIA })
  return { x0: M.x0 + i0 / 2, y0: M.y0 + j0 / 2, L, A, m }
}

/**
 * Os contornos da malha, um por pedaço. Uma peça de chão é uma volta só, sem buraco: o pedaço que dá a volta em outro chão se parte em dois
 * por cima dele, com um palmo de sobra na emenda, que some porque os dois são do mesmo material.
 */
export function contornosDe(M: Malha): readonly (readonly Ponto[])[] {
  const vistas = new Uint8Array(M.m.length)
  const contornos: (readonly Ponto[])[] = []
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] !== CHEIA || vistas[q] === 1) continue
    const pedaco = alcancar(M, [q], (v) => M.m[v] === CHEIA, vistas)
    if (pedaco.length < FARELO) continue
    const so = recortada(M, pedaco)
    const furo = primeiroFuro(so)
    if (furo === null) {
      const contorno = contornoDaMancha(so)
      if (contorno !== null && contorno.length > 2) contornos.push(contorno)
      continue
    }
    const colunas = furo.map((v) => v % so.L)
    const [de, ate] = [colunas.reduce((a, b) => Math.min(a, b)), colunas.reduce((a, b) => Math.max(a, b))]
    const meio = Math.floor((de + ate) / 2)
    const metade = (fica: (coluna: number) => boolean): Malha => ({ ...so, m: so.m.map((v, k) => (fica(k % so.L) ? v : 0)) })
    contornos.push(...contornosDe(metade((i) => i <= Math.min(ate, meio + 1))), ...contornosDe(metade((i) => i >= Math.max(de, meio - 1))))
  }
  return contornos
}
/** O vazio de dentro, que a volta de fora não alcança. O de farelo se fecha ali mesmo. */
function primeiroFuro(M: Malha): readonly number[] | null {
  const vistas = new Uint8Array(M.m.length)
  const vazia = (q: number): boolean => M.m[q] !== CHEIA
  alcancar(M, [0], vazia, vistas)
  for (let q = 0; q < M.m.length; q += 1) {
    if (!vazia(q) || vistas[q] === 1) continue
    const furo = alcancar(M, [q], vazia, vistas)
    if (furo.length >= FARELO) return furo
    for (const v of furo) M.m[v] = CHEIA
  }
  return null
}

/** As marcadas de `so` e mais um palmo em volta delas, sem sair das que a malha tem: o pedaço de cima entra um pouco no de baixo, e não sobra fio entre os dois. */
export const comUmPalmo = (M: Malha, so: Uint8Array): Malha =>
  ({ ...M, m: so.map((v, q) => (v === CHEIA || (M.m[q] === CHEIA && [q - 1, q + 1, q - M.L, q + M.L].some((k) => so[k] === CHEIA)) ? CHEIA : 0)) })

const umDecimo = (v: number): number => Math.round(v * 10) / 10 + 0
/** A forma da peça de Chão deste contorno, em px do mundo. */
export const formaDe = (contorno: readonly Ponto[], grade: number): FloorPiece['shape'] => ({ kind: 'poly', points: contorno.map(([x, y]) => ({ x: umDecimo(x * grade), y: umDecimo(y * grade) })) })
