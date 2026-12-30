import { Graphics } from 'pixi.js'
import type { Prop } from '../../types/map'
import { drawPropSilhouettes } from '../drawPropSilhouettes'
import type { TelaDoVoo } from './vooDoCorpo'

/**
 * A CARGA NO GANCHO, NA TELA (30/12/2026): o objeto que o guindaste ergueu, com a arte de sempre dele, embaixo da arte da nave e por cima da
 * sombra dela. Vai no mesmo giro e no mesmo balanço do casco.
 */
export interface CargaDoVoo {
  /** `carga`: onde ela está no mapa, a partir do meio da nave. `null` = o gancho vazio. */
  por: (carga: Prop | null, grid: number, tela: TelaDoVoo) => void
  virar: (giro: number) => void
  balancar: (x: number, y: number) => void
  destruir: () => void
}

export function criarCargaDoVoo(arte: Graphics): CargaDoVoo {
  let desenho: Graphics | null = null
  let pintada = ''
  let giro = 0

  function destruir(): void {
    if (desenho !== null && !desenho.destroyed) desenho.destroy()
    desenho = null
    pintada = ''
  }

  return {
    por(carga, grid, { escala, resolucao, vistaDosMoveis }) {
      if (carga === null) return destruir()
      if (desenho === null) {
        desenho = new Graphics({ label: 'carga-do-guindaste', eventMode: 'none' })
        desenho.rotation = giro
        arte.parent?.addChildAt(desenho, arte.parent.getChildIndex(arte))
      }
      const pintura = JSON.stringify([carga, grid, escala, resolucao, vistaDosMoveis])
      if (pintura === pintada) return undefined
      pintada = pintura
      return drawPropSilhouettes(desenho, [{ ...carga, viraParaTodoLado: true }], escala, resolucao, vistaDosMoveis, grid)
    },
    virar(novo) {
      giro = novo
      if (desenho !== null) desenho.rotation = novo
    },
    balancar(x, y) {
      desenho?.position.set(x, y)
    },
    destruir,
  }
}
