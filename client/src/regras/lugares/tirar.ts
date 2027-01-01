/** Tirar um lugar pronto. À parte de `montar.ts`: a conta da cidade também tira os dela, e não precisa das plantas. Puro. */
import type { MapData } from '../../types/map'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import type { Trem } from '../../types/mapa/trens'

/** Os trens nas linhas deste lugar, e nas dos que nasceram dentro dele: o que nasceu com ele e os que o mestre pôs. Apagada a linha, saem todos no mesmo passo, como na ferramenta Trilhos. */
export function trensNele(map: MapData, lugar: LugarNoMapa): { readonly dele: readonly Trem[]; readonly doMestre: readonly Trem[] } {
  const dentro = new Set(lugar.dentro)
  const ids = new Set([lugar, ...(map.lugares ?? []).filter((l) => dentro.has(l.id))].flatMap((l) => l.pecas.map((p) => p.id)))
  const nasLinhas = (map.trens ?? []).filter((trem) => ids.has(trem.trilho))
  return { dele: nasLinhas.filter((trem) => ids.has(trem.id)), doMestre: nasLinhas.filter((trem) => !ids.has(trem.id)) }
}

/** O barranco sem os riscos que saem; `null` = não sobrou nada dele. */
function semOsRiscos(barranco: NonNullable<MapData['barranco']>, ids: ReadonlySet<string>): MapData['barranco'] | null {
  const riscos = barranco.riscos.filter((r) => !ids.has(r.id))
  if (riscos.length === barranco.riscos.length) return barranco
  return riscos.length === 0 && barranco.quadrados.length === 0 && barranco.rampas.length === 0 ? null : { ...barranco, riscos }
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
  const { lugares: _antes, plataformas: _p, trilhos: _t, trens: _r, carimbos: _c, aguas: _a, gente: _g, barranco: _b, ...resto } = map
  // A lista que ficou vazia sai do mapa: tirado o último, ele volta a ser o de antes.
  const [carimbos, aguas, gente] = [fica(map.carimbos ?? []), fica(map.aguas ?? []), (map.gente ?? []).filter((area) => !ids.has(area.id) && !ids.has(area.sala))]
  const barranco = map.barranco === undefined ? null : semOsRiscos(map.barranco, ids)
  const [plataformas, trilhos, trens] = [fica(map.plataformas ?? []), fica(map.trilhos ?? []), fica(map.trens ?? [])]
  return {
    ...resto, walls, floor: fica(map.floor), regions: fica(map.regions), props: fica(map.props), stairs: fica(map.stairs),
    ...(plataformas.length === 0 ? {} : { plataformas }), ...(trilhos.length === 0 ? {} : { trilhos }), ...(trens.length === 0 ? {} : { trens }),
    ...(carimbos.length === 0 ? {} : { carimbos }), ...(aguas.length === 0 ? {} : { aguas }), ...(gente.length === 0 ? {} : { gente }), ...(barranco === null ? {} : { barranco }),
    ...(lugares.length === 0 ? {} : { lugares }),
  }
}
