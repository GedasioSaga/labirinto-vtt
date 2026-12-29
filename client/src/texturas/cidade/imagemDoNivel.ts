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

/** O telhado num nível: em bytes, com a cor já vezes a opacidade. Um quarto da memória da imagem em decimais: cabem quatro vezes mais telhados na guarda. */
export interface TelhadoDoNivel {
  readonly L: number
  readonly A: number
  readonly x: number
  readonly y: number
  readonly px: Uint8ClampedArray
}

/** `metadeDaImagem` para o telhado: soma em inteiros e só então divide, para o arredondamento não escurecer a cada nível. */
export function metadeDoTelhado(img: TelhadoDoNivel): TelhadoDoNivel {
  const x = Math.floor(img.x / 2)
  const y = Math.floor(img.y / 2)
  const L = Math.ceil((img.x + img.L) / 2) - x
  const A = Math.ceil((img.y + img.A) / 2) - y
  const soma = new Uint16Array(L * A * 4)
  for (let j = 0; j < img.A; j += 1) {
    const jj = ((img.y + j) >> 1) - y
    for (let i = 0; i < img.L; i += 1) {
      const o = (jj * L + ((img.x + i) >> 1) - x) * 4
      const f = (j * img.L + i) * 4
      for (let k = 0; k < 4; k += 1) soma[o + k] += img.px[f + k]
    }
  }
  const px = new Uint8ClampedArray(soma.length)
  for (let k = 0; k < soma.length; k += 1) px[k] = soma[k] / 4
  return { L, A, x, y, px }
}
