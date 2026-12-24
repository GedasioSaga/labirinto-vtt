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
  /**
   * O caminho entre as portas larga a parede assim que pode, em vez do mais curto: na sala de 3 ou 4 portas o mais curto
   * corre rente às paredes e não sobra onde encostar móvel (`outroCaminho.ts`). Ausente = o mais curto.
   */
  readonly peloMeio?: boolean
  /** Só a frente de cada porta, sem reservar o caminho de uma à outra: o último recurso de `outroCaminho.ts`. */
  readonly soAsPortas?: boolean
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

/** Quanto custa ao caminho pelo meio passar numa casa que encosta na parede; a do meio custa 1. */
const CUSTO_DA_BEIRA = 6

/** Como a `buscaEmLargura` a partir de uma casa, com a beira da parede mais cara: `pai` dá o caminho pelo meio. */
function buscaPeloMeio(g: GradeDaSala, origem: number): { alcancada: Uint8Array; pai: Int32Array } {
  const n = g.dentro.length
  const alcancada = new Uint8Array(n)
  const pai = new Int32Array(n).fill(-1)
  if (origem < 0 || origem >= n || !dePasso(g, g.ocupada, origem)) return { alcancada, pai }
  const custo = new Float64Array(n).fill(Number.POSITIVE_INFINITY)
  custo[origem] = 0
  alcancada[origem] = 1
  const fila = [origem]
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      if ((g.barra[i] & BIT_DO_LADO[lado]) !== 0) continue
      const j = vizinha(g, i, lado)
      if (j < 0 || !dePasso(g, g.ocupada, j)) continue
      const ate = custo[i] + (g.encosto[j] === 0 ? 1 : CUSTO_DA_BEIRA)
      if (ate >= custo[j]) continue
      custo[j] = ate
      pai[j] = i
      alcancada[j] = 1
      fila.push(j)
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

/**
 * A PORTA DA RUA TEM ENTRADA (regra 3 de `docs/design/referencias-casas/objetos-e-paredes.md`, 19/12/2026): no salão
 * de 9x7 casas ou mais, a frente da porta principal tem 2 casas de fundo; no de 12x10 ou mais, 3. A sala pequena fica
 * com a frente escolhida (`FAIXA_DA_PORTA`). A grade de uma zona não conta: a sala inteira já reservou a frente.
 */
const SALAO_MEDIO = { casas: 9 * 7, fundo: 2 } as const
const SALAO_GRANDE = { casas: 12 * 10, fundo: 3 } as const

function fundoDaPortaDaRua(g: GradeDaSala): number {
  if (g.divisa !== undefined) return 0
  let casas = 0
  for (const v of g.dentro) casas += v
  return casas >= SALAO_GRANDE.casas ? SALAO_GRANDE.fundo : casas >= SALAO_MEDIO.casas ? SALAO_MEDIO.fundo : 0
}

/** A faixa livre da grade: as frentes das portas e os caminhos entre elas, contornando os objetos que ficam. */
export function faixaLivre(g: GradeDaSala, opcoes: OpcoesDaFaixa = {}): FaixaLivre {
  const reservada = new Uint8Array(g.dentro.length)
  if (opcoes.ligada === false) return { reservada, total: 0 }
  const casas = limitarNaFaixa(opcoes.casas ?? FAIXA_DA_PORTA.padrao, FAIXA_DA_PORTA)
  // A porta da rua: a primeira de parede (ou vão) que não é secreta (a mesma de `portaPrincipal`, em `zonas.ts`).
  const naoSecretas = g.portas.filter((p) => !p.secreta)
  const daRua = naoSecretas.find((p) => !p.id.startsWith('aberto:')) ?? naoSecretas[0]
  const fundoDaRua = fundoDaPortaDaRua(g)
  for (const porta of g.portas) {
    const profundidade = porta.secreta ? 1 : porta === daRua ? Math.max(casas, fundoDaRua) : casas
    for (let p = 0; p < profundidade && p < porta.frente.length; p += 1) for (const i of porta.frente[p]) reservada[i] = 1
  }
  const abertas = opcoes.soAsPortas === true ? [] : g.portas.filter((p) => !p.secreta)
  for (let a = 0; a < abertas.length - 1; a += 1) {
    const { alcancada, pai } = opcoes.peloMeio === true ? buscaPeloMeio(g, abertas[a].ancora) : buscaEmLargura(g, g.ocupada, [abertas[a].ancora])
    for (let b = a + 1; b < abertas.length; b += 1) for (const i of caminhoAte(pai, alcancada, abertas[b].ancora)) reservada[i] = 1
  }
  let total = 0
  for (const v of reservada) total += v
  return { reservada, total }
}
