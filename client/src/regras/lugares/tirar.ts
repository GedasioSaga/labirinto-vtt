/** Tirar um lugar pronto. À parte de `montar.ts`: a conta da cidade também tira os dela, e não precisa das plantas. Puro. */
import type { MapData } from '../../types/map'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import type { Trem } from '../../types/mapa/trens'

/** Os trens nas linhas deste lugar: o que nasceu com ele e os que o mestre pôs. Apagada a linha, saem todos no mesmo passo, como na ferramenta Trilhos. */
export function trensNele(map: MapData, lugar: LugarNoMapa): { readonly dele: readonly Trem[]; readonly doMestre: readonly Trem[] } {
  const ids = new Set(lugar.pecas.map((p) => p.id))
  const nasLinhas = (map.trens ?? []).filter((trem) => ids.has(trem.trilho))
  return { dele: nasLinhas.filter((trem) => ids.has(trem.id)), doMestre: nasLinhas.filter((trem) => !ids.has(trem.id)) }
}

/** O mapa sem o que estes lugares puseram. O que o mestre acrescentou por cima fica. */
export function semOsLugares(map: MapData, saem: readonly LugarNoMapa[]): MapData {
  if (saem.length === 0) return map
  const ids = new Set(saem.flatMap((l) => l.pecas.map((p) => p.id)))
  const quais = new Set(saem.map((l) => l.id))
  const fica = <T extends { readonly id: string }>(lista: readonly T[]): T[] => lista.filter(({ id }) => !ids.has(id))
  // A porta que o mestre abriu depois partiu a parede: os pedaços novos saem com a sala deles.
  const walls = map.walls.filter((w) => !ids.has(w.id) && (w.regionId === undefined || !ids.has(w.regionId)))
  const lugares = (map.lugares ?? []).filter((l) => !quais.has(l.id))
  const { lugares: _antes, plataformas: _p, trilhos: _t, trens: _r, ...resto } = map
  const [plataformas, trilhos, trens] = [fica(map.plataformas ?? []), fica(map.trilhos ?? []), fica(map.trens ?? [])]
  return {
    ...resto, walls, floor: fica(map.floor), regions: fica(map.regions), props: fica(map.props), stairs: fica(map.stairs),
    ...(plataformas.length === 0 ? {} : { plataformas }), ...(trilhos.length === 0 ? {} : { trilhos }), ...(trens.length === 0 ? {} : { trens }),
    ...(map.carimbos === undefined ? {} : { carimbos: fica(map.carimbos) }),
    ...(map.aguas === undefined ? {} : { aguas: fica(map.aguas) }),
    ...(map.gente === undefined ? {} : { gente: map.gente.filter((area) => !ids.has(area.id) && !ids.has(area.sala)) }),
    ...(lugares.length === 0 ? {} : { lugares }),
  }
}
