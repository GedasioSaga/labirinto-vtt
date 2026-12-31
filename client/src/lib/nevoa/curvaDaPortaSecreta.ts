import { alcasDaParede, curvarParede, pedacosDaParede } from '../../regras/paredeCurva/noMapa'
import type { MapData } from '../../types/map'
import { idOpaco } from './idOpaco'
import { secretDoorAsWall } from './paredesDaPortaSecreta'

const guardados = new WeakMap<MapData, MapData>()

/**
 * A PORTA SECRETA NUMA PAREDE CURVA (31/12/2026), como a jogadora a conhece: a curva inteira, e o contorno da Sala dela, refeitos como se a porta
 * nunca tivesse existido. A porta é um trecho reto no meio da curva, e os pedaços do lado dela são cortados: virar só a porta em parede, como
 * se faz na reta, deixaria um lado chato na curva e, na rede, pedaços de tamanho diferente ali. A forma depende só das pontas e das alças da
 * parede. O id de cada pedaço é opaco e estável: o de verdade não casaria mais com o lugar.
 *
 * Roda antes da primeira conta do recorte (`mapaAteABorda.ts`) e na memória da planta. O MESMO mapa quando não há nenhuma.
 */
export function semPortaSecretaNaCurva(map: MapData): MapData {
  const curvas = new Set(map.walls.flatMap((w) => (w.curva !== undefined && w.door?.secret === true ? [w.curva.id] : [])))
  if (curvas.size === 0) return map
  const pronto = guardados.get(map)
  if (pronto !== undefined) return pronto
  let mapa = map
  const idNovo = new Map<string, string>()
  for (const curva of curvas) {
    const qualquer = map.walls.find((w) => w.curva?.id === curva)
    if (qualquer === undefined) continue
    const pedacos = pedacosDaParede(map.walls, qualquer.id)
    const lisa = { ...mapa, walls: mapa.walls.map((w) => (w.curva?.id === curva ? secretDoorAsWall(w) : w)) }
    mapa = curvarParede(lisa, qualquer.id, alcasDaParede(pedacos).pontos, { arco: pedacos.some((w) => w.curva?.arco === true) })
    for (const w of mapa.walls) if (w.curva?.id === curva && w.door === null) idNovo.set(w.id, idOpaco(`curva:${curva}:${w.curva.n}`))
  }
  const refeito = { ...mapa, walls: mapa.walls.map((w) => ({ ...w, id: idNovo.get(w.id) ?? w.id })) }
  guardados.set(map, refeito)
  return refeito
}
