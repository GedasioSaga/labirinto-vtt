/**
 * A PIRÂMIDE EM DEGRAUS (lote L08 de 24/11/2026, item 71, a peça principal do templo na selva do mapa 6): duas
 * FORMAS no painel ("Forma": Seca | Alagada), como as versões da cova (`cova.ts`) e do nicho funerário:
 *
 * - Seca: os quatro degraus de laje, com o musgo nas juntas, umas folhas secas e pouca planta;
 * - Alagada: cada degrau vira um tanque raso, a água parada presa pela mureta, com a folhagem cobrindo a borda e
 *   as plantas boiando.
 *
 * As duas têm a mesma pegada; trocar a forma não mexe no tamanho (o mestre pode ter esticado).
 *
 * O mapa grava só o que difere do padrão (`Prop.mobiliaForma`): `'alagada'`; ausente = seca (a pirâmide nova e a
 * já salva). A imagem com textura lê a forma como a `variante` (0 seca, 1 alagada).
 *
 * Sem import de Pixi nem de `types/map.ts`: função pura, sem ciclo.
 */

export type FormaDaPiramideEmDegraus = 'seca' | 'alagada'

/** A ordem do painel: a primeira é a de partida. */
export const FORMAS_DA_PIRAMIDE_EM_DEGRAUS: readonly FormaDaPiramideEmDegraus[] = ['seca', 'alagada']

/** A forma da `variante` da imagem (0 seca, 1 alagada); fora da faixa = a seca. */
export function lerVarianteDaPiramideEmDegraus(variante: number): FormaDaPiramideEmDegraus {
  return FORMAS_DA_PIRAMIDE_EM_DEGRAUS[Number.isInteger(variante) && variante >= 0 && variante < FORMAS_DA_PIRAMIDE_EM_DEGRAUS.length ? variante : 0]
}
