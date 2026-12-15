// LEITURAS DA PÁGINA: o que a medida da rotina (`peso-da-rotina.spec.ts`) lê de cada tela, fora do Pixi.
//
// POÇAS (15/12/2026): quantas poças cada tela desenhou, pelo `data-pocas` que a camada escreve depois de pintar
// (`pixi/canvas/camadasDoMapa.ts` no mestre, `player/vista/pocasNaCena.ts` na jogadora). O mestre conta as da
// cena; cada jogadora, as que ela conhece (`LAB_ROTINA_POCAS`). A medida conta ao começar e ao fim das janelas.
import type { Page } from '@playwright/test'

/** Uma tela da medida: o nome que vai ao registro e a página. */
export interface TelaDaMedida {
  nome: string
  page: Page
}

/** As poças desenhadas numa tela; `null` = a tela ainda não pintou nenhuma lista de poças. */
export interface PocasDaTela {
  nome: string
  desenhadas: number | null
}

/** Quantas poças a tela desenhou agora (`null`: ainda não pintou nenhuma lista). */
export async function pocasDesenhadas(page: Page): Promise<number | null> {
  const valor = await page.locator('[data-pocas]').first().getAttribute('data-pocas', { timeout: 2000 }).catch(() => null)
  return valor === null ? null : Number(valor)
}

/** As poças desenhadas em cada tela, ao mesmo tempo, na ordem das telas. */
export async function contarAsPocas(telas: readonly TelaDaMedida[]): Promise<PocasDaTela[]> {
  return Promise.all(telas.map(async ({ nome, page }) => ({ nome, desenhadas: await pocasDesenhadas(page) })))
}

/** O nome da placa de vídeo que a página usa (WebGL2), ou '?' sem a extensão. */
export async function gpuDaPagina(page: Page): Promise<string> {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '?'
  })
}
