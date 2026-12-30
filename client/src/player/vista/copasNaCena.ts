/** AS COPAS QUE ABREM na tela do jogador (22/12/2026, item 20): em volta das fichas dele, só no que elas enxergam. */
import { folhagemFechadaPara } from '../../regras/copas'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import type { MapData, RegionPoint } from '../../types/map'
import type { Scene } from './cena'

/**
 * O que diz se um ponto está debaixo de copa fechada para ela, com a mesma clareira que `abrirAsCopas` desenha. Vale com
 * as copas ligadas, mesmo com `coberturas.copa.esconde` desligado: aquela chave decide só sobre as fichas, e o baú que a
 * folha cobre não pode responder ao toque nem mostrar o selo. `null` = copas desligadas ou mapa sem copa.
 */
export function folhagemFechada(map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): ((ponto: RegionPoint) => boolean) | null {
  const fichas = map.tokens.filter((t) => proprias.includes(t.id))
  return folhagemFechadaPara({ copa: map.coberturas?.copa, carimbos: map.carimbos, grid: map.grid, fichas, visao })
}

export function abrirAsCopas(scene: Scene, map: MapData, proprias: readonly string[], visao: readonly (readonly RegionPoint[])[]): void {
  // Só as fichas dela: a copa em cima de um colega (ou de um inimigo) segue fechada. As fichas são desenhadas por cima da
  // copa; a do mestre debaixo dela só some da tela com `coberturas.copa.esconde`, e aí nem chega no recorte.
  // Quem voa passa por cima das árvores: elas seguem fechadas embaixo dele.
  const noAr = fichasNoAr(map)
  scene.carimbos.abrir(map.tokens.filter((t) => proprias.includes(t.id) && !noAr.has(t.id)), visao)
}
