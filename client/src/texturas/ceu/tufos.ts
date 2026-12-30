/**
 * O TUFO DE NUVEM das plataformas no ar (30/12/2026): umas bolas macias coladas, claras do lado da luz e azuladas embaixo, que passam entre a
 * sombra e a lateral. Uma tela pequena, a mesma para todas: quem a mexe é o palco (`pixi/ceu/plataformasNoAr.ts`).
 */
import { fbm, hash, misturar, passoSuave, rgb, type Rgb } from '../ruido'

const CLARA: Rgb = rgb('#f2f4f6')
const FUNDA: Rgb = rgb('#a9b7cb')
const BOLAS = 11
const [LARGURA, ALTURA] = [224, 112]

/** O tufo de número `n`: três desenhos bastam para nenhum parecer repetido. `null` = sem tela 2D. */
export function pintarTufo(n: number): HTMLCanvasElement | null {
  const tela = document.createElement('canvas')
  tela.width = LARGURA
  tela.height = ALTURA
  const ctx = tela.getContext('2d')
  if (ctx === null) return null
  const bolas = Array.from({ length: BOLAS }, (_, i) => {
    const t = (i + 0.5) / BOLAS
    const r = (0.2 + 0.17 * Math.sin(Math.PI * t) + 0.08 * hash(i, n, 661)) * ALTURA
    return { x: (0.16 + 0.68 * t) * LARGURA + (hash(i, n, 662) - 0.5) * 14, y: ALTURA * (0.56 - 0.12 * Math.sin(Math.PI * t) + 0.16 * (hash(i, n, 663) - 0.5)), r }
  })
  const imagem = ctx.createImageData(LARGURA, ALTURA)
  for (let j = 0; j < ALTURA; j += 1) {
    for (let i = 0; i < LARGURA; i += 1) {
      let [cheio, clara] = [0, 0]
      for (const { x, y, r } of bolas) {
        const d = Math.hypot((i - x) / r, (j - y) / (r * 0.82))
        if (d >= 1) continue
        const peso = (1 - d) ** 1.4
        cheio += peso
        clara += peso * (0.5 - 0.5 * ((i - x) / r) * 0.5 - 0.9 * ((j - y) / r))
      }
      if (cheio <= 0) continue
      const franja = fbm(i / LARGURA, j / LARGURA + n * 0.31, 14, 3, 664) * 0.16
      const alfa = passoSuave(0.06, 0.62, cheio + franja)
      const cor = misturar(FUNDA, CLARA, Math.max(0, Math.min(1, clara / cheio + franja * 0.7)))
      const o = (j * LARGURA + i) * 4
      imagem.data[o] = cor[0]
      imagem.data[o + 1] = cor[1]
      imagem.data[o + 2] = cor[2]
      imagem.data[o + 3] = Math.round(alfa * 255)
    }
  }
  ctx.putImageData(imagem, 0, 0)
  return tela
}
