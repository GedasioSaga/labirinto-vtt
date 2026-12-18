import { limitarNaFaixa } from '../faixa'
import { FAIXA_DA_PORTA } from './limites'
import { BIT_DO_LADO, LADOS, vizinha, type GradeDaSala } from './gradeDaSala'

/*
 * A FAIXA LIVRE (interiores prontos, I1): o que nenhum móvel do arranjo pisa. A frente de cada porta (1 casa, de 1 a 3)
 * e o caminho mais curto entre cada par de portas. A porta secreta reserva só a casa colada e não ganha caminho: um
 * corredor vazio dando numa parede lisa entregaria a passagem à jogadora. Também mora aqui a busca em largura nas
 * casas, que o arranjo usa para conferir que toda porta ainda alcança toda outra.
 */

/** Profundidade da frente de cada porta, em casas: mora em `limites.ts`. */
export { FAIXA_DA_PORTA }

export interface OpcoesDaFaixa {
  /** Ausente = ligada. Desligada, nada é reservado (a casa colada de cada porta continua tendo de ficar alcançável). */
  readonly ligada?: boolean
  /** Profundidade da frente, em casas (`FAIXA_DA_PORTA`). */
  readonly casas?: number
}

export interface FaixaLivre {
  /** 1 = a casa fica livre: frente de porta ou caminho entre portas. */
  readonly reservada: Uint8Array
  /** Quantas casas reservadas. */
  readonly total: number
}

/** A casa `i` é de passo: dentro da sala e não bloqueada. */
function dePasso(g: GradeDaSala, bloqueada: Uint8Array, i: number): boolean {
  return g.dentro[i] === 1 && bloqueada[i] === 0
}

/**
 * Busca em largura pelas casas de passo a partir de `origens` (as bloqueadas ficam de fora; a origem bloqueada não
 * parte). `pai[i]` é a casa de onde se chegou (-1 na origem e no que não se alcança); `alcancada[i]` = 1 alcançada.
 * Os vizinhos saem sempre na ordem norte, leste, sul, oeste: a mesma entrada dá o mesmo caminho.
 */
export function buscaEmLargura(g: GradeDaSala, bloqueada: Uint8Array, origens: readonly number[]): { alcancada: Uint8Array; pai: Int32Array } {
  const n = g.dentro.length
  const alcancada = new Uint8Array(n)
  const pai = new Int32Array(n).fill(-1)
  const fila = new Int32Array(n)
  let inicio = 0
  let fim = 0
  for (const o of origens) {
    if (o < 0 || o >= n || alcancada[o] === 1 || !dePasso(g, bloqueada, o)) continue
    alcancada[o] = 1
    fila[fim] = o
    fim += 1
  }
  while (inicio < fim) {
    const i = fila[inicio]
    inicio += 1
    const barra = g.barra[i]
    for (const lado of LADOS) {
      if ((barra & BIT_DO_LADO[lado]) !== 0) continue
      const j = vizinha(g, i, lado)
      if (j < 0 || alcancada[j] === 1 || !dePasso(g, bloqueada, j)) continue
      alcancada[j] = 1
      pai[j] = i
      fila[fim] = j
      fim += 1
    }
  }
  return { alcancada, pai }
}

/** O caminho de `pai` até `ate`, de trás para a frente; vazio se `ate` não foi alcançada. */
function caminhoAte(pai: Int32Array, alcancada: Uint8Array, ate: number): number[] {
  if (alcancada[ate] === 0) return []
  const out: number[] = []
  for (let i = ate; i >= 0; i = pai[i]) out.push(i)
  return out
}

/** A faixa livre da grade: as frentes das portas e os caminhos entre elas, contornando os objetos que ficam. */
export function faixaLivre(g: GradeDaSala, opcoes: OpcoesDaFaixa = {}): FaixaLivre {
  const reservada = new Uint8Array(g.dentro.length)
  if (opcoes.ligada === false) return { reservada, total: 0 }
  const casas = limitarNaFaixa(opcoes.casas ?? FAIXA_DA_PORTA.padrao, FAIXA_DA_PORTA)
  for (const porta of g.portas) {
    const profundidade = porta.secreta ? 1 : casas
    for (let p = 0; p < profundidade && p < porta.frente.length; p += 1) for (const i of porta.frente[p]) reservada[i] = 1
  }
  const abertas = g.portas.filter((p) => !p.secreta)
  for (let a = 0; a < abertas.length - 1; a += 1) {
    const { alcancada, pai } = buscaEmLargura(g, g.ocupada, [abertas[a].ancora])
    for (let b = a + 1; b < abertas.length; b += 1) for (const i of caminhoAte(pai, alcancada, abertas[b].ancora)) reservada[i] = 1
  }
  let total = 0
  for (const v of reservada) total += v
  return { reservada, total }
}
