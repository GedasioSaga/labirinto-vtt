/** O CALENDÁRIO DA CAMPANHA (22/12/2026, item 44): os meses, as luas e as estações do mestre. Lido em `regras/calendario/leitor.ts`. */

export interface MesDoCalendario {
  nome: string
  /** 1 a 60. */
  dias: number
}

export interface LuaDoCalendario {
  id: string
  nome: string
  /** Dias de uma volta, 2 a 400. */
  ciclo: number
  /** Em que dia da volta ela está no dia 1 da agenda (0 = nova). */
  deslocamento: number
  /** `#rrggbb`. */
  cor: string
}

export interface EstacaoDoCalendario {
  nome: string
  /** O mês (0 = primeiro) e o dia em que começa. */
  mes: number
  dia: number
  /** `#rrggbb`. */
  cor: string
  /** Minutos do dia em que o sol nasce e se põe. */
  nascer: number
  por: number
}

export interface CalendarioDaCampanha {
  /** De 1 a 24. */
  meses: MesDoCalendario[]
  /** Os dias da semana, até 14. Vazia = sem semana. */
  semana: string[]
  luas: LuaDoCalendario[]
  estacoes: EstacaoDoCalendario[]
  /** A data do "Dia 1" da agenda. `mes` conta de 0, `dia` de 1, `semana` = posição na lista `semana`. */
  inicio: { ano: number; mes: number; dia: number; semana: number }
  /** " d.C.", " da Terceira Era". Até 24 letras. */
  sufixoDoAno?: string
  /** A hora manda na luz e no sol. Ausente = não manda, como antes. */
  mudaALuz?: true
  /** Quanto a lua cheia clareia a noite, 0 a 1. Ausente = 0,5. */
  forcaDaLua?: number
  /** Os jogadores leem a data e as luas. Ausente = só o mestre. */
  dataParaTodos?: true
  /** Com `dataParaTodos`: também a hora. */
  horaParaTodos?: true
}

/** A hora da mesa como o céu a lê. `lua`: 0 = nova, 1 = cheia, já vezes `forcaDaLua`. */
export interface HoraDoSol {
  minuto: number
  nascer: number
  por: number
  lua: number
}

export interface PesosDoPeriodo {
  dia: number
  tarde: number
  noite: number
}

/** O céu de uma cena. `hora` = hora SOLAR: 6 = nascer, 12 = meio do dia, 18 = pôr, seja qual for a estação. */
export interface CeuDaHora {
  hora: number
  pesos: PesosDoPeriodo
  lua: number
}
