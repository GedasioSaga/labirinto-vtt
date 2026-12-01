import type { Page } from '@playwright/test'

/**
 * O DEDO NA TELA (G4 das fechaduras): toque de verdade pelo CDP do Edge
 * (`Input.dispatchTouchEvent`), e não o mouse. O navegador faz o caminho do
 * toque inteiro: o `pointerType` "touch", o gesto dele por cima (o `touch-action`
 * decide se a página fica com o arrasto ou se ele vira rolagem e cancela o
 * ponteiro) e o `pointercancel`. O contexto da jogadora precisa de `hasTouch`
 * (`jogadoraEntra` com `toque: true`).
 */
export interface Dedo {
  descer: (x: number, y: number) => Promise<void>
  mover: (x: number, y: number) => Promise<void>
  subir: () => Promise<void>
}

export async function dedoNaTela(pagina: Page): Promise<Dedo> {
  const cdp = await pagina.context().newCDPSession(pagina)
  return {
    descer: async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    },
    mover: async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
    },
    // O fim do toque não leva ponto nenhum (regra do CDP).
    subir: async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    },
  }
}
