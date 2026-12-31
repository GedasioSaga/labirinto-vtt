/**
 * A FORMA DO TELHADO da Sala (30/12/2026): tudo o que o telhado tem além do material e da cor (que seguem em
 * `RoomMeta.modeloDoTeto` e `corDoTeto`). O campo inteiro é opcional, e cada opção também: ausente é o telhado de fábrica,
 * as quatro águas de sempre. A conta da forma é de `regras/telhado/`, e o desenho, de `texturas/formasDoTelhado/`.
 */

export const FORMAS_DO_TELHADO = [
  'quatroAguas',
  'duasAguas',
  'umaAgua',
  'mansarda',
  'celeiro',
  'duploM',
  'borboleta',
  'dentesDeSerra',
  'terraco',
  'berco',
  'piramide',
  'cone',
  'pagode',
  'cruzado',
  'octogonal',
  'jardim',
] as const

export type FormaDoTelhado = (typeof FORMAS_DO_TELHADO)[number]

/** O que mora no terraço. Todos aparecem de fábrica; o que o mestre desliga vai para `semNoTerraco`. */
export const COISAS_DO_TERRACO = ['escada', 'tanque', 'varal', 'horta'] as const

export type CoisaDoTerraco = (typeof COISAS_DO_TERRACO)[number]

export interface TelhadoDaSala {
  forma?: FormaDoTelhado
  /** Graus, de 10 a 60, de 5 em 5. Ausente = 30. */
  inclinacao?: number
  /** Quanto o telhado passa da parede, em px do mapa, de 2 a 20. Ausente = 8. */
  beiral?: number
  /** `true` = a cumeeira corre no lado curto da sala. */
  atravessada?: true
  /** Para onde a água desce, em quartos de volta a partir da frente da sala (o sul dela). Ausente = para a frente. */
  descida?: 1 | 2 | 3
  /** Quantas chaminés, de 2 a 4. Ausente = uma. Ligar e desligar segue em `RoomMeta.chamine`. */
  quantasChamines?: number
  /** A chaminé solta fumaça. */
  fumaca?: true
  /** Águas-furtadas (as janelinhas do telhado), de 1 a 6. */
  lucarnas?: number
  /** As águas-furtadas ficam apagadas à noite. */
  lucarnasApagadas?: true
  /** De 1 a 4. */
  claraboias?: number
  cataVento?: true
  cumeeiraEnfeitada?: true
  calha?: true
  /** O canto da torrinha: 1 = de cima à esquerda da sala, e segue o relógio. */
  torrinha?: 1 | 2 | 3 | 4
  semNoTerraco?: CoisaDoTerraco[]
  /** Quanta neve juntou em cima, de 5 a 100, de 5 em 5. Ausente = nenhuma. É do telhado, com ou sem a neve do Ambiente. Grava o formato 71. */
  neve?: number
}

/** Os limites de cada número, iguais no arquivo, no painel e na conta. */
export const LIMITES_DO_TELHADO = {
  inclinacao: { min: 10, max: 60, passo: 5, fabrica: 30 },
  beiral: { min: 2, max: 20, passo: 1, fabrica: 8 },
  quantasChamines: { min: 2, max: 4 },
  lucarnas: { min: 1, max: 6 },
  claraboias: { min: 1, max: 4 },
  torrinha: { min: 1, max: 4 },
  neve: { min: 5, max: 100, passo: 5 },
} as const
