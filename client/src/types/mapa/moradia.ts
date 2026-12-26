import type { Periodo } from './ambiente'

/**
 * QUEM MORA ONDE (População usa os cômodos, 26/12/2026): as casas que o mestre ligou, com quantos moram em cada uma, e as
 * lojas abertas. Só do mestre: NUNCA sai no recorte do jogador (`fica` em `lib/nevoa/pacoteDoRecorte.ts`). O "dorme N" não
 * se grava: sai das camas de agora (`regras/moradia/`). As pessoas também não: são da sessão, como a gente de fundo.
 */

/** O lugar: a Sala pelo id, ou um ponto dentro do espaço fechado por paredes (sem Sala desenhada). */
export type LugarDaMoradia = { sala: string } | { x: number; y: number; piso?: number }

export interface CasaMorada {
  id: string
  lugar: LugarDaMoradia
  /** Quantos moram, 1 a `MORADORES_MAX`. Pode passar do "dorme N": quem fica sem cama aparece para o mestre. */
  moradores: number
  /**
   * A cama de cada morador, pelo número dele (`<id do objeto>#<vaga>`; `''` = nenhuma). É por elas que a casa se reconhece
   * quando as paredes mudam de lugar, abrem ou dividem o espaço (`regras/moradia/seguir.ts`). Ausente = só o `lugar` diz.
   */
  camas?: string[]
}

export interface LojaAberta {
  id: string
  lugar: LugarDaMoradia
  /** Em que horas abre. Ausente = Dia e Tarde. */
  abre?: Periodo[]
  /** O morador que cuida dela: a casa e o número dele nela. Ausente = o app escolhe. */
  dono?: { casa: string; n: number }
  /** O objeto do balcão em que se atende: a loja se reconhece por ele quando as paredes mudam. Ausente = só o `lugar` diz. */
  balcao?: string
}

export interface Moradia {
  casas?: CasaMorada[]
  lojas?: LojaAberta[]
}
