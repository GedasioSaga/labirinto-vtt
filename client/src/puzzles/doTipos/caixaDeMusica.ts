/**
 * A CAIXA DE MÚSICA no contrato dos puzzles: os tipos e as constantes que
 * moravam em `puzzles/tipos.ts`, tirados dele na Fase 3 da arrumação
 * (`docs/planos/arrumacao-2026-12/PLANO.md`). O `tipos.ts` os reexporta: quem
 * chama não muda. Só tipos e constantes; do app, só `import type`.
 */
import type { EscalaDaCaixaDeMusica, MelodiaDeFabrica, PassosDaCaixaDeMusica } from '../caixaDeMusica/musica'
import type { QuemMexe } from '../tipos'

// ------------------------------------------------------------------ a caixa de música (29/11, 8º da fila de puzzles)

/**
 * A CAIXA DE MÚSICA (`docs/design/puzzles/FILA.md`): um cilindro de latão com
 * uma grade de furos (passos x lâminas do pente). O jogador põe e tira pinos
 * até a volta do cilindro tocar a melodia da partitura; aí a tampa destrava.
 * O pino da casa `passo * notas + nota` toca a lâmina `nota` no passo `passo`.
 * A melodia é uma das cinco de fábrica ou a do mestre (`montado`). Mora no `futuro`.
 */
export interface CaixaDeMusicaDoPuzzle {
  tipo: 'caixaDeMusica'
  /** `fabrica` = uma das cinco melodias; `montado` = a do mestre (`melodia`, `passos`, `escala`). */
  desenho: 'fabrica' | 'montado'
  fabrica: MelodiaDeFabrica
  passos: PassosDaCaixaDeMusica
  escala: EscalaDaCaixaDeMusica
  /** A melodia do mestre: uma nota ou `PAUSA` (-1) por passo. Só vale no `montado`. */
  melodia: number[]
  /** Os nomes das notas no pente e na partitura. */
  nomesDasNotas: boolean
  /** A partitura presa na tampa; `false` = o mestre a entrega de outro jeito (um documento no mapa). */
  partituraNaTampa: boolean
  material: MaterialDaCaixaDeMusica
  embaralho: number
}

export type MaterialDaCaixaDeMusica = 'nogueira' | 'ebano'
export const MATERIAIS_DA_CAIXA_DE_MUSICA: readonly MaterialDaCaixaDeMusica[] = ['nogueira', 'ebano']
export const ESCALAS_DA_CAIXA_DE_MUSICA: readonly EscalaDaCaixaDeMusica[] = ['pentatonica', 'maior']
/** Os passos de uma volta e as lâminas do pente no maior caso (a escala maior tem 8). */
export const PASSOS_DA_CAIXA_DE_MUSICA_MAX = 16
export const LAMINAS_DA_CAIXA_DE_MUSICA_MAX = 8
/** O teto dos movimentos contados (o leitor corta o que passar). */
export const MOVIMENTOS_DA_CAIXA_DE_MUSICA_MAX = 99_999

/** No cilindro: a forma da grade quando os pinos foram postos (`passos x notas`), as casas com pino (sem repetir, em ordem) e os movimentos. */
export interface CaixaDeMusicaNoProgresso {
  grade: string
  pinos: number[]
  movimentos: number
  /** O último furo que cada pessoa mexeu (`peca` = a casa), o mais recente no fim. Ausente = ninguém ainda (a caixa salva antes de 29/11). */
  ultimas?: { peca: number; por: QuemMexe }[]
}

/**
 * A caixa como o jogador a vê (lista branca do recorte): o pente, os pinos de
 * agora e a partitura, se ela está na tampa. Nunca vão a semente nem, sem a
 * partitura na tampa, a melodia.
 */
export interface CaixaDeMusicaNaVista {
  material: MaterialDaCaixaDeMusica
  passos: PassosDaCaixaDeMusica
  escala: EscalaDaCaixaDeMusica
  nomesDasNotas: boolean
  /** A melodia da partitura; `null` = ela não está na tampa. */
  partitura: number[] | null
  pinos: number[]
  movimentos: number
  /** O último furo que cada pessoa mexeu (`peca` = a casa), com o nome ("Bento"), para acender. */
  ultimas: { peca: number; por: string }[]
}
