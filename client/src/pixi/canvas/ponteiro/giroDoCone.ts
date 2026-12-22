import { giroComGrude } from '../../../lib/alinhamento'
import { isOnConeHandle } from '../../../lib/handleHitArea'
import { naVolta, rumoDe } from '../../../regras/luz/formaDaLuz'
import { useMapStore } from '../../../stores/mapStore'
import type { Light, RegionPoint } from '../../../types/map'
import type { EstadoDoGesto } from '../estadoDoGesto'

/**
 * O GIRO DO CONE da luz escolhida (22/12/2026, item 11): a alça na ponta do cone. O gesto usa os mesmos campos da alça do
 * raio (`draggingLightId`, `lightRadiusDragSnapshot`), então o arrasto inteiro é um Ctrl+Z.
 */

/** Colado na luz (px de mundo) o rumo do ponteiro não quer dizer nada: o cone fica como está. */
const PERTO_DEMAIS = 4

/** O aperto pegou a alça do cone? Se sim, quem chama entra no modo `rotating-light`. */
export function pegouAlcaDoCone(luz: Light, ponto: RegionPoint, escala: number): boolean {
  return isOnConeHandle(luz, ponto, escala)
}

/**
 * Vira o cone para o ponteiro, sem histórico, com o encaixe da alça de girar a sala: de grau em grau, grudando perto de
 * 0, 90, 180 e 270; `livre` (Alt ou Ctrl) solta, e `quinze` (Shift) anda de 15 em 15. Devolve o giro, para a etiqueta.
 */
export function girarCone(gesto: Pick<EstadoDoGesto, 'draggingLightId'>, ponto: RegionPoint, livre: boolean, quinze = false): number | null {
  const { map, updateLightFormaLive } = useMapStore.getState()
  const luz = map.lights.find((l) => l.id === gesto.draggingLightId)
  if (luz?.forma?.cone === undefined || Math.hypot(ponto.x - luz.x, ponto.y - luz.y) < PERTO_DEMAIS) return null
  const giro = naVolta(Math.round(giroComGrude(rumoDe(luz, ponto), quinze, livre)))
  if (giro !== (luz.forma.giro ?? 0)) updateLightFormaLive(luz.id, { ...luz.forma, giro })
  return giro
}
