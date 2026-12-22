import { Container } from 'pixi.js'
import type { RegionPoint } from '../../types/map'
import type { CoberturasDoMapa } from '../../types/mapa/coberturas'
import { createCarimbosRenderer, type CarimbosRenderer, type EntradaDosCarimbos, type OpcoesDosCarimbos } from '../drawCarimbos'

export interface EntradaComCopas extends EntradaDosCarimbos {
  /** `MapData.coberturas.copa`. Ausente ou desligada = todo carimbo no chão, como antes. */
  copa?: CoberturasDoMapa['copa']
}

export interface OpcoesDasCopas extends OpcoesDosCarimbos {
  /** Onde a ficha está desenhada agora: a clareira acompanha o deslize. Ausente = o ponto dado em `abrir`. */
  ondeEstaAFicha?: (tokenId: string) => RegionPoint | null
}

export interface CarimbosComCopas extends Omit<CarimbosRenderer, 'atualizar'> {
  /** As copas, acima dos móveis e das paredes. Escondido enquanto não há copa. */
  readonly copas: Container
  atualizar: (entrada: EntradaComCopas | null) => void
  /** As fichas que podem abrir clareira. `visao` (jogador) limita o furo ao que ela enxerga. */
  abrir: (fichas: readonly { readonly id: string; readonly x: number; readonly y: number }[], visao?: readonly (readonly RegionPoint[])[]) => void
}

/**
 * OS CARIMBOS E AS COPAS (22/12/2026, item 20): o desenhista de sempre, mais a camada em que a copa da árvore cobre o que
 * está embaixo e abre em volta da ficha. VAZIO até a frente E1 encher: todo carimbo segue no chão.
 */
export function createCarimbosComCopas(opcoes: OpcoesDasCopas = {}): CarimbosComCopas {
  const base = createCarimbosRenderer(opcoes)
  const copas = new Container()
  copas.label = 'copas'
  copas.eventMode = 'none'
  copas.interactiveChildren = false
  copas.visible = false
  return { ...base, copas, abrir: () => undefined }
}
