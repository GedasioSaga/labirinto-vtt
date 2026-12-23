/**
 * LUZ E SOMBRA QUE PASSAM POR CIMA (22/12/2026; não é carimbo): o véu que a sombra de nuvem e o facho de luz dividem.
 *
 * Um véu é uma cor só, e quem desenha é a FORÇA dela ponto a ponto. Não tem corpo, contorno nem luz própria, e por isso não
 * pode ser a sombra do motor (`cena.sombras`), que é sempre do mesmo quase preto: aqui a sombra é azul-noite.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Caixa, Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { vai, type Campo } from './_chaoSujo'
import type { ContextoDoCarimbo } from './pintura'

/** Px do motor por casa. */
export const PX = 56

/** Um retângulo no giro do carimbo, medido antes do giro, em casas: fora dele o pintor nem pergunta a força. */
export function quadroNoGiro(giro: number, [x0, y0, x1, y1]: Caixa): Forma {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const [cx, cy] = [((x0 + x1) / 2) * PX, ((y0 + y1) / 2) * PX]
  const [hx, hy] = [((x1 - x0) / 2) * PX, ((y1 - y0) / 2) * PX]
  const [mx, my] = [cx * co - cy * si, cx * si + cy * co]
  const [ex, ey] = [Math.abs(hx * co) + Math.abs(hy * si), Math.abs(hx * si) + Math.abs(hy * co)]
  return {
    b: [mx - ex, my - ey, mx + ex, my + ey],
    d: (x, y) => Math.max(Math.abs((x - mx) * co + (y - my) * si) - hx, Math.abs((y - my) * co - (x - mx) * si) - hy),
  }
}

/** Põe o véu na cena, dentro da `forma`. `forca` = de 0 (não pinta) a 1 (tapa); `cor` é pedida logo depois da força do mesmo ponto, e a recebe. */
export function porVeu(c: ContextoDoCarimbo, cena: Cena, forma: Forma, base: Rgb, forca: Campo, cor: (forca: number) => Rgb): void {
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const a = forca(x, y)
    s[5] = a
    if (a <= 0) return
    const [r, g, b] = cor(a)
    s[0] = r
    s[1] = g
    s[2] = b
    // Nem a luz nem a sombra do motor mexem nele.
    s[4] = 1
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: base }, { bisel: 0, contorno: 0, semente: 1, textura }))
}

/** Média de cada nó com os vizinhos a até `raio` nós, nas duas direções, `vezes` vezes: duas já fazem o borrão macio. */
function borrar(nos: Float32Array, nx: number, ny: number, raio: number, vezes: number): Float32Array {
  let de = nos
  const passada = (n: number, linhas: number, passo: number, salto: number): void => {
    const para = new Float32Array(de.length)
    for (let l = 0; l < linhas; l += 1) {
      let soma = 0
      for (let i = -raio; i < n; i += 1) {
        if (i + raio < n) soma += de[l * salto + (i + raio) * passo]
        if (i - raio - 1 >= 0) soma -= de[l * salto + (i - raio - 1) * passo]
        if (i >= 0) para[l * salto + i * passo] = soma / (2 * raio + 1)
      }
    }
    de = para
  }
  for (let v = 0; v < vezes; v += 1) {
    passada(nx, ny, 1, nx)
    passada(ny, nx, nx, 1)
  }
  return de
}

/** Um disco, como forma: a barriga da nuvem, o gomo da copa, o furo por onde passa o sol. */
export function disco(x: number, y: number, raio: number): Forma {
  return { b: [x - raio, y - raio, x + raio, y + raio], d: (px, py) => Math.sqrt((px - x) ** 2 + (py - y) ** 2) - raio }
}

/** O que faz a sombra: as formas somadas, menos os furos. */
export interface Mancha {
  readonly caixa: Caixa
  readonly cheias: readonly Forma[]
  readonly furos?: readonly Forma[]
  /** Tira a beira do compasso: a cada `onda` px ela anda até `quanto` px. */
  readonly torta?: { readonly onda: number; readonly quanto: number; readonly onde: number }
}

/** Como a beira se espalha: o passo da grade (px) e o borrão, em nós dela, onde a sombra é firme e onde ela se desfaz. */
export interface Espalho {
  readonly passo: number
  readonly firme: number
  readonly solta: number
}

/** Abaixo disto (a soma dos quatro cantos) a sombra não chega a um nível de cor. */
const MINIMO = 0.004
/** Bem para dentro ou bem para fora, em px: a beira quem faz é a força. */
const FUNDO = 99

