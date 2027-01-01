/**
 * O QUE AINDA ESTÁ DE PÉ de um lugar pronto: o mestre apaga as peças dele com as ferramentas de sempre. Sem nenhuma, o lugar sai da lista e não
 * segura terreno; sem a placa, ele perde o nome. Pura.
 */
import type { MapData } from '../../types/map'
import { ehCena, type LugarNoMapa } from '../../types/mapa/lugares'

const guardados = new WeakMap<MapData, readonly LugarNoMapa[]>()

/** Os lugares com pelo menos uma peça no mapa. O mesmo mapa devolve a mesma lista. */
export function lugaresVivos(map: MapData): readonly LugarNoMapa[] | undefined {
  const { lugares } = map
  if (lugares === undefined) return undefined
  const pronta = guardados.get(map)
  if (pronta !== undefined) return pronta
  const ids = new Set<string>()
  for (const lista of [map.props, map.floor, map.walls, map.regions, map.carimbos, map.aguas, map.gente, map.stairs, map.plataformas, map.trilhos, map.trens, map.barranco?.riscos]) for (const { id } of lista ?? []) ids.add(id)
  const vivos = lugares.filter((l) => l.pecas.some((p) => ids.has(p.id)))
  const lista = vivos.length === lugares.length ? lugares : vivos
  guardados.set(map, lista)
  return lista
}

/** Os lugares que nasceram nesta cena pronta e ainda são dela, na ordem da lista do mapa. */
export function lugaresDeDentro({ lugares }: Pick<MapData, 'lugares'>, { dentro }: LugarNoMapa): LugarNoMapa[] {
  const ids = new Set(dentro)
  return (lugares ?? []).filter((l) => ids.has(l.id))
}

/** O nome que o mestre pode mudar: o da placa, ou o que a cena pronta guarda. `null` = a placa não está mais no mapa. */
export const nomeEscrito = (map: Pick<MapData, 'props'>, { tipo, placa, nome }: Pick<LugarNoMapa, 'tipo' | 'placa' | 'nome'>): string | null => {
  if (ehCena(tipo)) return nome ?? ''
  if (placa === undefined) return null
  const daPlaca = map.props.find((p) => p.id === placa)
  return daPlaca === undefined ? null : (daPlaca.luminoso?.texto ?? '')
}
