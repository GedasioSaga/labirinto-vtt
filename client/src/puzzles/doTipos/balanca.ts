/**
 * A BALANÇA no contrato dos puzzles (25/12/2026): só os tipos e as constantes.
 * O `tipos.ts` os reexporta. Só `import type` do app.
 */
import type { QuemMexe } from '../tipos'

/**
 * A BALANÇA (`docs/design/puzzles/FILA.md`): dois pratos, peças para pôr neles e
 * uma alavanca que solta o travessão. Dois jeitos de jogar:
 *
 *   falsa       peças que parecem iguais, uma com o peso errado: achar qual, em poucas pesagens
 *   equilibrar  uma carga no prato e um jogo de pesos: achar os que igualam a carga
 *
 * Mora no `futuro`, como os interruptores: o app mais antigo guarda e não apaga.
 */
export interface BalancaDoPuzzle {
  tipo: 'balanca'
  modo: ModoDaBalanca
  material: MaterialDaBalanca
  /** A semente do sorteio da falsa (e a de quem gerou os pesos). */
  semente: number
  /** Quantas pesagens antes de errar; 0 = quantas quiser. */
  limite: number
  /** As pesagens feitas ficam escritas ao lado. */
  anota: boolean

  // Achar a falsa.
  pecas: number
  diferenca: DiferencaDaFalsa
  /** O índice da falsa; `null` = a semente sorteia. */
  falsa: number | null
  /** Apontar a errada sorteia outra falsa: ninguém acerta só riscando nomes. */
  trocaNoErro: boolean

  // Equilibrar.
  /** Quanto pesa cada peso do jogo, do menor para o maior. */
  pesos: number[]
  carga: number
  /** O peso da carga vem escrito nela: vira conta, e não procura. */
  mostraCarga: boolean
  /** O prato desce mais quando falta mais. Desligado: só diz qual lado pesa mais. */
  mostraQuanto: boolean
  /** Os pesos também podem ir para o prato da carga. */
  doisPratos: boolean
}

export type ModoDaBalanca = 'falsa' | 'equilibrar'
export const MODOS_DA_BALANCA: readonly ModoDaBalanca[] = ['falsa', 'equilibrar']

export type MaterialDaBalanca = 'mercador' | 'templo'
export const MATERIAIS_DA_BALANCA: readonly MaterialDaBalanca[] = ['mercador', 'templo']

export type DiferencaDaFalsa = 'leve' | 'pesada' | 'naoSabe'
export const DIFERENCAS_DA_FALSA: readonly DiferencaDaFalsa[] = ['leve', 'pesada', 'naoSabe']

export const PECAS_DA_BALANCA_MIN = 3
export const PECAS_DA_BALANCA_MAX = 13
export const LIMITE_DE_PESAGENS_MAX = 9
export const PESOS_DA_BALANCA_MIN = 2
export const PESOS_DA_BALANCA_MAX = 8
export const PESO_DA_BALANCA_MAX = 60
export const CARGA_DA_BALANCA_MAX = 200
/** Quantas pesagens ficam escritas (as mais novas). */
export const NOTAS_DA_BALANCA_MAX = 9
/** Até quanto o progresso conta pesagens e trocas (a animação só olha se mudou). */
export const CONTA_DA_BALANCA_MAX = 100_000

/** Onde uma peça está. `apontada` só existe no "achar a falsa": o pratinho de quem diz "é esta". */
export type LugarNaBalanca = 'mesa' | 'esquerda' | 'direita' | 'apontada'
export const LUGARES_NA_BALANCA: readonly LugarNaBalanca[] = ['mesa', 'esquerda', 'direita', 'apontada']

export interface PesagemFeita {
  esquerda: number[]
  direita: number[]
  /** Que lado desceu e quanto: negativo = o da esquerda, 0 = ficaram iguais, positivo = o da direita. De -3 a 3. */
  desce: number
}

export interface BalancaNoProgresso {
  /** Um por peça (ou por peso). */
  lugares: LugarNaBalanca[]
  /** A alavanca soltou o travessão, e ele mostra a última pesagem. Mexer num prato prende de novo. */
  solta: boolean
  feitas: number
  notas: PesagemFeita[]
  /** Quantas vezes a falsa foi sorteada de novo. */
  trocas: number
  ultima: { fez: FezNaBalanca; por: QuemMexe } | null
}

/** O que aconteceu por último: a tela escolhe o som e a frase por isto. */
export type FezNaBalanca = 'pesou' | 'igualou' | 'apontouErrada' | 'apontouCerta' | 'acabaram'
export const FEITOS_NA_BALANCA: readonly FezNaBalanca[] = ['pesou', 'igualou', 'apontouErrada', 'apontouCerta', 'acabaram']

/**
 * A balança como o jogador a vê (lista branca do recorte). Qual é a falsa, a
 * semente e o peso escondido da carga nunca saem do mestre.
 */
export interface BalancaNaVista {
  modo: ModoDaBalanca
  material: MaterialDaBalanca
  lugares: LugarNaBalanca[]
  solta: boolean
  /** Como o travessão está agora, de -3 a 3 (0 com ele preso). */
  desce: number
  limite: number
  feitas: number
  /** Ausente = o mestre desligou as anotações. */
  notas?: PesagemFeita[]
  /** Só no "achar a falsa": o que se sabe dela. */
  diferenca?: DiferencaDaFalsa
  /** Só no "equilibrar". */
  pesos?: number[]
  /** O peso da carga: só quando o mestre o deixa escrito nela, ou depois de resolvido. */
  carga?: number
  doisPratos?: boolean
  ultima: { fez: FezNaBalanca; por: string } | null
}
