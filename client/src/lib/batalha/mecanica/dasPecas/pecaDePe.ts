import { atributo, type Cru, inteiro, registro, simOuNao, soChaves, torta, umDe } from './leitor'
import { TURNOS_DA_PECA_MAX } from './tipos'

/**
 * A PEÇA "DE PÉ" (pedido de 28/12/2026, mecânica 18): quem cai a 0 de vida e ativa a técnica fica de pé por N turnos.
 * O tipo, os tetos e o leitor moram juntos aqui; a regra (quando cobra, quando cai) mora em `lib/batalha/queda.ts`.
 *
 * Todos os campos estão sempre presentes: `pecaParaGuardar` guarda só o que difere da partida, e um campo opcional
 * desligado voltaria ligado na leitura. O que liga e desliga mora dentro de `entrada` e `cadaTurno`, que vão inteiros.
 *
 * O SP para entrar NÃO mora aqui: é o Custo da habilidade (uma coisa, um lugar).
 */

/** Os dados que a condição oferece (o D20 é o da batalha; os outros rolam pelo mesmo caminho, com outro número de lados). */
export const LADOS_DO_DADO: readonly number[] = [4, 6, 8, 10, 12, 20, 100]
/** Tetos: a vida com que fica, o SP e o atributo de cada turno, o "a partir de" e o quanto a dificuldade sobe. */
export const VIDA_DO_DE_PE_MAX = 999
export const PRECO_DO_DE_PE_MAX = 999
export const PASSA_DO_DADO_MAX = 199
export const SOBE_DO_DADO_MAX = 20

/** Jogar um dado: passa quando o dado (mais o atributo) chega em `passa`; `sobe` deixa mais difícil a cada turno de pé. */
export interface DadoDoDePe {
  lados: number
  passa: number
  /** O atributo somado ao dado. Ausente = só o dado. */
  soma?: string
  /** Quanto o "a partir de" sobe a cada turno de pé. Ausente = não sobe. */
  sobe?: number
}

/** O que se cumpre para entrar ou para seguir de pé. Cada condição ausente = desligada. */
export interface CondicoesDoDePe {
  /** `todas` = cumpre todas as ligadas; `uma` = basta uma. */
  jeito: 'todas' | 'uma'
  /** Só no `cadaTurno`: o SP para entrar é o Custo da habilidade. */
  sp?: number
  dado?: DadoDoDePe
  /** Perde `n` do atributo até o fim da batalha. */
  perde?: { atributo: string; n: number }
  /** Só no `cadaTurno`: derrubar um inimigo desde o turno anterior. */
  derrubar?: true
}

export interface PecaDePe {
  tipo: 'dePe'
  /** Quantas vezes do dono ele fica de pé (a vez em que ativou não conta). */
  turnos: number
  /** A vida com que fica ao ativar na queda; 0 = segue com 0, e de pé. */
  vida: number
  entrada: CondicoesDoDePe
  cadaTurno: CondicoesDoDePe
  /** O tempo acabou e cumpriu tudo: a vida com que fica. 0 = cai de verdade. */
  aoAcabar: number
  /** Curado enquanto está de pé: para de pagar e segue vivo quando o tempo acaba. */
  curado: boolean
  /** Só na Overload sem Transformação: usada, deixa os atributos pela metade até o fim da batalha, como todo Overload. */
  cansa: boolean
}

/** A peça de partida: 3 turnos com 1 de vida, 10 SP por turno, cai no fim e a cura salva. */
export const DE_PE_DE_PARTIDA: PecaDePe = {
  tipo: 'dePe',
  turnos: 3,
  vida: 1,
  entrada: { jeito: 'todas' },
  cadaTurno: { jeito: 'todas', sp: 10 },
  aoAcabar: 0,
  curado: true,
  cansa: true,
}

