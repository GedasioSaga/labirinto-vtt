/** ESTADO DO MUNDO: a regra 'depende de' e os efeitos em porta, zona e luz (saíram do `types/map.ts`, Fase 3). */

/**
 * ESTADO DO MUNDO — "depende de": o efeito deste elemento para cada valor de um
 * estado da aventura (`Adventure.estados`). Valor sem entrada = o elemento não
 * muda. Lista, e não objeto: o valor é texto do mestre, e `efeitos["constructor"]`
 * num objeto leria o protótipo.
 */
export interface RegraDeEstado<E extends string> {
  estadoId: string
  efeitos: EfeitoDeEstado<E>[]
}

export interface EfeitoDeEstado<E extends string> {
  valor: string
  efeito: E
}

export type EfeitoNaPorta = 'aberta' | 'fechada' | 'trancada'
export type EfeitoNaZona = 'oculta' | 'revelada'
export type EfeitoNaLuz = 'acesa' | 'apagada'

/** O MUNDO QUE MUDA (ideia 8): o que puxar de novo faz. `volta` devolve o valor de antes; `nada` = vale uma vez só. */
export type PuxarDeNovo = 'volta' | 'nada'

/**
 * O MUNDO QUE MUDA (ideia 8): o pino de alavanca ou o objeto que troca um estado da aventura. A regra mora em
 * `regras/mundoQueMuda.ts`. NUNCA sai no recorte do jogador.
 */
export interface GatilhoDoMundo {
  /** O estado da aventura que muda (`EstadoDoMundo.id`). */
  estadoId: string
  /** O valor que a puxada põe ("Desligada"). */
  valor: string
  /** Liga/desliga: perguntar ao mestre antes (Deixar ou Recusar). Ligado por padrão, como no protótipo. */
  perguntar: boolean
  /** Puxar de novo, com o mundo já no valor: volta ao de antes, ou não faz nada. */
  deNovo: PuxarDeNovo
  /** O valor que o estado tinha antes da última ida. A volta devolve este. Gravado pela regra, nunca pelo painel. */
  antes?: string
  /** A ligação de `deNovo: 'nada'` já foi usada. */
  usado?: true
}
