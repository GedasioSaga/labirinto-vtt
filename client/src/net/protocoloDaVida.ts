import type { FiguranteNoFio } from '../lib/fogFilter'

/**
 * VIDA NO FIO (R0.2a de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): o campo `vida` da tela do jogador.
 *
 * - `snapshot.vida`: a gente de fundo à vista dele agora (`lib/nevoa/genteParaJogador.ts`). Ausente = ninguém à
 *   vista; o mestre nunca manda `{ gente: [] }` na tela inteira, para a mesa sem vida e a mesa com a gente toda
 *   escondida mandarem a mesma tela.
 * - `patch.vida`: a lista inteira de agora; `{ gente: [] }` = ninguém mais à vista; ausente = a mesma de antes.
 * - Só vai a quem avisou `vida: true` no `view.patches` (`LeituraDoPatch.vida`). A página antiga não recebe o
 *   campo nem tela nenhuma por causa da vida: o recorte dela nem olha a gente (`ViewInputs.gente` fica vazio).
 *
 * Nunca vai: o id verdadeiro do figurante, quantos a cena tem, a área, o alvo, a espera, o jeito, o dia, a ronda,
 * o estado nem a suspeita. A ficha com vida (`Token.vida`) sai como qualquer ficha, sem o campo (`tokenForPlayer`).
 */
export type { FiguranteNoFio }

export interface VidaNoFio {
  gente: FiguranteNoFio[]
}

/** Teto do que o leitor do jogador aceita: acima do teto de 80 por cena, com folga. */
export const GENTE_NO_FIO_MAX = 200
