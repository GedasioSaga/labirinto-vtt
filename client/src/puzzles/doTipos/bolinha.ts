/**
 * O LABIRINTO DA BOLINHA no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ o labirinto da bolinha (28/11, 9º da fila de puzzles)

/**
 * O LABIRINTO DA BOLINHA (`docs/design/puzzles/FILA.md`): uma caixa de madeira
 * entalhada (ou de latão) com um labirinto e uma bolinha de aço. O jogador
 * inclina a caixa para um dos quatro lados e a bolinha rola até bater numa
 * parede; leva a bolinha até a saída sem cair nos buracos, quando o mestre os
 * liga. Por lances: cabe na mesa por turno.
 *
 * O labirinto é um dos de fábrica ou sai da `semente` no `lado` pedido; nos
 * dois, a busca em largura confere que a saída se alcança (sempre tem solução)
 * e dá o mínimo de inclinações, que só o mestre vê. Cada efeito é uma opção que
 * o mestre liga ou desliga: os buracos, para onde a bolinha volta ao cair, o
 * tempo de cada tentativa e o botão Recomeçar do jogador. Mora no `futuro`.
 */
export interface BolinhaDoPuzzle {
  tipo: 'bolinha'
  desenho: DesenhoDaBolinha
  /** No desenho `fabrica`: qual dos labirintos de fábrica. */
  fabrica: LabirintoDeFabrica
  /** No desenho `gerado`: quantas casas por lado (5 a 9) e a semente. */
  lado: number
  semente: number
  material: MaterialDaBolinha
  /** Os buracos ligados: a bolinha que passa por um deles cai e volta (`aoCair`). */
  buracos: boolean
  aoCair: AoCairNaBolinha
  /** Os segundos de cada tentativa, contados da primeira inclinação; 0 = sem limite. Acabou: a bolinha volta ao começo. */
  tempo: number
  /** O jogador pode pôr a bolinha de volta no começo quando quiser. */
  recomecar: boolean
  /** Cair num buraco castiga quem inclinou (29/11, com o castigo da ficha); ausente = cair só faz voltar. */
  castigoNaQueda?: boolean
  /**
   * O desenho à mão (29/11): (2L+1) linhas de (2L+1) letras, como os de fábrica
   * (`#` parede, espaço passagem, `S` começo, `E` saída, `o` buraco). Vale no
   * desenho `mao`; fica guardado quando o mestre troca de desenho e volta.
   */
  mapa?: string[]
}

/** O labirinto: um de fábrica, gerado pela semente ou desenhado à mão pelo mestre (`mao`, 29/11, com o `mapa`). */
export type DesenhoDaBolinha = 'fabrica' | 'gerado' | 'mao'
export const DESENHOS_DA_BOLINHA: readonly DesenhoDaBolinha[] = ['fabrica', 'gerado', 'mao']
export type LabirintoDeFabrica = 'primeiro' | 'claustro' | 'relojoeiro' | 'cripta' | 'serpente'
export const LABIRINTOS_DE_FABRICA: readonly LabirintoDeFabrica[] = ['primeiro', 'claustro', 'relojoeiro', 'cripta', 'serpente']
export type MaterialDaBolinha = 'madeira' | 'latao'
export const MATERIAIS_DA_BOLINHA: readonly MaterialDaBolinha[] = ['madeira', 'latao']
export type AoCairNaBolinha = 'comeco' | 'antes'
export const AO_CAIR_NA_BOLINHA: readonly AoCairNaBolinha[] = ['comeco', 'antes']
export type DirecaoDaBolinha = 'cima' | 'direita' | 'baixo' | 'esquerda'
export const DIRECOES_DA_BOLINHA: readonly DirecaoDaBolinha[] = ['cima', 'direita', 'baixo', 'esquerda']
export const LADO_DA_BOLINHA_MIN = 5
export const LADO_DA_BOLINHA_MAX = 9
export const LADO_DA_BOLINHA_PADRAO = 7
/** O maior tempo de uma tentativa (s). */
export const TEMPO_DA_BOLINHA_MAX = 600

/** Na caixa: a casa da bolinha, as contas, quando a tentativa de agora começou (relógio do host; `null` = não começou) e a última inclinação. */
export interface BolinhaNoProgresso {
  casa: number
  inclinacoes: number
  quedas: number
  esgotados: number
  desde: number | null
  /** `n` é o número da inclinação (as `inclinacoes` depois dela): a tela de quem não inclinou rola a bolinha uma vez por `n`. */
  ultima: { n: number; de: number; direcao: DirecaoDaBolinha; por: QuemMexe } | null
}

/**
 * A caixa como o jogador a vê (lista branca do recorte): o labirinto inteiro
 * (as paredes de cada casa num algarismo hexadecimal: 1 em cima, 2 à direita,
 * 4 embaixo, 8 à esquerda), os buracos ligados, a bolinha e as contas. Nunca
 * vão a semente nem o mínimo de inclinações.
 */
export interface BolinhaNaVista {
  material: MaterialDaBolinha
  lado: number
  paredes: string
  buracos: number[]
  saida: number
  inicio: number
  casa: number
  aoCair: AoCairNaBolinha
  recomecar: boolean
  inclinacoes: number
  quedas: number
  /** Os segundos de cada tentativa (0 = sem limite), quanto falta da de agora (ms; `null` = o relógio não corre) e quantas vezes o tempo acabou. */
  tempo: number
  restaMs: number | null
  esgotados: number
  /** A última inclinação: de onde a bolinha saiu, para que lado, o número dela e quem inclinou. */
  ultima: { n: number; de: number; direcao: DirecaoDaBolinha; por: string } | null
  /** Só no quadro do editor, nunca no fio: as casas onde a bolinha para no caminho mais curto, do começo à saída. */
  rota?: number[]
}
