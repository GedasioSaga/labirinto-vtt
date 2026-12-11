/**
 * A COOPERAÇÃO EM DOIS LUGARES no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { QuemMexe } from '../tipos'
import type { MaterialDosInterruptores } from './interruptores'

// ------------------------------------------------------------------ a cooperação em dois lugares (28/11, 4º da fila de puzzles)

/**
 * A COOPERAÇÃO EM DOIS LUGARES (`docs/design/puzzles/FILA.md`): dois ou três
 * pontos do mapa ligados ao MESMO puzzle (uma alavanca numa sala e outra noutra,
 * uma placa de pressão, o botão de um painel). Cada ponto só obedece a quem tem
 * a ficha encostada nele (o host confere o alcance, a régua do selo), e o puzzle
 * cede quando todos foram acionados dentro da mesma janela (`janela`, em
 * segundos). Uma pessoa vale por um ponto só: acionar outro solta o de antes.
 *
 * O primeiro ponto é o lugar do desafio; os outros moram no desafio
 * (`Desafio.outrosLugares`), porque são do mapa e não do puzzle: a cópia que
 * volta do modelo não os apaga. Mora no `futuro`, como os interruptores.
 */
export interface CooperacaoDoPuzzle {
  tipo: 'cooperacao'
  material: MaterialDosInterruptores
  /** Em segundos, de `JANELA_MIN` a `JANELA_MAX`. */
  janela: number
  /** De `PONTOS_MIN` a `PONTOS_MAX`, um por lugar no mapa, na ordem do mestre. */
  pontos: PontoDaCooperacao[]
}

export interface PontoDaCooperacao {
  /** O que o jogador encontra ali. */
  arte: ArteDoPonto
  /** O nome que todos leem ("Cripta"); vazio = "Ponto 2". */
  rotulo: string
}

export type ArteDoPonto = 'alavanca' | 'placa' | 'painel'
export const ARTES_DO_PONTO: readonly ArteDoPonto[] = ['alavanca', 'placa', 'painel']

export const PONTOS_MIN = 2
export const PONTOS_MAX = 3
export const JANELA_MIN = 2
export const JANELA_MAX = 30
export const JANELA_PADRAO = 5
export const ROTULO_DO_PONTO_MAX = 24

/** Quem acionou um ponto e quando (o relógio do host). */
export interface AcionamentoDoPonto {
  em: number
  por: QuemMexe
}

/**
 * A cooperação como o jogador a vê (lista branca do recorte): cada ponto com o
 * que tem, o nome, se está aceso, quanto falta para apagar (`restaMs`, contado
 * no host na hora da vista) e quem o acionou (só o nome). `meuPonto` = onde a
 * ficha dele está; `null` = o teste do editor, em que o mestre usa todos. Os
 * lugares no mapa nunca vão.
 */
export interface CooperacaoNaVista {
  material: MaterialDosInterruptores
  janela: number
  meuPonto: number | null
  pontos: PontoNaVista[]
}

export interface PontoNaVista {
  arte: ArteDoPonto
  rotulo: string
  aceso: boolean
  restaMs: number
  /** O nome de quem acionou; `''` = ninguém (ou já apagou). */
  por: string
}
