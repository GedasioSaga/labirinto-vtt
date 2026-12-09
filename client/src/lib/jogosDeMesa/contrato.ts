/**
 * Contrato comum dos jogos de mesa.
 *
 * Todo motor é puro: sem DOM, sem relógio, sem `Math.random()`. Estado, lance e
 * visão são JSON puro, porque o host (o mestre) guarda o estado e manda pela
 * rede. O sorteio, quando existe (dominó), vem só da semente de `comecar`.
 */

export type IdDoJogo = 'xadrez' | 'damas' | 'domino'

export interface Resultado {
  /** Lugares que ganharam. Vazio em empate. Em duplas, os dois da dupla. */
  vencedores: number[]
  empate: boolean
  /** Motivo em português simples, pronto para mostrar ("xeque-mate", "jogo trancado"...). */
  motivo: string
  /** Pontos por lugar, quando o jogo conta pontos (dominó: soma da mão de cada um). */
  pontos?: number[]
}

export type RespostaDoLance<Estado> = { ok: true; estado: Estado } | { ok: false; motivo: string }

export interface JogoDeMesa<Estado, Lance, Visao> {
  id: IdDoJogo
  nome: string
  lugares: { min: number; max: number }
  /** Lança `RangeError` se `lugares` estiver fora de `{min, max}`: o host valida antes. */
  comecar(lugares: number, semente: number): Estado
  /** Lugar da vez; `null` = a partida acabou. */
  vez(estado: Estado): number | null
  /** Lances que o lugar pode fazer agora. Vazio se não é a vez dele ou se acabou. */
  lancesValidos(estado: Estado, lugar: number): Lance[]
  /** Nunca lança exceção: lance inválido ou fora da vez volta `ok: false` com o motivo. */
  jogar(estado: Estado, lugar: number, lance: Lance): RespostaDoLance<Estado>
  /** O que o lugar pode ver. `null` = quem assiste. */
  visaoDoLugar(estado: Estado, lugar: number | null): Visao
  resultado(estado: Estado): Resultado | null
  /** Encerra a partida com a desistência do lugar. Sem efeito se já acabou ou se o lugar não existe. */
  desistir(estado: Estado, lugar: number): Estado
}

/** Lugar é um inteiro entre 0 e `total - 1`. Protege contra lixo vindo da rede. */
export function lugarValido(lugar: unknown, total: number): lugar is number {
  return typeof lugar === 'number' && Number.isInteger(lugar) && lugar >= 0 && lugar < total
}

/** Confere a quantidade de lugares pedida em `comecar`. */
export function conferirLugares(nome: string, lugares: number, min: number, max: number): void {
  if (!Number.isInteger(lugares) || lugares < min || lugares > max) {
    const faixa = min === max ? `${min}` : `${min} a ${max}`
    throw new RangeError(`${nome} é para ${faixa} pessoas (pedido: ${lugares}).`)
  }
}
