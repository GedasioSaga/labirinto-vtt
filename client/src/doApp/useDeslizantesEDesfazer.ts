import { useEffect, useRef } from 'react'
import { desfazerComABatalha } from '../batalhaJanela/ctrlZDaBatalha'
import { cenaAberta } from '../batalhaJanela/mesa'
import { focoDeixaDesfazerGlobal } from '../lib/keymap'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import type { Screen } from '../types/screen'

/** Muda um valor ao vivo pelo deslizante `key`: o passo do Ctrl+Z fecha quando o mestre para de mexer. */
export type MudancaAoVivo = (key: string, applyLive: () => void) => void

/**
 * O desfazer pelo teclado (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y) e os deslizantes do
 * painel, que viram UM passo do desfazer por arrasto. Devolve o
 * `liveSliderChange` que os painéis usam.
 */
export function useDeslizantesEDesfazer(screen: Screen): MudancaAoVivo {
  /**
   * Onda 1, item 4 do plano — sliders de propriedade (intensidade de luz,
   * opacidade de preenchimento, espessura de contorno de região) viram
   * `*Live` (sem histórico) a cada `onChange`, com UM `commitDragHistory` ao
   * fim do gesto — mesmo resultado pro usuário de `moveTokenLive`+
   * `commitDragHistory` no canvas (item 3): 40 arrastos de slider = 1
   * Ctrl+Z, não 40.
   *
   * DIFERENÇA do canvas: lá o fim do gesto é `pointerup`, direto na
   * `Application` do Pixi. Aqui os controles do slider
   * (`LightControls`/`DrawingStyleControls`/`RegionStyleControls`) estão
   * FORA da lista de arquivos desta integração (só `App.tsx`/`mapStore.ts`/
   * `PixiCanvas.tsx`/`labels.ts`/`Toolbar.tsx` — ver plano) e não expõem
   * `onPointerUp` separado do `onChange` do `<input type="range">`. Sem
   * poder tocar esses arquivos, o fim do gesto é detectado por INATIVIDADE
   * (debounce): passado `SLIDER_COMMIT_DEBOUNCE_MS` sem outro `onChange`, o
   * gesto é considerado encerrado e commita. Efeito prático idêntico pro
   * usuário; só o GATILHO do commit muda de "soltei o mouse" pra "parei de
   * mexer".
   */
  const SLIDER_COMMIT_DEBOUNCE_MS = 400
  const sliderDragBefore = useRef<Map<string, MapData>>(new Map())
  const sliderCommitTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  /** Fecha agora os arrastos que esperam a inatividade: o Ctrl+Z com o foco no slider desfaz o arrasto inteiro. */
  const fecharArrastosDeSlider = () => {
    for (const [key, timer] of sliderCommitTimers.current) {
      clearTimeout(timer)
      const before = sliderDragBefore.current.get(key)
      if (before) useMapStore.getState().commitDragHistory(before)
    }
    sliderCommitTimers.current.clear()
    sliderDragBefore.current.clear()
  }

  const liveSliderChange = (key: string, applyLive: () => void) => {
    if (!sliderCommitTimers.current.has(key)) {
      sliderDragBefore.current.set(key, useMapStore.getState().map)
    } else {
      clearTimeout(sliderCommitTimers.current.get(key))
    }
    applyLive()
    const timer = setTimeout(() => {
      const before = sliderDragBefore.current.get(key)
      sliderCommitTimers.current.delete(key)
      sliderDragBefore.current.delete(key)
      if (before) useMapStore.getState().commitDragHistory(before)
    }, SLIDER_COMMIT_DEBOUNCE_MS)
    sliderCommitTimers.current.set(key, timer)
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Fora do editor a tela nem mostra o mapa — desfazer ali desfaria uma
      // edição em silêncio, sem nenhum feedback visual do que mudou.
      if (screen !== 'editor') return

      const target = event.target as HTMLElement | null // cast herdado do App.tsx, movido sem mudar: no keydown da própria janela o alvo é a window (sem tagName)
      // Campo de texto: o Ctrl+Z é dele. Controle deslizante, interruptor e rádio não têm texto: o Ctrl+Z é do mapa.
      if (target && !focoDeixaDesfazerGlobal(target.tagName, target instanceof HTMLInputElement ? target.type : undefined, target.isContentEditable)) return

      const ctrlOrCmd = event.ctrlKey || event.metaKey
      if (!ctrlOrCmd) return
      const key = event.key.toLowerCase()
      // Arrasto de um controle deslizante ainda aberto (o passo dele fecha por inatividade):
      // fecha agora, para o Ctrl+Z desfazer o arrasto inteiro e não ficar um passo órfão depois.
      if (key === 'z' || key === 'y') fecharArrastosDeSlider()

      if (key === 'z' && event.shiftKey) {
        event.preventDefault()
        useMapStore.getState().redo()
        return
      }
      if (key === 'z') {
        event.preventDefault()
        // Com batalha na cena, volta a última coisa do mestre, no mapa ou na batalha; sem batalha, é do mapa como sempre.
        if (!desfazerComABatalha(cenaAberta())) useMapStore.getState().undo()
        return
      }
      if (key === 'y') {
        event.preventDefault()
        useMapStore.getState().redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [screen])

  return liveSliderChange
}
