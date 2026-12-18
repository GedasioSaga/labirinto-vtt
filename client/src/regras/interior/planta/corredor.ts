import { arestaFundo, arestaLeste, type Rascunho } from './rascunho'

/*
 * O GRAFO DE VIZINHANÇA (§2.3, passo 4): dois cômodos são vizinhos quando dividem um trecho reto de parede; a porta só
 * cabe num trecho com casas livres dos dois lados até o canto. O corredor em si é posto pela estratégia
 * (`estrategias.ts`): aqui moram as paredes do rascunho e os trechos de cada par.
 */

/** Um trecho reto de parede entre os cômodos `a` e `b` (a < b): as arestas em ordem ao longo da linha. */
export interface Trecho {
  readonly a: number
  readonly b: number
  readonly arestas: readonly number[]
}

/** A chave de um par de cômodos (a < b). */
export const chaveDoPar = (a: number, b: number): number => (a < b ? a * 1024 + b : b * 1024 + a)

/** As arestas com parede: entre dois cômodos diferentes, fora as passagens. As portas também são parede aqui. */
export function arestasDeParede(r: Rascunho): number[] {
  const { W, H, dono, passagens } = r
  const saida: number[] = []
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = y * W + x
      if (x + 1 < W && dono[i] !== dono[i + 1] && !passagens.has(arestaLeste(W, x, y))) saida.push(arestaLeste(W, x, y))
      if (y + 1 < H && dono[i] !== dono[i + W] && !passagens.has(arestaFundo(W, x, y))) saida.push(arestaFundo(W, x, y))
    }
  }
  return saida
}

/** Os trechos retos de parede comum de cada par de cômodos, pela chave do par. */
export function vizinhanca(r: Rascunho): Map<number, Trecho[]> {
  const { W, H, dono, passagens } = r
  const pares = new Map<number, Trecho[]>()
  let atual: { a: number; b: number; arestas: number[] } | null = null
  const fechar = (): void => {
    if (atual === null) return
    const k = chaveDoPar(atual.a, atual.b)
    const lista = pares.get(k) ?? []
    lista.push(atual)
    pares.set(k, lista)
    atual = null
  }
  const passo = (i: number, j: number, aresta: number): void => {
    const di = dono[i]
    const dj = dono[j]
    if (di === dj || passagens.has(aresta)) {
      fechar()
      return
    }
    const a = Math.min(di, dj)
    const b = Math.max(di, dj)
    if (atual !== null && atual.a === a && atual.b === b) {
      atual.arestas.push(aresta)
      return
    }
    fechar()
    atual = { a, b, arestas: [aresta] }
  }
  // As linhas em pé (entre x e x + 1), de baixo para cima; depois as deitadas (entre y e y + 1), da esquerda à direita.
  for (let x = 0; x + 1 < W; x += 1) {
    for (let y = 0; y < H; y += 1) passo(y * W + x, y * W + x + 1, arestaLeste(W, x, y))
    fechar()
  }
  for (let y = 0; y + 1 < H; y += 1) {
    for (let x = 0; x < W; x += 1) passo(y * W + x, (y + 1) * W + x, arestaFundo(W, x, y))
    fechar()
  }
  return pares
}
