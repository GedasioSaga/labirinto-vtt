import type { OpcoesResolvidas } from './limitesDaPlanta'
import { LUGAR_DO_USO, NIVEL_DO_USO, type ComodoDoPrograma } from './programa'
import type { Ret } from './treemap'

/*
 * O RASCUNHO DA PLANTA, no quadro local (entrada embaixo, `quadroDaPlanta.ts`): os cômodos postos (um retângulo cada;
 * o corredor pode ter dois pedaços, a haste e a barra), o dono de cada casa e as PASSAGENS: arestas entre dois cômodos
 * sem parede nem porta (a boca do corredor na sala ou no hall). Toda outra aresta entre dois cômodos é parede.
 */

export type EstrategiaDaPlanta = 'corredorReto' | 'hallCentral' | 'salao'

export const ESTRATEGIAS_DO_P3A: readonly EstrategiaDaPlanta[] = ['corredorReto', 'hallCentral']
/** Todas; a posição na lista entra na semente, e a nova vai para o fim. */
export const ESTRATEGIAS_DA_PLANTA: readonly EstrategiaDaPlanta[] = [...ESTRATEGIAS_DO_P3A, 'salao']

export interface ComodoPosto {
  readonly comodo: ComodoDoPrograma
  readonly partes: readonly Ret[]
}

export interface Rascunho {
  readonly W: number
  readonly H: number
  readonly estrategia: EstrategiaDaPlanta
  /** A casa colada à porta da rua: (ex, 0). */
  readonly ex: number
  readonly comodos: readonly ComodoPosto[]
  /** O índice do cômodo de cada casa (`y * W + x`). */
  readonly dono: Int16Array
  /** As arestas sem parede entre dois cômodos (chave de `arestaLeste` e `arestaFundo`). */
  readonly passagens: ReadonlySet<number>
}

/** A aresta entre (x, y) e (x + 1, y). */
export const arestaLeste = (W: number, x: number, y: number): number => 2 * (y * W + x)
/** A aresta entre (x, y) e (x, y + 1). */
export const arestaFundo = (W: number, x: number, y: number): number => 2 * (y * W + x) + 1

/** As duas casas de uma aresta, a de menor índice primeiro. */
export function casasDaAresta(W: number, chave: number): readonly [number, number] {
  const i = chave >> 1
  return (chave & 1) === 0 ? [i, i + 1] : [i, i + W]
}

/** O cômodo de circulação que a estratégia cria (o corredor sempre; o hall quando o programa não tem). */
export function comodoDeCirculacao(uso: 'corredor' | 'hall', opcoes: OpcoesResolvidas, casas: number): ComodoDoPrograma {
  const hall = uso === 'hall'
  return {
    id: hall ? 'hallDaPlanta' : 'corredor',
    nome: hall ? 'hall' : 'corredor',
    uso,
    nivel: NIVEL_DO_USO[uso],
    lugar: LUGAR_DO_USO[uso],
    modelo: null,
    variante: 'nenhum',
    forcada: false,
    minimo: hall ? opcoes.minimoDoComodo.hall : [1, 1],
    ideal: hall ? 4 : 0,
    teto: hall ? opcoes.hallMaximo : casas,
    doCrescimento: false,
  }
}

/** O rascunho montado dos cômodos postos: `null` se sobra casa sem dono ou dois cômodos pisam a mesma casa. */
export function montarRascunho(W: number, H: number, estrategia: EstrategiaDaPlanta, ex: number, comodos: readonly ComodoPosto[], passagens: readonly number[]): Rascunho | null {
  const dono = new Int16Array(W * H).fill(-1)
  for (let k = 0; k < comodos.length; k += 1) {
    for (const r of comodos[k].partes) {
      for (let y = r.y; y < r.y + r.h; y += 1) {
        for (let x = r.x; x < r.x + r.w; x += 1) {
          if (x < 0 || y < 0 || x >= W || y >= H) return null
          const i = y * W + x
          if (dono[i] !== -1) return null
          dono[i] = k
        }
      }
    }
  }
  if (dono.some((d) => d === -1)) return null
  return { W, H, estrategia, ex, comodos, dono, passagens: new Set(passagens) }
}
