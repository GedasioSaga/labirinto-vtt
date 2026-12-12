/**
 * O NICHO FUNERÁRIO (lote L05 de 24/11/2026, item 45, o lóculo de parede da cripta do mapa 8): duas FORMAS no
 * painel ("Forma": Fechado | Aberto), como as versões da cova (`cova.ts`):
 *
 * - Fechado: a laje inteira tapando o lóculo, com o epitáfio e as quatro rosetas de bronze;
 * - Aberto: a laje partida e caída na frente, o lóculo escuro com o crânio e os ossos à vista.
 *
 * As duas têm a mesma pegada; trocar a forma não mexe no tamanho (o mestre pode ter esticado).
 *
 * O mapa grava só o que difere do padrão (`Prop.mobiliaForma`): `'aberto'`; ausente = fechado (o nicho novo e o
 * já salvo). A imagem com textura lê a forma como a `variante` (0 fechado, 1 aberto).
 *
 * Sem import de Pixi nem de `types/map.ts`: função pura, sem ciclo.
 */

export type FormaDoNichoFunerario = 'fechado' | 'aberto'

/** A ordem do painel: a primeira é a de partida. */
export const FORMAS_DO_NICHO_FUNERARIO: readonly FormaDoNichoFunerario[] = ['fechado', 'aberto']

/** A forma da `variante` da imagem (0 fechado, 1 aberto); fora da faixa = o fechado. */
export function lerVarianteDoNichoFunerario(variante: number): FormaDoNichoFunerario {
  return FORMAS_DO_NICHO_FUNERARIO[Number.isInteger(variante) && variante >= 0 && variante < FORMAS_DO_NICHO_FUNERARIO.length ? variante : 0]
}
