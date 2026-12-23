/** AS COPAS QUE ABREM na tela do jogador (22/12/2026, item 20): em volta das fichas dele, só no que elas enxergam. */
import { copaFechadaPara } from '../../regras/copas'
import type { MapData, RegionPoint } from '../../types/map'
import type { Scene } from './cena'

/**
 * A COPA QUE ESCONDE (`coberturas.copa.esconde`): o que diz se um ponto está debaixo de copa fechada para ela, com a
 * mesma clareira que `abrirAsCopas` desenha. `null` = a chave desligada ou mapa sem copa.
 */
export function folhagemFechada(map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): ((ponto: RegionPoint) => boolean) | null {
  const fichas = map.tokens.filter((t) => proprias.includes(t.id))
  return copaFechadaPara({ copa: map.coberturas?.copa, carimbos: map.carimbos, grid: map.grid, fichas, visao })
}

export function abrirAsCopas(scene: Scene, map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): void {
  // Só as fichas dela: a copa em cima de um colega (ou de um inimigo) segue fechada. As fichas são desenhadas por cima da
  // copa; a do mestre debaixo dela só some da tela com `coberturas.copa.esconde`, e aí nem chega no recorte.
  scene.carimbos.abrir(map.tokens.filter((t) => proprias.includes(t.id)), visao)
}
