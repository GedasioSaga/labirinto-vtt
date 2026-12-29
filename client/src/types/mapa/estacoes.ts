/**
 * AS ESTAÇÕES DOS TRENS (28/12/2026). O mapa guarda em que linha e em que lugar dela o trem para, e de que lado fica a plataforma; o piso
 * desenhado e a hora de abrir a porta são conta (`regras/ferrovia/plataforma.ts` e `estacao.ts`).
 */
export interface Estacao {
  id: string
  /** O que está escrito na placa. */
  nome: string
  /** A linha, e o lugar dela na lista de pontos (índice e fração, a régua dos trechos): é onde para o meio do trem. */
  trilho: string
  pos: number
  /** De que lado do sentido de ida da linha fica a plataforma: 1 = direita. */
  lado: 1 | -1
  /** Segundos com as portas abertas. */
  esperaS: number
  /** O comprimento da plataforma, em casas; 0 = sem desenho. Ausente = o de fábrica (`PLATAFORMA`). */
  plataforma?: number
  /** Oculta dos jogadores: o trem para nela do mesmo jeito. */
  secret?: true
}

/** Um pedaço do piso da plataforma, em px: os dois cantos da beira do trilho e os dois do fundo, na ordem do contorno. */
export type FatiaDaPlataforma = readonly [number, number, number, number, number, number, number, number]

export interface PlacaDaEstacao {
  x: number
  y: number
  /** Em radianos, nunca de cabeça para baixo. */
  ang: number
  nome: string
}

/** O que a jogadora conhece das estações: os pedaços de piso e as placas que ela viu, por lugar. Nada diz de que estação é cada pedaço. */
export interface EstacoesVistas {
  fatias: FatiaDaPlataforma[]
  placas: PlacaDaEstacao[]
}
