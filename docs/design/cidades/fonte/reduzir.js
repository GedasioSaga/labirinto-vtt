/** AS VERSÕES MENORES de uma peça ou de um telhado: de longe o pintor usa a que tem o tamanho do que se vê. */
import { NIVEIS } from './cena.js'

/** Metade do tamanho pela média de 2 x 2, com a origem na grade do nível de cima. */
export function metadeDaImagem(img) {
  const x = Math.floor(img.x / 2)
  const y = Math.floor(img.y / 2)
  const L = Math.ceil((img.x + img.L) / 2) - x
  const A = Math.ceil((img.y + img.A) / 2) - y
  const px = new Float32Array(L * A * 4)
  for (let j = 0; j < img.A; j += 1) {
    const jj = ((img.y + j) >> 1) - y
    for (let i = 0; i < img.L; i += 1) {
      const o = (jj * L + ((img.x + i) >> 1) - x) * 4
      const f = (j * img.L + i) * 4
      for (let k = 0; k < 4; k += 1) px[o + k] += img.px[f + k] * 0.25
    }
  }
  return { L, A, x, y, px }
}

/** A peça com a cor vezes a opacidade e as versões menores dela, para de longe não cintilar. */
export function prepararPeca(o) {
  const n = o.w * o.h
  const px = new Float32Array(n * 4)
  for (let q = 0; q < n; q += 1) {
    const a = o.pixels[q * 4 + 3] / 255
    for (let k = 0; k < 3; k += 1) px[q * 4 + k] = o.pixels[q * 4 + k] * a
    px[q * 4 + 3] = a
  }
  const mips = [{ L: o.w, A: o.h, x: 0, y: 0, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  return { x: o.x, y: o.y, w: o.w, h: o.h, mips }
}
