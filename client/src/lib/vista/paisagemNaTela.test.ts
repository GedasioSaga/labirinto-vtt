import { expect, it } from 'vitest'
import { lugarDaPaisagem } from './paisagemNaTela'

it('a vista do alto cobre a tela inteira, deitada ou em pé, com a câmera em qualquer canto', () => {
  const pintura = { width: 1000, height: 690 }
  const falhas: string[] = []
  for (const [w, h] of [[1600, 900], [700, 1200], [390, 844], [2560, 1080]] as const)
    for (const tamanho of [40, 72, 100, 200])
      for (const x of [-3000, 0, w / 2, 4000])
        for (const y of [-3000, 0, h / 2, 4000]) {
          const l = lugarDaPaisagem({ x, y }, tamanho, pintura, w, h)
          if (l.x > 0 || l.y > 0 || l.x + l.largura < w || l.y + l.altura < h) falhas.push(`${w}x${h} tamanho ${tamanho} câmera ${x},${y}`)
        }
  expect(falhas).toEqual([])
})
