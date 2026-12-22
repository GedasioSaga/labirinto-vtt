/**
 * O TELHADO ABERTO PARA ELA (22/12/2026, item 20; `RoomMeta.tetoAberto`): de quais Salas a jogadora de dentro recebe o
 * telhado, para vê-lo em volta de si. Só com o contorno já conhecido: quem nasceu dentro sem ver a rua não ganha a marca,
 * senão o desenho contaria o tamanho do prédio. Pura.
 */
import type { RegionPoint } from '../../types/map'

const NENHUM: ReadonlySet<string> = new Set()

export function tetosAbertosDoRecorte(e: {
  /** O telhado das coberturas está ligado nesta cena. */
  readonly ligado: boolean
  readonly caixas: readonly { readonly id: string; readonly points: readonly RegionPoint[]; readonly broken: boolean }[]
  readonly fechados: ReadonlySet<string>
  /** A mesma régua do telhado fechado. */
  readonly conheceOContorno: (points: readonly RegionPoint[]) => boolean
}): ReadonlySet<string> {
  if (!e.ligado) return NENHUM
  // A Sala quebrada está sempre em `fechados`; o teste próprio dela não deixa a marca depender dessa ordem.
  return new Set(e.caixas.filter((c) => !c.broken && !e.fechados.has(c.id) && e.conheceOContorno(c.points)).map((c) => c.id))
}
