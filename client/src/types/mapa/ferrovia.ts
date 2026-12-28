/** Os trilhos que o mestre desenha (28/12/2026). Lidos em `lib/doMapFile/trilhosDoArquivo.ts`; a conta mora em `regras/ferrovia/`. */

import type { NoPiso } from './pisos'
import type { RegionPoint } from './salas'

/** Muda o desenho: `carga` tem brita e dormente de madeira; `metro`, laje de concreto; `mina`, só o dormente e o aço no chão. */
export type TipoDoTrilho = 'carga' | 'metro' | 'mina'

/** `ponte`: passa por cima, sem brita, com viga e cabeceira. `tunel`: some da jogadora entre uma boca e a outra. */
export type JeitoDoTrecho = 'ponte' | 'tunel'

/**
 * Um pedaço da linha com um jeito próprio. `de` e `ate` são medidos na lista de pontos, em índice e fração: 2,5 é o meio do
 * caminho entre o terceiro e o quarto ponto. Mexer num ponto leva o trecho junto.
 */
export interface TrechoDoTrilho {
  jeito: JeitoDoTrecho
  de: number
  ate: number
}

/** Uma linha de trem. É chão: não barra ficha, luz nem visão. */
export interface Trilho extends NoPiso {
  id: string
  /** Pontos de controle da curva suave, em px do mundo. A ordem é o sentido de ida. */
  pontos: RegionPoint[]
  tipo: TipoDoTrilho
  /** A distância entre os dois trilhos de aço, em casas. */
  bitola: number
  /** A linha fecha uma volta: do último ponto ela segue para o primeiro, que NÃO se repete na lista. */
  anel?: true
  /** Em ordem e sem um entrar no outro. Ausente = toda no chão. */
  trechos?: TrechoDoTrilho[]
  /** Só do mestre. */
  nome?: string
  /** Oculta dos jogadores. */
  secret?: true
}

/**
 * SÓ NO RECORTE: o desenho dos trilhos de um bloco de 8 x 8 casas, pronto (`regras/ferrovia/blocoDeTrilhos.ts`). Sem id, sem nome
 * e sem dizer que dois pedaços são da mesma linha.
 */
export interface BlocoDeTrilhos {
  /** `<coluna>,<linha>` do bloco. */
  id: string
  /** Os pedaços do bloco, em base64. */
  p: string
}
