import { shallow } from 'zustand/shallow'
import { useMapStore } from './mapStore'

/**
 * Assina mudanças em [map.tokens, selection] e no visual das fichas da cena (a
 * moldura, a segunda barra e os efeitos das condições, 22/12/2026) — os únicos
 * campos que exigem redesenhar a camada de tokens do Pixi. Mesmo padrão de
 * gridSubscription.ts/shapesSubscription.ts: evita redraw em mutações não
 * relacionadas (addWall, setCamera, setShowGrid etc).
 */
export function subscribeToTokensRedraw(onChange: () => void): () => void {
  return useMapStore.subscribe(
    (state) => [state.map.tokens, state.selection, state.map.visualDasFichas, state.map.efeitosNasFichas] as const,
    onChange,
    { equalityFn: shallow },
  )
}
