/** A HORA DO FUNDO DA CENA (26/12/2026): a tinta da tarde e da noite, a mesma nos 15 fundos e nas três vistas do alto. */
import type { Periodo } from '../../../types/map'

/** A tinta de cada hora, por cima do desenho de dia: multiplica e, na tarde, esquenta. */
export const TINTA_DA_HORA: Readonly<Record<Exclude<Periodo, 'dia'>, { readonly multiplica: string; readonly esquenta?: string }>> = {
  tarde: { multiplica: '#ffd3a6', esquenta: 'rgba(255,140,60,0.2)' },
  noite: { multiplica: '#46568c' },
}

/** Passa a hora numa imagem inteira. Serve também às três vistas do alto (`paisagemNaTela.ts`). */
export function passarAHora(x: CanvasRenderingContext2D, w: number, h: number, hora: Periodo): void {
  if (hora === 'dia') return
  const { multiplica, esquenta } = TINTA_DA_HORA[hora]
  x.save()
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = 'multiply'
  x.fillStyle = multiplica
  x.fillRect(0, 0, w, h)
  if (esquenta !== undefined) {
    x.globalCompositeOperation = 'soft-light'
    x.fillStyle = esquenta
    x.fillRect(0, 0, w, h)
  }
  x.restore()
}
