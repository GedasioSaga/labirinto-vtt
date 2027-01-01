import type { Camera } from './desenhoDoTiro'

/**
 * A câmera que o canvas do mapa publica em `data-camera` ("x y escala", em px de tela). Torta, curta ou com escala
 * zero ou negativa: `null`. Uma leitura só para o palco (`components/canhao/PalcoDoCanhao.tsx`) e a mira do mestre
 * (`doApp/canhaoNoEditor.tsx`).
 */
export function cameraDoCanvas(alvo: HTMLElement): Camera | null {
  const partes = alvo.dataset.camera?.split(' ').map(Number)
  if (partes === undefined || partes.length < 3 || partes.some((n) => !Number.isFinite(n)) || partes[2] <= 0) return null
  return { x: partes[0], y: partes[1], escala: partes[2] }
}

/** O canvas do mapa do mestre; `null` = ele ainda não está na tela. */
export const canvasDoMestre = (): HTMLElement | null => document.querySelector<HTMLElement>('.lb-editor__canvas canvas[data-camera]')
