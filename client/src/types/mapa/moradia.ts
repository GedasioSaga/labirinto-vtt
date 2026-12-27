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
  /*
   * A LOJA COMPLETA (População, fatia 2, `regras/populacao/loja/`). Tudo opcional: ausente = a loja de antes. Só do mestre, como o resto daqui.
   */
  /** O pino "!" das mercadorias (`Pin.loja`): é nele que se compra e se vende. Ausente = a loja não vende nada. */
  banca?: string
  /** Quantos fregueses esperam no balcão, 1 a `FILA_MAX`. Ausente = sem fila. */
  fila?: number
  /** Quem mais trabalha: 1 a `AJUDANTES_MAX` atrás do balcão e o segurança na frente. Ausente = só quem atende. */
  equipe?: { ajudantes?: number; vigia?: true }
  /** O que o lojista conta a quem fala com ele, e o nome de quem já ouviu. */
  boato?: { texto: string; ouviram?: string[] }
  /** Quanto ele paga pelo que lhe vendem, em % do preço. Ausente = `PAGA_PADRAO`; 0 = não compra. */
  paga?: number
  /** Cada compra espera o "Vender" do mestre. Ausente = o lojista vende sozinho. */
  pergunta?: true
  /** A ficha que cuida da loja: o morador que atendia virou ficha com "Falo com aquele ali" (fatia 3). Fora do mapa, volta a ser um morador. */
  ficha?: string
}

export interface Moradia {
  casas?: CasaMorada[]
  lojas?: LojaAberta[]
}