/** A penumbra pronta: a força em cada ponto, e a forma que diz ao pintor onde não há nada para pintar. */
export interface Penumbra {
  readonly forca: Campo
  readonly forma: Forma
}

/**
 * A PENUMBRA: quanto cada ponto está na sombra, de 0 a 1. O sol não é um ponto, então a beira da sombra é a forma borrada, e
 * quanto mais longe a coisa, mais borrada. Uma rampa pela distância até a beira não serve: por dentro ela desenhava cada
 * barriga da nuvem como uma bolha. `desfaz` = de 0 (beira firme) a 1 (solta). Cada forma só mexe nos nós da caixa dela, e
 * uma copa de cem gomos custa quase o mesmo que uma nuvem de dez.
 */
export function penumbra({ caixa: [x0, y0, x1, y1], cheias, furos = [], torta }: Mancha, { passo, firme, solta }: Espalho, desfaz: Campo): Penumbra {
  const nx = Math.ceil((x1 - x0) / passo) + 2
  const ny = Math.ceil((y1 - y0) / passo) + 2
  const X = new Float32Array(nx * ny)
  const Y = new Float32Array(nx * ny)
  for (let j = 0, k = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1, k += 1) {
    const [x, y] = [x0 + i * passo, y0 + j * passo]
    X[k] = torta === undefined ? x : x + vai(x, y, torta.onda, torta.onde) * torta.quanto
    Y[k] = torta === undefined ? y : y + vai(x, y, torta.onda, torta.onde + 14) * torta.quanto
  }
  const cheia = new Float32Array(nx * ny)
  const folga = passo + (torta?.quanto ?? 0)
  const passar = (f: Forma, por: (k: number, cobre: number) => void): void => {
    const [i0, i1] = [Math.max(0, Math.floor((f.b[0] - folga - x0) / passo)), Math.min(nx - 1, Math.ceil((f.b[2] + folga - x0) / passo))]
    const [j0, j1] = [Math.max(0, Math.floor((f.b[1] - folga - y0) / passo)), Math.min(ny - 1, Math.ceil((f.b[3] + folga - y0) / passo))]
    for (let j = j0; j <= j1; j += 1) for (let k = j * nx + i0; k <= j * nx + i1; k += 1) {
      const cobre = 0.5 - f.d(X[k], Y[k]) / passo
      if (cobre > 0) por(k, Math.min(1, cobre))
    }
  }
  for (const f of cheias) passar(f, (k, cobre) => { if (cobre > cheia[k]) cheia[k] = cobre })
  for (const f of furos) passar(f, (k, cobre) => { if (1 - cobre < cheia[k]) cheia[k] = 1 - cobre })
  const nos = borrar(cheia, nx, ny, firme, 2)
  // A que se desfaz igual em toda a volta (o claro de sol) tem um borrão só.
  const larga = solta === firme ? nos : borrar(cheia, nx, ny, solta, 2)
  for (let j = 0, k = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1, k += 1) nos[k] += (larga[k] - nos[k]) * desfaz(x0 + i * passo, y0 + j * passo)
  // A casa da grade em que os quatro cantos são zero não tem nada: numa sombra deitada na diagonal, é metade do quadro.
  const pinta = new Uint8Array(nx * ny)
  for (let j = 0; j < ny - 1; j += 1) for (let i = 0, k = j * nx; i < nx - 1; i += 1, k += 1) if (nos[k] + nos[k + 1] + nos[k + nx] + nos[k + nx + 1] > MINIMO) pinta[k] = 1
  const lugar = (x: number, y: number): number => {
    const i = Math.floor((x - x0) / passo)
    const j = Math.floor((y - y0) / passo)
    return i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1 ? -1 : j * nx + i
  }
  return {
    forma: { b: [x0, y0, x1, y1], d: (x, y) => { const k = lugar(x, y); return k >= 0 && pinta[k] === 1 ? -FUNDO : FUNDO } },
    forca: (x, y) => {
      const k = lugar(x, y)
      if (k < 0) return 0
      const tx = (x - x0) / passo - (k % nx)
      const ty = (y - y0) / passo - Math.floor(k / nx)
      const cima = nos[k] + (nos[k + 1] - nos[k]) * tx
      const baixo = nos[k + nx] + (nos[k + nx + 1] - nos[k + nx]) * tx
      return cima + (baixo - cima) * ty
    },
  }
}
