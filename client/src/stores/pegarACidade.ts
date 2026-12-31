import { useFerramentaDoBairro } from './ferramentaDoBairro'
import { useMapStore } from './mapStore'

/** O botão Cidade, da barra ou da busca: abre SEMPRE no cartão "A cidade", mesmo que da última vez ela tenha ficado na Muralha ou com uma casa escolhida. */
export function pegarACidade(): void {
  useFerramentaDoBairro.getState().setModo('mover')
  useMapStore.getState().setActiveTool('bairro')
}
