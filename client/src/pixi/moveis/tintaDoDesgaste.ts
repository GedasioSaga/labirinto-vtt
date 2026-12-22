/** A TINTA DO DESGASTE (22/12/2026, item 19): o móvel abandonado, saqueado ou queimado escurece por uma tinta só. NEUTRA até a frente D encher: branco não muda a imagem. */
import type { Prop } from '../../types/map'

const SEM_TINTA = 0xffffff

export function tintaDoDesgaste(_prop: Pick<Prop, 'desgaste'>): number {
  return SEM_TINTA
}
