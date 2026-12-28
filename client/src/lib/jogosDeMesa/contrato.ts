/**
 * Contrato comum dos jogos de mesa.
 *
 * Todo motor é puro: sem DOM, sem relógio, sem `Math.random()`. Estado, lance e
 * visão são JSON puro, porque o host (o mestre) guarda o estado e manda pela
 * rede. O sorteio, quando existe (dominó, cartas), vem só da semente de `comecar`.
 */

export type IdDoJogo = 'xadrez' | 'damas' | 'domino' | 'uno' | 'truco' | 'blackjack' | 'buraco' | 'poquer'

export interface Resultado {
  /** Lugares que ganharam. Vazio em empate. Em duplas, os dois da dupla. */
  vencedores: number[]
  empate: boolean
  /** Motivo em português simples, pronto para mostrar ("xeque-mate", "jogo trancado"...). */
  motivo: string
  /** Pontos por lugar, quando o jogo conta pontos (dominó: soma da mão de cada um; uno: o placar). */
  pontos?: number[]
}

export type RespostaDoLance<Estado> = { ok: true; estado: Estado } | { ok: false; motivo: string }

/** Uma regra que quem desafia escolhe antes de começar. O valor é sempre um inteiro. */
export interface OpcaoDoJogo {
  id: string
  nome: string
  /** O que muda no jogo, em uma frase. */
  dica: string
  /** Sem escolhas: 0 = desligada, 1 = ligada. Com escolhas: a posição na lista. */
  escolhas?: readonly string[]
  padrao: number
}

/** Valor de cada opção, por id. */
export type OpcoesDaPartida = Readonly<Record<string, number>>

/** O robô que completa a mesa. Ele só lê a visão do lugar dele, como uma pessoa; `acaso` dá um número de 0 a 1. */
export interface RoboDoJogo<Lance, Visao> {
  /** Os nomes que os robôs deste jogo usam, sorteados por partida. Ausente = "Robô 1", "Robô 2"... */
  nomes?: readonly string[]
  /** Quanto pensar antes do próximo lance, em ms, com a reação (~250 ms) já dentro. `soRobos` = nenhuma pessoa disputa a mão. */
  espera(visao: Visao, acaso: () => number, soRobos?: boolean): number
  /** A posição do lance escolhido em `lances`. `nome` é o do robô: há jogo em que cada um tem o seu jeito. */
  escolher(visao: Visao, lances: readonly Lance[], acaso: () => number, nome?: string): number
}

/** O jogo que anda sozinho com o tempo: quanto falta para a mesa agir, e o que ela faz. Quem olha a hora é o host. */
export interface RelogioDoJogo<Estado> {
  /** `daVez` = é o tempo de quem joga pensar. `marco` muda quando a espera é outra; enquanto é o mesmo, o prazo não recomeça. `null` = sem prazo. */
  espera(estado: Estado): { ms: number; daVez: boolean; marco: number } | null
  acabou(estado: Estado): Estado
}

export interface JogoDeMesa<Estado, Lance, Visao> {
  id: IdDoJogo
  nome: string
  lugares: { min: number; max: number }
  /** Os números de pessoas que valem, quando não é a faixa inteira (truco: 2 ou 4, nunca 3). */
  lugaresPossiveis?: readonly number[]
  /** Com quantos lugares se joga em duplas (0 e 2 contra 1 e 3). Ausente = nunca. */
  duplasCom?: readonly number[]
  /** As regras que quem desafia escolhe. Ausente = nenhuma. */
  opcoes?: readonly OpcaoDoJogo[]
  /** Há lances fora da vez (gritar, acusar): `lancesValidos` vale para todo lugar, não só o da vez. */
  foraDaVez?: true
  /** O lance não mexe na vez de ninguém (gritar, acusar): a jogada que o mesmo lugar mandou junto com ele ainda vale. */
  naoGastaAVez?(lance: Lance): boolean
  /** Quem desiste sai da mesa e os outros seguem; a partida só acaba quando sobra um. */
  segueSemQuemSaiu?: true
  /** O id da opção que, ligada, dá ao mestre o ÚLTIMO lugar (a banca do Blackjack). Sem ele na partida, o host a desliga. */
  opcaoDoMestre?: string
  /** Estas pessoas cabem com estas regras? Ausente = basta estar na faixa de `lugares`. */
  cabem?(lugares: number, opcoes: OpcoesDaPartida): boolean
  /** Com mais de dois na mesa, um robô assume o lugar e a mão de quem sai, e a partida segue (a dupla não fica com um só). */
  roboNoLugarDeQuemSai?: true
  /** Os lugares em que as pessoas se sentam, na ordem delas; os robôs ficam com os outros. Ausente = os primeiros. */
  ondeSentam?(pessoas: number, total: number, opcoes: OpcoesDaPartida): number[]
  /** Quem completa lugar vago. Ausente = o jogo é só de gente. */
  robo?: RoboDoJogo<Lance, Visao>
  /** Ausente = a partida só anda quando alguém joga. */
  relogio?: RelogioDoJogo<Estado>
  /** Os lugares que disputam a mão de agora e os que ainda podem vencer. Ausente = todos os que não saíram. */
  quemDisputa?(estado: Estado): { naMao: number[]; naPartida: number[] }
  /** Encerra a partida em que só os robôs ainda podem vencer. */
  fecharSemPessoas?(estado: Estado): Estado
  /** Lança `RangeError` se `lugares` estiver fora de `{min, max}`: o host valida antes. */
  comecar(lugares: number, semente: number, opcoes?: OpcoesDaPartida): Estado
  /** Lugar da vez; `null` = a partida acabou. */
  vez(estado: Estado): number | null
  /** Lances que o lugar pode fazer agora. Vazio se não é a vez dele ou se acabou (salvo `foraDaVez`). */
  lancesValidos(estado: Estado, lugar: number): Lance[]
  /** Nunca lança exceção: lance inválido ou fora da vez volta `ok: false` com o motivo. */
  jogar(estado: Estado, lugar: number, lance: Lance): RespostaDoLance<Estado>
  /** O que o lugar pode ver. `null` = quem assiste. */
  visaoDoLugar(estado: Estado, lugar: number | null): Visao
  /** A mão de cada lugar, só para o mestre que assiste e ligou "Ver as mãos". Nunca vai pela rede. */
  maosAbertas?(estado: Estado): string[][]
  resultado(estado: Estado): Resultado | null
  /** A desistência do lugar: encerra a partida ou, com `segueSemQuemSaiu`, tira só ele. Sem efeito se já acabou ou se o lugar não existe. */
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

/** O valor de cada opção do jogo: o pedido, quando existe e cabe; senão, o padrão. Id desconhecido some. */
export function lerOpcoes(opcoes: readonly OpcaoDoJogo[], pedido: OpcoesDaPartida | undefined): Record<string, number> {
  const lidas: Record<string, number> = {}
  for (const o of opcoes) {
    const valor = pedido?.[o.id]
    const maior = (o.escolhas?.length ?? 2) - 1
    lidas[o.id] = valor !== undefined && Number.isInteger(valor) && valor >= 0 && valor <= maior ? valor : o.padrao
  }
  return lidas
}
