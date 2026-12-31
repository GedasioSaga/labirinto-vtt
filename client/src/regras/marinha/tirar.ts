/** Tirar uma base do mapa: sai só o que ela pôs, e o mapa que cresceu para ela volta ao tamanho de antes. O que o mestre acrescentou por cima fica. Puro. */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { BaseNoMapa } from '../../types/mapa/marinha'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { cenaDoRelevo, comOGestoNoRelevo } from '../relevo/noMapa'
import { comOTamanhoDeAntes } from './tamanho'

export function semABase(map: MapData, base: BaseNoMapa): MapData {
  const ids = new Set(base.pecas.filter((p) => p.tipo !== 'relevo').map((p) => p.id))
  const fica = <T extends { readonly id: string }>(lista: readonly T[]): T[] => lista.filter(({ id }) => !ids.has(id))
  const bases = (map.basesDaMarinha ?? []).filter((b) => b.id !== base.id)
  const { basesDaMarinha: _antes, ...resto } = map
  const sem: MapData = {
    ...resto, floor: fica(map.floor), regions: fica(map.regions), props: fica(map.props), stairs: fica(map.stairs),
    // A porta que o mestre abriu depois partiu a parede: os pedaços novos saem com a sala deles.
    walls: map.walls.filter((w) => !ids.has(w.id) && (w.regionId === undefined || !ids.has(w.regionId))),
    ...(map.carimbos === undefined ? {} : { carimbos: fica(map.carimbos) }),
    ...(map.aguas === undefined ? {} : { aguas: fica(map.aguas) }),
    ...(map.gente === undefined ? {} : { gente: map.gente.filter((area) => !ids.has(area.id) && !ids.has(area.sala)) }),
    ...(bases.length === 0 ? {} : { basesDaMarinha: bases }),
  }
  // O número da forma do relevo recomeça em cada andar: o '1' do térreo não é o '1' de cima, que pode ser do mestre.
  const morros = new Map<number, Set<string>>()
  for (const { tipo, id, piso = pisoDe(base) } of base.pecas) if (tipo === 'relevo') morros.set(piso, (morros.get(piso) ?? new Set<string>()).add(id))
  const semMorro = [...morros].reduce((atual, [piso, saem]) => {
    const { piso: andar } = cenaDoRelevo(atual, piso)
    return comOGestoNoRelevo(atual, piso, { piso: { ...andar, formas: andar.formas.filter((f) => !saem.has(f.id)) }, id: null, avisos: [] }).map
  }, sem)
  return comOTamanhoDeAntes(comAsMuralhasNoLugar(semMorro), base)
}