/** Alguma condição ligada (sem nenhuma, o turno passa de graça). */
export function temCondicao(condicoes: CondicoesDoDePe): boolean {
  return condicoes.sp !== undefined || condicoes.dado !== undefined || condicoes.perde !== undefined || condicoes.derrubar === true
}

function lerDado(valor: unknown, onde: string): DadoDoDePe {
  const dado = registro(valor, `${onde} (dado)`)
  soChaves(dado, ['lados', 'passa', 'soma', 'sobe'], `${onde} (dado)`)
  const lados = LADOS_DO_DADO.find((opcao) => opcao === dado.lados)
  if (lados === undefined) torta(`${onde}: o dado é de ${LADOS_DO_DADO.join(', ')} lados`)
  const lido: DadoDoDePe = { lados, passa: inteiro(dado.passa, 1, PASSA_DO_DADO_MAX, `${onde} (a partir de quanto passa)`) }
  if (dado.soma !== undefined) lido.soma = atributo(dado.soma, onde)
  if (dado.sobe !== undefined) lido.sobe = inteiro(dado.sobe, 1, SOBE_DO_DADO_MAX, `${onde} (quanto sobe por turno)`)
  // Sem atributo nem subida, um "a partir de" acima do dado nunca passaria: é número torto, não escolha.
  if (lido.soma === undefined && lido.passa > lados) torta(`${onde}: no dado de ${lados} lados, o "a partir de" vai até ${lados}`)
  return lido
}

function lerCondicoes(valor: unknown, onde: string, aCadaTurno: boolean): CondicoesDoDePe {
  const condicoes = registro(valor, onde)
  soChaves(condicoes, aCadaTurno ? ['jeito', 'sp', 'dado', 'perde', 'derrubar'] : ['jeito', 'dado', 'perde'], onde)
  const lidas: CondicoesDoDePe = { jeito: umDe(condicoes.jeito, ['todas', 'uma'] as const, `${onde} (todas ou uma)`) }
  if (condicoes.sp !== undefined) lidas.sp = inteiro(condicoes.sp, 1, PRECO_DO_DE_PE_MAX, `${onde} (SP)`)
  if (condicoes.dado !== undefined) lidas.dado = lerDado(condicoes.dado, onde)
  if (condicoes.perde !== undefined) {
    const perde = registro(condicoes.perde, `${onde} (perde atributo)`)
    soChaves(perde, ['atributo', 'n'], `${onde} (perde atributo)`)
    lidas.perde = { atributo: atributo(perde.atributo, onde), n: inteiro(perde.n, 1, PRECO_DO_DE_PE_MAX, `${onde} (quanto perde)`) }
  }
  if (condicoes.derrubar !== undefined && simOuNao(condicoes.derrubar, `${onde} (derrubar alguém)`)) lidas.derrubar = true
  return lidas
}

/** O leitor estrito da peça; o campo ausente vale o da partida. */
export function lerDePe(peca: Cru, onde: string): PecaDePe {
  soChaves(peca, ['tipo', 'turnos', 'vida', 'entrada', 'cadaTurno', 'aoAcabar', 'curado', 'cansa'], onde)
  const de = DE_PE_DE_PARTIDA
  return {
    tipo: 'dePe',
    turnos: inteiro(peca.turnos ?? de.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`),
    vida: inteiro(peca.vida ?? de.vida, 0, VIDA_DO_DE_PE_MAX, `${onde} (vida com que fica)`),
    entrada: lerCondicoes(peca.entrada ?? de.entrada, `${onde}, para entrar`, false),
    cadaTurno: lerCondicoes(peca.cadaTurno ?? de.cadaTurno, `${onde}, a cada turno`, true),
    aoAcabar: inteiro(peca.aoAcabar ?? de.aoAcabar, 0, VIDA_DO_DE_PE_MAX, `${onde} (vida ao acabar)`),
    curado: simOuNao(peca.curado ?? de.curado, `${onde} (se for curado)`),
    cansa: simOuNao(peca.cansa ?? de.cansa, `${onde} (se cansa)`),
  }
}
