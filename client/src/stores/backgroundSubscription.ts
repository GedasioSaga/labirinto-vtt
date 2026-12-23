import { forcaDoFundo } from '../lib/fundoDoJogador'
import { useMapStore } from './mapStore'

/** A imagem de fundo trocou, ou o mestre mudou a força dela (item 27). */
export function subscribeToBackgroundRedraw(onChange: () => void): () => void {
  const largarImagem = useMapStore.subscribe((state) => state.map.background, onChange)
  const largarForca = useMapStore.subscribe((state) => forcaDoFundo(state.map), onChange)
  return () => {
    largarImagem()
    largarForca()
  }
}
