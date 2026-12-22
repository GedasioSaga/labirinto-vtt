/** AS COPAS QUE ABREM na tela do jogador (22/12/2026, item 20): em volta das fichas dele, só no que elas enxergam. */
import type { MapData, RegionPoint } from '../../types/map'
import type { Scene } from './cena'

export function abrirAsCopas(scene: Scene, map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): void {
  // Só as fichas dela: a copa em cima de um colega (ou de um inimigo) segue fechada, e não conta quem está embaixo.
  scene.carimbos.abrir(map.tokens.filter((t) => proprias.includes(t.id)), visao)
}
