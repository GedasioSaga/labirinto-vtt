/**
 * OS INTERRUPTORES COM ESTADO no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { PecaQueFaltaNaVista } from './espelhos'

// ------------------------------------------------------------------ os interruptores com estado (28/11, 3º da fila de puzzles)

/**
 * OS INTERRUPTORES COM ESTADO (`docs/design/puzzles/FILA.md`): um painel de
 * metal na parede com 3 a 9 lampiões, cada um com a sua alavanca embaixo.
 * Puxar uma alavanca abre ou fecha o gás do lampião dela e o dos ligados a ela
 * (`ligacao`); o puzzle cede quando os lampiões ficam como o `objetivo` pede.
 * Mora no `futuro`, como as peças giratórias.
 *
 * `ligacao`: `vizinhos` (os do lado, na grade: em cima, embaixo, à esquerda, à
 * direita), `linha` (todos da mesma linha e da mesma coluna) ou `propria`
 * (`ligados[i]` = os OUTROS que a alavanca `i` vira; a dela vira sempre).
 * `objetivo`: `todas` acesas, ou `desenho` (`desenho[i]` = o lampião `i` aceso);
 * `desenhoNoPainel` põe o desenho numa plaqueta do painel (senão, ele fica com
 * o mestre, para dar como pista). `embaralho`: a semente do começo, que sai do
 * objetivo por puxadas de verdade (sempre tem volta). Só o host conhece a regra.
 */
export interface InterruptoresDoPuzzle {
  tipo: 'interruptores'
  material: MaterialDosInterruptores
  quantos: number
  ligacao: LigacaoDosInterruptores
  ligados: number[][]
  objetivo: ObjetivoDosInterruptores
  desenho: boolean[]
  desenhoNoPainel: boolean
  embaralho: number
  /** Alavanca (ausente, como antes de 29/11), botão de apertar ou disjuntor. */
  controle?: ControleDosInterruptores
  /** Castiga a cada N puxadas (de `CASTIGO_A_CADA_MIN` a `CASTIGO_A_CADA_MAX`); ausente = nunca. */
  castigoACada?: number
  /** O fusível que falta (29/11): está fora, como um item (o fusível de rosca); sem ele o painel fica sem força. Ausente = já vem no painel. */
  pecaFora?: boolean
  /** O começo montado à mão pelo mestre (29/11): `comeco[i]` = o lampião `i` aceso. Ausente = o sorteado pelo `embaralho`. */
  comeco?: boolean[]
}

export type MaterialDosInterruptores = 'latao' | 'ferro'
export const MATERIAIS_DOS_INTERRUPTORES: readonly MaterialDosInterruptores[] = ['latao', 'ferro']

/**
 * O que o jogador aciona em cada lampião (29/11, os exemplos do pedido da fila:
 * chaves e disjuntores): a alavanca que desce e volta na mola, o botão de
 * apertar que afunda, ou o disjuntor, cuja alça fica em cima com o circuito
 * ligado e embaixo desligado. Só a arte e o som mudam; a regra é a mesma.
 */
export type ControleDosInterruptores = 'alavanca' | 'botao' | 'disjuntor'
export const CONTROLES_DOS_INTERRUPTORES: readonly ControleDosInterruptores[] = ['alavanca', 'botao', 'disjuntor']

/**
 * O castigo a cada N movimentos (29/11; o grilling de 19/11: o mestre escolhe o
 * castigo de cada puzzle, padrão nada). Vale nas peças giratórias (giros) e nos
 * interruptores (puxadas); ausente ou 0 = nunca castiga, como antes.
 */
export const CASTIGO_A_CADA_MIN = 3
export const CASTIGO_A_CADA_MAX = 99
export const CASTIGO_A_CADA_PADRAO = 12

export type LigacaoDosInterruptores = 'vizinhos' | 'linha' | 'propria'
export const LIGACOES_DOS_INTERRUPTORES: readonly LigacaoDosInterruptores[] = ['vizinhos', 'linha', 'propria']

export type ObjetivoDosInterruptores = 'todas' | 'desenho'
export const OBJETIVOS_DOS_INTERRUPTORES: readonly ObjetivoDosInterruptores[] = ['todas', 'desenho']

export const INTERRUPTORES_MIN = 3
export const INTERRUPTORES_MAX = 9
export const INTERRUPTORES_PADRAO = 6

/**
 * O painel como o jogador o vê (lista branca do recorte): o material, o que
 * cada lampião mostra agora e o objetivo. A regra (quem vira quem) e o começo
 * nunca vão; o desenho só vai quando o mestre o pôs na plaqueta do painel.
 */
export interface InterruptoresNaVista {
  material: MaterialDosInterruptores
  luzes: boolean[]
  objetivo: ObjetivoDosInterruptores
  /** Só no objetivo `desenho` com a plaqueta no painel. */
  desenho: boolean[] | null
  /** O que se aciona: alavanca, botão ou disjuntor (a vista de antes de 29/11 lê como alavanca). */
  controle: ControleDosInterruptores
  /** O fusível que falta (29/11): se já foi posto na caixa. Ausente = o painel não tem fusível fora. */
  pecaQueFalta?: PecaQueFaltaNaVista
}
