/** A BARRA DE ATALHOS DO MESTRE (22/12/2026, item 45), em `Adventure.barra`. Lida em `lib/barraDoMestre/leitor.ts`. */

export type AcaoDaBarra =
  | { tipo: 'som'; somId: string }
  | { tipo: 'cena'; cenaId: string }
  | { tipo: 'personagem'; personagemId: string }
  | { tipo: 'peca'; cenaId: string; peca: 'ficha' | 'objeto' | 'pino'; id: string }
  | { tipo: 'automacao'; cenaId: string; onde: 'objeto' | 'pino'; id: string }
  /** A fórmula como texto ("2d6+3"). `escondida` = só o mestre vê o resultado. */
  | { tipo: 'rolagem'; formula: string; escondida?: true }

/** Onde uma casa fica: `pagina` 0 a 4, `casa` 0 a 9. */
export interface LugarNaBarra {
  pagina: number
  casa: number
}

/** Só as casas ocupadas são gravadas. */
export interface CasaDaBarra extends LugarNaBarra {
  nome: string
  acao: AcaoDaBarra
}

export const PAGINAS_DA_BARRA = 5
export const CASAS_DA_PAGINA = 10
export const NOME_DA_CASA_MAX = 40
