/**
 * O ECO DO MECANISMO (27/12/2026): o que a sala sente quando uma alavanca move algo pesado longe dali. Mora na peça que se
 * aciona (`Prop.eco`, `Pin.eco`). A regra é `regras/ecoDoMecanismo.ts`. Só do mestre: nunca sai no recorte do jogador. Grava o
 * formato 17.
 */
export interface EcoDoMecanismo {
  /** Desligado sem perder o que já foi escrito. Ausente = ligado. */
  desligado?: true
  /** Sem poeira, tremor nem som onde a coisa se move. */
  semLugar?: true
  /** Quem está perto e não vê não ouve de que lado veio. */
  semPerto?: true
  /** O que lê quem puxou. Ausente = a frase de sempre. */
  frase?: string
  /** Até onde se ouve, em casas. Ausente = `ALCANCE_DO_ECO.padrao`. */
  alcance?: number
  /** O que lê quem só ouve; a direção entra no fim. Ausente = `O_QUE_PADRAO`. */
  oQue?: string
  /** As forças, de 0 a 1. Ausente = 1; 0 = sem. */
  poeira?: number
  tremor?: number
  som?: number
  /** Os NPCs por perto também ouvem. */
  npcs?: true
}
