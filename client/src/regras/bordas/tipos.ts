/** OS TIPOS DE PEÇA das bordas vivas (22/12/2026, itens 6 e 7). Pura. */

/** A ORDEM é o número gravado no bloco: só acrescentar no fim, até 32. */
export const TIPOS_DE_PECA = ['capim', 'capim-seco', 'flor', 'junco', 'samambaia', 'folha', 'galho', 'seixo', 'pedra', 'pedra-com-neve', 'concha', 'musgo', 'poeira', 'entulho', 'palha', 'ferrugem', 'teia', 'neve'] as const
export type TipoDePeca = (typeof TIPOS_DE_PECA)[number]

export interface PecaDaBorda {
  tipo: TipoDePeca
  /** Centro, em px de mundo. */
  x: number
  y: number
  /** Radianos, em 16 passos. */
  giro: number
  /** Multiplica o tamanho do tipo: 0,6 a 1,4, em 8 passos. */
  escala: number
  /** 0 a 7: qual desenho do tipo. */
  variante: number
}
