import { startTransition, useEffect, useState } from 'react'
import { useMapStore } from '../stores/mapStore'
import { mudancaDeFundo } from '../stores/mudancaDeFundo'
import type { MapData } from '../types/map'

/**
 * O MAPA QUE A TELA DO EDITOR LÊ (16/12/2026): o mesmo da store, mas a mudança de fundo (o tique da vida, `emFundo`)
 * entra como transição do React. A transição se reparte entre os quadros e cede ao gesto; a mudança do mestre (clique,
 * tecla, campo) entra na hora, como antes, e o campo controlado não volta para o valor velho.
 *
 * O `useSyncExternalStore` do zustand sempre refaz a tela num bloco só, então a assinatura aqui é à mão: o estado do
 * React segue a store, e a montagem confere se ela mudou entre o primeiro render e a assinatura.
 */
export function useMapaDaTela(): MapData {
  const [mapa, setMapa] = useState(() => useMapStore.getState().map)
  useEffect(() => {
    setMapa(useMapStore.getState().map)
    return useMapStore.subscribe((estado, antes) => {
      if (estado.map === antes.map) return
      if (mudancaDeFundo()) startTransition(() => setMapa(estado.map))
      else setMapa(estado.map)
    })
  }, [])
  return mapa
}
