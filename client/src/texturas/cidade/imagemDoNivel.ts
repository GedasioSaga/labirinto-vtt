/** Uma imagem num nível do azulejo: o canto em pixels do nível e a cor (0 a 255) já vezes a opacidade (0 a 1). Pura. */
export interface ImagemDoNivel {
  readonly L: number
  readonly A: number
  readonly x: number
  readonly y: number
  readonly px: Float32Array
}

/** Metade do tamanho pela média de 2 x 2, com a origem na grade do nível de cima. */
export function metadeDaImagem(img: ImagemDoNivel): ImagemDoNivel {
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
