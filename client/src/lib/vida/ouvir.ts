/**
 * QUEM OUVIU (R0.3 da rotina de NPC): fachada. A onda do barulho mora em `regras/vida/onda.ts` desde o R3.1 (é regra
 * que o mestre e o jogador calculam igual); daqui só sai o que o R0.3 já importava, mais o alcance do tiro.
 */
export { CUSTO_DA_PAREDE, CUSTO_DA_PORTA_FECHADA, custoAte, type OndaDoBarulho, ondaDoBarulho, type Ouvinte, type QuemOuviu, quemOuviu } from '../../regras/vida/onda'

/** O tiro do protótipo chega a 24 casas. */
export const ALCANCE_DO_TIRO = 24
