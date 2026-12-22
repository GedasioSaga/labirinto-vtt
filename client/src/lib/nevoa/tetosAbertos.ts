/**
 * O TELHADO ABERTO PARA ELA (22/12/2026, item 24; `RoomMeta.tetoAberto`): de quais Salas a jogadora de dentro recebe o
 * telhado, para vê-lo em volta de si. Só com o contorno já conhecido: quem nasceu dentro sem ver a rua não ganha a marca,
 * senão o desenho contaria o tamanho do prédio. Pura. VAZIA até a frente E1 encher.
 */
import type { RegionPoint } from '../../types/map'

const NENHUM: ReadonlySet<string> = new Set()

export function tetosAbertosDoRecorte(_e: {
  /** O telhado das coberturas está ligado nesta cena. */
  readonly ligado: boolean
  readonly caixas: readonly { readonly id: string; readonly points: readonly RegionPoint[]; readonly broken: boolean }[]
  readonly fechados: ReadonlySet<string>
  /** A mesma régua do telhado fechado. */
  readonly conheceOContorno: (points: readonly RegionPoint[]) => boolean
}): ReadonlySet<string> {
  return NENHUM
}
