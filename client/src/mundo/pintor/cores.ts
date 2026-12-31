/** Cores e telas do pintor. */
export type Pincel = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Cor = readonly number[]

export const rgb = (hex: string): number[] => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
export const mistoCor = (a: Cor, b: Cor, t: number): number[] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c: Cor, a = 1): string => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`
export const clarear = (c: Cor, t: number): number[] => mistoCor(c, [255, 250, 236], t)
export const escurecer = (c: Cor, t: number): number[] => mistoCor(c, [22, 20, 30], t)

/** O pincel de uma tela. Vem na memória, e não na placa de vídeo: com vários pintores a fila da placa enchia e a tela parava ao aproximar. */
export function pincelDe(tela: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const g = tela.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('Este computador não abriu a tela de desenho do mapa do mundo.')
  return g
}
export function novaTela(w: number, h: number): OffscreenCanvas {
  const tela = new OffscreenCanvas(w, h)
  pincelDe(tela)
  return tela
}
