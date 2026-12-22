/**
 * O QUE ESTÁ EM CIMA DE UM MÓVEL (22/12/2026, item 15; `Prop.emCima`): o que anda junto com ele e o que sai junto do
 * recorte. Pura. NEUTRA até a frente D encher.
 */
import type { MapData, Prop } from '../../types/map'

/** Os ids pedidos mais os das peças `emCima` com o centro na pegada de um deles, no mesmo piso. */
export function comOsDeCima(_map: Pick<MapData, 'props'>, ids: readonly string[]): readonly string[] {
  return ids
}

/** A peça está em cima de um móvel escondido ou secreto? O recorte a tira junto: sozinha no ar, ela denunciaria a mesa. */
export function emCimaDeEscondido(_peca: Prop, _props: readonly Prop[]): boolean {
  return false
}
