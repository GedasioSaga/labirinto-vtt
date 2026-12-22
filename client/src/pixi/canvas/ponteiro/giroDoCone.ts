import type { Light, RegionPoint } from '../../../types/map'
import type { EstadoDoGesto } from '../estadoDoGesto'

/**
 * O GIRO DO CONE da luz escolhida (22/12/2026, item 11): a alça na ponta do cone. O gesto usa os mesmos campos da alça do
 * raio (`draggingLightId`, `lightRadiusDragSnapshot`), então o arrasto inteiro é um Ctrl+Z. VAZIO até a frente A2 encher:
 * não há alça, e o modo `rotating-light` nunca começa.
 */

/** O aperto pegou a alça do cone? Se sim, quem chama entra no modo `rotating-light`. */
export function pegouAlcaDoCone(_luz: Light, _ponto: RegionPoint, _escala: number): boolean {
  return false
}

/** Vira o cone para o ponteiro, sem histórico. `livre` (Alt) = sem encaixe de grau. */
export function girarCone(_gesto: Pick<EstadoDoGesto, 'draggingLightId'>, _ponto: RegionPoint, _livre: boolean): void {}
