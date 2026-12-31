/** TELA POR CIMA DO MAPA DO MESTRE: o canvas, a câmera que ele publica e o caminho da tela para o mundo. Quem desenha alças e barrinhas presas ao mapa usa daqui. */
import { useEffect, useState } from 'react'
import { cameraDoCanvas } from '../lib/canhao/cameraDoMapa'
import type { Camera } from '../lib/canhao/desenhoDoTiro'
import type { RegionPoint } from '../types/map'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O canvas do mapa. A cena que abre já com peças monta a tela antes de ele existir: procura a cada quadro até achar. */
export function useCanvasDoMapa(): HTMLElement | null {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)
  useEffect(() => {
    let quadro = 0
    const procurar = (): void => {
      const achado = document.querySelector<HTMLElement>(MAPA_DO_MESTRE)
      if (achado === null) quadro = requestAnimationFrame(procurar)
      else setAlvo(achado)
    }
    procurar()
    return () => cancelAnimationFrame(quadro)
  }, [])
  return alvo
}

/** A câmera de agora. Cada mudança dela refaz só as poucas peças que a usam. */
export function useCamera(alvo: HTMLElement | null): Camera | null {
  const [camera, setCamera] = useState<Camera | null>(null)
  useEffect(() => {
    if (alvo === null) return undefined
    const seguir = (): void => setCamera(cameraDoCanvas(alvo))
    seguir()
    const vigia = new MutationObserver(seguir)
    vigia.observe(alvo, { attributes: true, attributeFilter: ['data-camera'] })
    return () => vigia.disconnect()
  }, [alvo])
  return camera
}

/** Da tela para o mundo, pela câmera do instante: a roda do mouse pode aproximar o mapa no meio do arrasto. */
export function noMundo(alvo: HTMLElement, evento: { readonly clientX: number; readonly clientY: number }): RegionPoint | null {
  const camera = cameraDoCanvas(alvo)
  if (camera === null) return null
  const { left, top } = alvo.getBoundingClientRect()
  return { x: (evento.clientX - left - camera.x) / camera.escala, y: (evento.clientY - top - camera.y) / camera.escala }
}
