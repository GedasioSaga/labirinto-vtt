/**
 * O GRUPO ESTEVE NESTE MAPA: fica gravado no mundo, para a chave "O grupo pode consultar este mapa" valer também na próxima sessão e para quem
 * entrar depois. Não é um passo do mestre: vai em todos os passos do desfazer com a mesma semente, e nenhum Ctrl+Z esquece onde o grupo foi.
 */
import type { MapData } from '../../types/map'
import { useAdventureStore } from '../adventureStore'
import { emTodosOsPassos } from '../aventura/fatiaDoMapaDeDentro'
import { useMapStore } from '../mapStore'

export function marcarVisitado(mapId: string, semente: number): void {
  const marcar = (m: MapData): MapData => (m.id !== mapId || m.mundo?.semente !== semente || m.mundo.visitado ? m : { ...m, mundo: { ...m.mundo, visitado: true } })
  const { map, past, future } = useMapStore.getState()
  if (map.id === mapId) { useMapStore.setState(emTodosOsPassos({ map, past, future }, marcar)); return }
  const { cache, dirty } = useAdventureStore.getState(), [cena, vaga] = Object.entries(cache).find(([, v]) => v.status === 'ok' && v.map.id === mapId) ?? []
  if (cena === undefined || vaga?.status !== 'ok') return
  useAdventureStore.setState({ cache: { ...cache, [cena]: { ...vaga, ...emTodosOsPassos(vaga, marcar) } }, dirty: { ...dirty, [cena]: true } })
}
