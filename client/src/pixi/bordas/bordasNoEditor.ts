import { Container } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import type { MapData } from '../../types/map'

export interface BordasNoEditor {
  readonly camada: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** As peças da imagem exportada, do mapa DELA (já sem segredo). `null` = nenhuma. Quem chama destrói. */
  pintarAParte: (map: MapData) => Container | null
}

/**
 * BORDAS VIVAS NO EDITOR (22/12/2026, itens 6 e 7): o capim, a pedra e a sujeira que nascem na beira e no pé da parede.
 * Assina a store sozinho e se desliga quando a camada é destruída. VAZIO até a frente B encher: camada sem filhos.
 */
export function criarBordasNoEditor(_dep: { el: HTMLElement }): BordasNoEditor {
  const camada = new Container()
  camada.label = 'bordasDoMapa'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  return { camada, ajustarAVista: () => undefined, pintarAParte: () => null }
}
