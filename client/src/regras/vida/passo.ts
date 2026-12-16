/**
 * O ANEL DO PASSO (R3.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §3 e §7): o passo do jogador é um
 * barulho, e o alcance dele cresce com o quanto ele andou nos últimos 3 segundos (o `barulhos.passo` e o
 * `alcanceDoPasso` do protótipo, `vida.js`). O mestre e o jogador calculam igual: o anel que a jogadora vê na tela
 * (R5, Furtividade ligada) é o mesmo barulho que o guarda ouve. Puro (muro `regras-puras`).
 */

/** A janela em que o passo se conta (ms). */
export const JANELA_DO_PASSO_MS = 3000

/** Os três anéis, em casas de alcance, e até quantas casas andadas na janela vale cada um. */
export const ANEL_DO_PASSO = {
  /** Até 3 casas em 3 s: devagar, quase não se ouve. */
  devagar: { ateCasas: 3, alcance: 1 },
  /** Até 8 casas em 3 s: andando. */
  andando: { ateCasas: 8, alcance: 3 },
  /** Mais que isso: correndo. */
  correndo: { alcance: 7 },
} as const

/**
 * Até quantas casas andadas na janela a ficha ainda conta como PARADA no jeito de andar (`jeitoDeAndar`,
 * `lib/vida/furtividade.ts`): o tremor do arraste não vira "devagar". O alcance do passo usa 0 (qualquer passo soa).
 */
export const PARADO_ATE_CASAS = 0.2

/** O alcance do passo (casas) para quem andou `casas` nos últimos 3 s; parado não faz barulho. */
export function alcanceDoPasso(casas: number): number {
  if (!(casas > 0)) return 0
  if (casas <= ANEL_DO_PASSO.devagar.ateCasas) return ANEL_DO_PASSO.devagar.alcance
  if (casas <= ANEL_DO_PASSO.andando.ateCasas) return ANEL_DO_PASSO.andando.alcance
  return ANEL_DO_PASSO.correndo.alcance
}
