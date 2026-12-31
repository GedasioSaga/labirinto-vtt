/**
 * A CAVERNA (29/12/2026): a rocha em que o mestre cava com o mouse. Cada meio quadrado guarda um código (rocha, chão ou
 * nada), em blocos curtos de texto, como o quintal da cidade. A rocha não é parede no mapa: quem a transforma em parede, em
 * desenho e no que a jogadora conhece são as contas de `regras/caverna/`, `texturas/caverna/` e `lib/nevoa/`.
 * Medida em quadrados do mapa em que ela nasceu (`grade`), para mudar o quadriculado depois não encolher caverna nenhuma.
 */
import type { NoPiso } from './pisos'
import type { PontoDoRelevo, TrechoDePassagem } from './relevo'

export type RochaDaCaverna = 'cinza' | 'parda' | 'vulcanica' | 'gelo' | 'arenito' | 'cristal'

/** O que os controles do cartão mudam. Nada aqui mexe em onde se pisa. De 0 a 1. */
export interface AparenciaDaCaverna {
  rocha: RochaDaCaverna
  enrugada: number
  pedras: number
  plantas: number
  umidade: number
  /** `#rrggbb`: a rocha pronta tingida de outra cor. Ausente = a cor dela. */
  corDaPedra?: string
  corDoChao?: string
  /** O quanto ela é escura por natureza, com a luz própria à vista. Só desenho: não muda o que se enxerga. Ausente = clara. */
  escuro?: number
  /** `#rrggbb` do escuro. Ausente = o azul fundo de sempre. */
  corDoEscuro?: string
  /** Quantos patamares a beira do abismo mostra antes do escuro. Só desenho. Ausente = o de fábrica. */
  patamares?: number
}

export type TipoDeLigacao = 'tabua' | 'madeira' | 'pedra' | 'corda' | 'escada' | 'rampa'

/** O que liga dois níveis ou as duas bordas do abismo, em quadrados da caverna. As alturas das pontas saem do chão em que elas estão. */
export interface LigacaoDaCaverna {
  /** `c1`, `c2`...: nunca o de uma ponte do relevo. */
  id: string
  que: TipoDeLigacao
  a: PontoDoRelevo
  b: PontoDoRelevo
  largura: number
  /** `#rrggbb`. Ausente = a cor do material. */
  cor?: string
}

/** Quanto vale cada nível, em alturas do relevo. */
export type DegrauDaCaverna = 1 | 2 | 3

/** 16 x 16 quadrados, ou 32 x 32 células. `id` = `coluna,linha`; `p` = os códigos em base64 (`regras/caverna/malha.ts`). */
export interface BlocoDaCaverna {
  id: string
  p: string
}

export interface CaraDaCaverna {
  /** O quadrado da caverna, em px de mundo. */
  grade: number
  /** O sorteio das dobras, das pedras e das plantas ("Sorteio novo"). */
  grao: number
  aparencia: AparenciaDaCaverna
  /** Ausente = 2. */
  degrau?: DegrauDaCaverna
  /** Só no recorte de quem joga: os pedaços de ponte, escada e rampa que ela já viu. */
  passagens?: TrechoDePassagem[]
}

/** A caverna de um andar. Bloco que não está na lista é um bloco sem caverna nenhuma. */
export interface CavernaDoMapa extends CaraDaCaverna, NoPiso {
  blocos: readonly BlocoDaCaverna[]
  ligacoes?: LigacaoDaCaverna[]
  /** De que botão ela nasceu: é o que "Outra" troca sem perguntar. Nunca vai para quem joga. */
  pronta?: CavernaPronta
}

export type TipoDaPronta = 'mina' | 'lago' | 'abismo' | 'toca' | 'cristal' | 'forja'
/** Nenhum, o de sempre, mais. */
export type Quanto = 0 | 1 | 2

/** O que o cartão da caverna pronta deixa escolher. */
export interface EscolhasDaPronta {
  /** A largura, em quadrados. */
  tamanho: number
  saloes: Quanto
  /** Água e lava. */
  agua: Quanto
  luz: Quanto
  abismo: Quanto
  niveis: Quanto
  pontes: Quanto
  teias: Quanto
  ossadas: Quanto
  /** Barril, caixa, trilho, minério. */
  pecas: Quanto
}

export interface CavernaPronta {
  tipo: TipoDaPronta
  semente: number
  escolhas: EscolhasDaPronta
  /** Os objetos, as luzes e as águas que nasceram com ela. */
  pecas: readonly string[]
  aguas: readonly string[]
  /** Um resumo de como ela nasceu: se não bate mais, o mestre a mudou, e trocá-la pede um sim. */
  marca: number
}
