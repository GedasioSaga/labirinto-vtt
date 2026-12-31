/** Tirar uma megaestrutura do mapa: sai só o que ela pôs, e o mapa que cresceu para ela volta ao tamanho de antes. O que o mestre acrescentou por cima fica. Puro. */
import type { MapData } from '../../types/map'
import type { MegaNoMapa } from '../../types/mapa/megaestruturas'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { comOTamanhoDeAntes } from './tamanho'

export function semAMega(map: MapData, mega: MegaNoMapa): MapData {
  const ids = new Set(mega.pecas.map((p) => p.id))
  const fica = <T extends { readonly id: string }>(lista: readonly T[]): T[] => lista.filter(({ id }) => !ids.has(id))
  const megas = fica(map.megaestruturas ?? []).filter((m) => m.id !== mega.id)
  const { megaestruturas: _antes, abismos, plataformas, carimbos, aguas, gente, ...resto } = map
  // A lista que ficou vazia sai do mapa: tirada a última, ele volta a ser o de antes.
  const sobra = <T extends { readonly id: string }>(campo: 'abismos' | 'plataformas' | 'carimbos' | 'aguas', lista: readonly T[] | undefined): Record<string, T[]> => (lista === undefined || fica(lista).length === 0 ? {} : { [campo]: fica(lista) })
  const areas = gente?.filter((area) => !ids.has(area.id) && !ids.has(area.sala))
  return comOTamanhoDeAntes(comAsMuralhasNoLugar({
    ...resto, floor: fica(map.floor), regions: fica(map.regions), props: fica(map.props), stairs: fica(map.stairs), tokens: fica(map.tokens),
    // A porta que o mestre abriu depois partiu a parede: os pedaços novos saem com a sala deles.
    walls: map.walls.filter((w) => !ids.has(w.id) && (w.regionId === undefined || !ids.has(w.regionId))),
    ...sobra('abismos', abismos), ...sobra('plataformas', plataformas), ...sobra('carimbos', carimbos), ...sobra('aguas', aguas),
    ...(areas === undefined || areas.length === 0 ? {} : { gente: areas }),
    ...(megas.length === 0 ? {} : { megaestruturas: megas }),
  }), mega)
}
