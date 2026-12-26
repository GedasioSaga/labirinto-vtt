import type { FurtividadeNoFio } from '../regras/vida/furtividade'
import { type AvisosDaVidaNoFio, type FiguranteNoFio, GENTE_A_VISTA_MAX } from '../lib/fogFilter'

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

export interface VidaNoFio extends AvisosDaVidaNoFio {
  gente: FiguranteNoFio[]
  /**
   * Cidade viva, C4: os números (de `gente`) de quem está sentado; a página desenha o boneco sentado. Ausente = ninguém
   * sentado. Campo à parte (nunca um 6º número do figurante: o leitor da página derruba item com outro tamanho).
   */
  sentados?: number[]
  /** Os números de quem dorme numa cama à vista dela (o morador, 26/12/2026), no molde de `sentados`. Ausente = ninguém. */
  deitados?: number[]
  /** R5.2: a furtividade da ficha dela (`regras/vida/furtividade.ts`). Ausente = desligada ou sem ficha na cena. */
  fu?: FurtividadeNoFio
}

/**
 * R0.3: além da gente, a `vida` leva os cones dos guardas que ela vê (cortados pela névoa dela), as marcas "?"/"!"
 * sobre as fichas que ela vê e as ondas do barulho só nas casas que ela vê, cada onda uma vez, na tela em que nasce
 * (`lib/nevoa/vidaParaJogador.ts`). A tela sem nada disso é a tela sem o campo.
 */
export function vidaVazia(vida: VidaNoFio | undefined): boolean {
  return vida === undefined || (vida.gente.length === 0 && vida.cones === undefined && vida.marcas === undefined && vida.ondas === undefined && vida.fu === undefined)
}

/** Tetos do leitor do jogador para os avisos (cones à vista, pontos de um cone, marcas, ondas, casas de uma onda). */
export const CONES_NO_FIO_MAX = 80
export const PONTOS_DO_CONE_MAX = 400
export const MARCAS_NO_FIO_MAX = 80
export const ONDAS_NO_FIO_MAX = 8
export const CASAS_DA_ONDA_MAX = 10_000

/** Os avisos da vida como a página os guarda (o leitor da tela já conferiu cada número). */
export interface AvisosDaVidaNaTela {
  /** `[ox, oy, x1, y1, ...]` em 1/16 de casa, a ponta primeiro. */
  readonly cones: readonly (readonly number[])[]
  readonly marcas: readonly { readonly tokenId: string; readonly sinal: '?' | '!' }[]
  /** A onda cortada pela vista dela: a caixa em casas e o custo de cada casa (`-1` = nada ali). */
  readonly ondas: readonly { readonly coluna: number; readonly linha: number; readonly largura: number; readonly alcance: number; readonly custos: readonly number[] }[]
  /** R5.2: a furtividade da ficha dela; ausente = nada a mostrar. */
  readonly furtividade?: FurtividadeNoFio
  /** Cidade viva, C4: os números dos figurantes sentados (`VidaNoFio.sentados`); ausente = ninguém sentado. */
  readonly sentados?: readonly number[]
  /** Quem dorme (`VidaNoFio.deitados`); ausente = ninguém deitado. */
  readonly deitados?: readonly number[]
}

/** Teto do que o leitor do jogador aceita: acima do teto de 80 por cena; a cidade com moradores é cortada nele pelo mestre. */
export const GENTE_NO_FIO_MAX = GENTE_A_VISTA_MAX
