/**
 * VIDA (rotina de NPC e gente de fundo, R0.1 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`):
 * o mínimo que o mestre monta e que vai ao arquivo. Os dois campos são opcionais, e
 * ausente continua ausente (o mapa de antes abre e grava igual). Nenhuma tela cria
 * vida antes do R1.4 e do R2.4: até lá o relógio da vida (`stores/vidaStore.ts`) não
 * acha nada e não roda.
 *
 * Nada daqui vai ao jogador: o `Token.vida` fica de fora do `tokenForPlayer` (lista
 * branca) e o `MapData.gente` é `fica` no recorte (`lib/nevoa/pacoteDoRecorte.ts`).
 */

/** A vida de uma ficha (`Token.vida`): ela é do relógio da vida, e a rotina e a patrulha antigas a pulam. */
export interface VidaDaFicha {
  /** A sala (id da `Region` com `room`) onde ela passeia. Ausente: a sala onde ela está quando o relógio a acha. */
  sala?: string
}

/** Uma ÁREA DE GENTE (`MapData.gente`): figurantes que passeiam numa sala. Os figurantes em si nunca vão ao mapa. */
export interface AreaDeGente {
  id: string
  /** A sala (id da `Region` com `room`) onde a gente passeia. */
  sala: string
  /** Quantos figurantes a área quer (a cena tem teto: `TETO_DE_GENTE_POR_CENA`, `lib/vida/tipos.ts`). */
  quantidade: number
  /** Liga e desliga a área sem apagar (regra do dono: todo efeito liga e desliga). Ausente = ligada. */
  ligada?: boolean
}

/** O padrão de `AreaDeGente.ligada`. */
export const AREA_DE_GENTE_LIGADA_PADRAO = true

/** Teto de `AreaDeGente.quantidade` lido do arquivo (o teto da cena é menor; isto só barra número absurdo). */
export const QUANTIDADE_MAXIMA_DA_AREA = 200
