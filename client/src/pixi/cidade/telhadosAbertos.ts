import { Graphics, type Container } from 'pixi.js'
import type { PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'

/**
 * O TELHADO ABERTO (P57): o buraco na faixa dos telhados, no contorno de cada prédio em que há uma ficha. É uma máscara ao contrário: o
 * telhado não se repinta, e o chão de dentro já está no andar do quintal. Sem ninguém dentro, máscara nenhuma.
 */
export interface TelhadosAbertos {
  abrir: (predios: readonly PredioDaObra[]) => void
}

export function criarTelhadosAbertos(telhados: Container): TelhadosAbertos {
  const buraco = new Graphics({ label: 'telhadosAbertos', eventMode: 'none' })
  telhados.addChild(buraco)
  let abertos: readonly PredioDaObra[] = []
  return {
    abrir(predios) {
      if (predios.length === abertos.length && predios.every((p, i) => p === abertos[i])) return
      abertos = predios
      buraco.clear()
      for (const { contornos } of predios) for (const c of contornos) buraco.poly(c.flatMap((p) => [p.x, p.y])).fill(0xffffff)
      if (predios.length === 0) telhados.mask = null
      else telhados.setMask({ mask: buraco, inverse: true })
    },
  }
}
