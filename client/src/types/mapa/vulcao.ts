/**
 * O VULCÃO (30/12/2026): uma montanha do Relevo com boca. A lava é `Agua` do mapa, como a de qualquer rio, e o que nasceu com ele anda e sai
 * junto. As escolhas da erupção só guardam o que o mestre mudou; o que falta vem de `regras/erupcao.ts`.
 */

/** Dormindo = lava fria e parada; fumegando = lava escura e fumaça fina; em erupção = lava viva, com pedras e coluna de fumaça. */
export type AtividadeDoVulcao = 'dormindo' | 'fumegando' | 'erupcao'

export interface EscolhasDaErupcao {
  /** 1 a 100: a altura da coluna, o tremor e o clarão. */
  forca: number
  /** Quantos segundos cada erupção dura, e de quantos em quantos segundos uma começa. */
  duracao: number
  intervalo: number
  /** Quando começou a que o mestre soltou, no relógio (ms). As seguintes contam dela. */
  desde?: number
  fumaca: boolean
  /** `#rrggbb`. */
  corDaFumaca: string
  pedras: boolean
  /** 1 a 100. */
  quantasPedras: number
  /** Até onde uma pedra cai, em quadrados da boca. */
  alcance: number
  marcas: boolean
  /** Quantos segundos a marca da pedra fica quente no chão. */
  tempoDaMarca: number
  cinza: boolean
  tremor: boolean
  clarao: boolean
  /** A cinza, o tremor e o clarão chegam também a quem não vê o vulcão. */
  longe: boolean
  /** A pedra que cai em cima de uma ficha a céu aberto fere. */
  dano: boolean
  /** Quanto ela tira, em pontos de vida. */
  quantoDano: number
}

export interface VulcaoDaMontanha {
  /** Que parte do topo é boca, de 0,3 a 0,9. */
  cratera: number
  /** Quanto o chão da boca fica abaixo da borda. */
  fundo: number
  /** Quantos rios de lava ele pediu, e a largura deles em quadrados. */
  rios: number
  larguraDoRio: number
  /** Até onde a cinza vai, em raios da montanha. 0 = sem cinza. */
  cinza: number
  atividade: AtividadeDoVulcao
  /** As formas que nasceram com ele (a cinza, os rios e o lago): andam e saem junto. */
  partes: string[]
  erupcao?: Partial<EscolhasDaErupcao>
}
