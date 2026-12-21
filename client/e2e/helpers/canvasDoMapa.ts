import type { Locator, Page } from '@playwright/test'

/**
 * O CANVAS DO MAPA, no editor do mestre e na página da jogadora: o canvas do Pixi, o único que publica a câmera
 * (`data-camera`, gravado por `pixi/canvas/cameraDoEditor.ts` e `player/vista/cameraDaCena.ts`). O app acha o mapa pelo
 * mesmo seletor (`doApp/canhaoNoEditor.tsx`, `player/main.tsx`).
 *
 * Desde 15/12/2026 o palco do canhão (`canvas.lb-canhao-palco`, `components/canhao/PalcoDoCanhao.tsx`) mora ao lado do
 * mapa nos dois lados, e `locator('canvas')` sem escopo pega os dois (strict mode). Outras camadas por cima do mapa
 * (`lb-vista-contorno`, `pp-vista-predio`) também são canvas sem câmera, então o seletor é pela câmera e não pela ordem.
 */
export const SELETOR_DO_CANVAS_DO_MAPA = 'canvas[data-camera]'

export function canvasDoMapa(raiz: Page | Locator): Locator {
  return raiz.locator(SELETOR_DO_CANVAS_DO_MAPA)
}
