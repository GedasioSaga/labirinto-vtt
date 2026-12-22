import { useEffect, useRef } from 'react'
import type { MapData } from '../types/map'
import { useMapStore } from '../stores/mapStore'

/** Sem outra mudança por este tempo, o arrasto vira UM passo do Ctrl+Z (o mesmo prazo dos controles do painel). */
const FIM_DO_ARRASTO_MS = 400

/**
 * O arrasto do controle deslizante anda ao vivo no mapa e vira um passo só do
 * desfazer quando para (ou quando o balão fecha no meio).
 */
export function useArrastoComUmPasso(): (aplicar: () => void) => void {
  const antes = useRef<MapData | null>(null)
  const relogio = useRef<number | null>(null)
  const fechar = () => {
    if (relogio.current !== null) window.clearTimeout(relogio.current)
    relogio.current = null
    const mapaDeAntes = antes.current
    antes.current = null
    if (mapaDeAntes !== null) useMapStore.getState().commitDragHistory(mapaDeAntes)
  }
  useEffect(() => fechar, [])
  return (aplicar) => {
    if (antes.current === null) antes.current = useMapStore.getState().map
    if (relogio.current !== null) window.clearTimeout(relogio.current)
    aplicar()
    relogio.current = window.setTimeout(fechar, FIM_DO_ARRASTO_MS)
  }
}
