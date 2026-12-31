// OS PLANOS DE UMA IMAGEM, por conta simples: sem rede e sem modelo. Uma foto não diz o que está longe, mas quase sempre dá três pistas: o que está
// embaixo e na borda do quadro está perto; o que é claro, liso e no alto está longe; e o que tem muito contorno está mais perto que o que é liso.
import { prende, sorteio } from './curvas'

export const LADO = 96
/** Os tons que a animação empresta da imagem. */
export interface Tons {
  sombra: number[]
  luz: number[]
  vivo: number[]
  brilho: number
}
export interface Planos extends Tons {
  planos: Uint8Array
  borrada: Uint8Array
  n: number
}
const luz = (r: number, g: number, b: number): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255

/** Média numa janela quadrada, em duas passadas (linha e coluna). */
function borrar(v: Float32Array, n: number, raio: number): Float32Array {
  const meio = new Float32Array(v.length)
  const fim = new Float32Array(v.length)
  const passadas: [Float32Array, Float32Array, number, number][] = [[v, meio, 1, n], [meio, fim, n, 1]]
  for (const [de, para, passo, linha] of passadas) {
    for (let j = 0; j < n; j++) {
      let soma = 0
      const em = (i: number): number => de[j * linha + prende(i, 0, n - 1) * passo]
      for (let i = -raio; i <= raio; i++) soma += em(i)
      for (let i = 0; i < n; i++) { para[j * linha + i * passo] = soma / (2 * raio + 1); soma += em(i + raio + 1) - em(i - raio) }
    }
  }
  return fim
}
const borrarBem = (v: Float32Array, n: number, raio: number): Float32Array => borrar(borrar(v, n, raio), n, raio)

/**
 * `pixels`: RGBA da imagem espremida em LADO x LADO. Devolve duas texturas pequenas e o que as animações perguntam à imagem.
 *   planos: R = longe (0 perto, 1 longe), G = contorno, B = claro borrado, A = brilho forte (janela acesa, sol, vela).
 *   borrada: a imagem desfocada, para o que fica em volta dela.
 */
export function planosDaImagem(pixels: ArrayLike<number>): Planos {
  const n = LADO
  const total = n * n
  const [r, g, b, y] = [0, 1, 2, 3].map(() => new Float32Array(total))
  for (let i = 0; i < total; i++) { r[i] = pixels[i * 4]; g[i] = pixels[i * 4 + 1]; b[i] = pixels[i * 4 + 2]; y[i] = luz(r[i], g[i], b[i]) }
  const contorno = new Float32Array(total)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; contorno[k] = Math.hypot(y[j * n + Math.min(n - 1, i + 1)] - y[k], y[Math.min(n - 1, j + 1) * n + i] - y[k]) }
  const cheio = borrarBem(contorno, n, 4)
  const claro = borrarBem(y, n, 5)
  const maxCheio = Math.max(0.02, ...cheio)
  let longe: Float32Array = new Float32Array(total)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i
    const [u, v] = [i / (n - 1), j / (n - 1)]
    const borda = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2
    longe[k] = 0.46 * (1 - v) + 0.24 * claro[k] + 0.2 * (1 - cheio[k] / maxCheio) + 0.1 * (1 - borda ** 3)
  }
  longe = borrarBem(longe, n, 3)
  const [min, max] = [Math.min(...longe), Math.max(...longe)]
  const planos = new Uint8Array(total * 4)
  const cores = [r, g, b].map((c) => borrarBem(c, n, 6))
  const borrada = new Uint8Array(total * 4)
  for (let k = 0; k < total; k++) {
    planos[k * 4] = ((longe[k] - min) / Math.max(1e-3, max - min)) * 255
    planos[k * 4 + 1] = prende(cheio[k] / maxCheio) * 255
    planos[k * 4 + 2] = claro[k] * 255
    planos[k * 4 + 3] = prende((y[k] - claro[k]) * 3 + (y[k] - 0.72) * 2) * 255
    for (let c = 0; c < 3; c++) borrada[k * 4 + c] = cores[c][k]
    borrada[k * 4 + 3] = 255
  }
  return { planos, borrada, n, ...tonsDaImagem(r, g, b, y) }
}

/** Os tons que a animação empresta da imagem: o da sombra, o da luz, o mais vivo e o quanto ela é clara no todo. */
function tonsDaImagem(r: Float32Array, g: Float32Array, b: Float32Array, y: Float32Array): Tons {
  const ordem = [...y.keys()].sort((a, c) => y[a] - y[c])
  const media = (de: number, ate: number): number[] => { const p = ordem.slice(Math.floor(ordem.length * de), Math.ceil(ordem.length * ate)); return [r, g, b].map((c) => p.reduce((s, k) => s + c[k], 0) / p.length / 255) }
  let [vivo, melhor] = [[0.7, 0.6, 0.5], -1]
  for (let k = 0; k < y.length; k += 3) { const [a, c] = [Math.max(r[k], g[k], b[k]), Math.min(r[k], g[k], b[k])]; const nota = ((a - c) / 255) * (0.3 + y[k]) ; if (nota > melhor) { melhor = nota; vivo = [r[k], g[k], b[k]].map((x) => x / 255) } }
  return { sombra: media(0.03, 0.2), luz: media(0.85, 0.99), vivo, brilho: y.reduce((s, x) => s + x, 0) / y.length }
}

/** Um quadro de sorteio puro, 256 x 256. Cada ponto traz os quatro cantos dele: o valor, o da direita, o de baixo e o da diagonal. */
let branco: Uint8Array | null = null
export function quadroDeSorteio(): Uint8Array {
  if (branco) return branco
  const r = sorteio(20)
  const v = Uint8Array.from({ length: 65536 }, () => r() * 256)
  const quadro = new Uint8Array(65536 * 4)
  for (let i = 0; i < 65536; i++) { const [x, y] = [i & 255, i >> 8]; const [dx, dy] = [(x + 1) & 255, ((y + 1) & 255) << 8]; quadro.set([v[i], v[(y << 8) + dx], v[dy + x], v[dy + dx]], i * 4) }
  branco = quadro
  return quadro
}

/** Sem imagem: um lugar só de luz, na cor da animação. O letreiro vira o assunto. */
export function pixelsSemImagem(cor: readonly number[]): Uint8ClampedArray {
  const p = new Uint8ClampedArray(LADO * LADO * 4)
  for (let j = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) {
    const [u, v] = [i / (LADO - 1) - 0.5, j / (LADO - 1) - 0.42]
    const f = 0.16 + 0.5 * Math.exp(-(u * u * 5 + v * v * 7)) + 0.05 * Math.sin(u * 9 + Math.sin(v * 7) * 2)
    for (let c = 0; c < 3; c++) p[(j * LADO + i) * 4 + c] = 255 * prende(f * (0.55 + cor[c] * 0.7))
    p[(j * LADO + i) * 4 + 3] = 255
  }
  return p
}
