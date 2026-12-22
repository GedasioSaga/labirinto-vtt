/** As texturas redondas da luz (o claro no chão e o brilho da chama): uma conta por texel, uma vez, e o Graphics as estica. */
import { BufferImageSource, Matrix, Texture } from 'pixi.js'
import { quedaComRealce, tomaODaTinta } from './realce'

/** Lado da textura; a borda fica transparente porque o preenchimento global repete a textura. */
const LADO = 128
const RAIO = LADO / 2 - 2

/** A `t` do centro (1 = a borda): a cor (igual nos três canais, já multiplicada) e a opacidade, de 0 a 1. */
type Texel = (t: number) => readonly [cor: number, alfa: number]

interface TexturaRedonda {
  readonly textura: Texture
  pintar(texel: Texel): void
}

function criarTexturaRedonda(): TexturaRedonda {
  const pixels = new Uint8Array(LADO * LADO * 4)
  const source = new BufferImageSource({ resource: pixels, width: LADO, height: LADO, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' })
  return {
    textura: new Texture({ source }),
    pintar(texel) {
      const centro = LADO / 2
      for (let y = 0; y < LADO; y += 1) {
        for (let x = 0; x < LADO; x += 1) {
          const [cor, alfa] = texel(Math.hypot(x + 0.5 - centro, y + 0.5 - centro) / RAIO)
          const i = (y * LADO + x) * 4
          // Branco pré-multiplicado: a cor de cada luz entra pelo `color` do preenchimento.
          pixels.fill(Math.round(255 * cor), i, i + 3)
          pixels[i + 3] = Math.round(255 * alfa)
        }
      }
      source.update()
    },
  }
}

function texturaPintada(texel: Texel): Texture {
  const { textura, pintar } = criarTexturaRedonda()
  pintar(texel)
  return textura
}

/** O claro de sempre: para somar (`add`) e para o filtro da cor das luzes com ritmo. */
export function texturaDaQueda(): Texture {
  return texturaPintada((t) => {
    const queda = quedaComRealce(t, 0)
    return [queda, queda]
  })
}

/**
 * O claro com realce, para entrar em `normal`: a opacidade é a parte da tinta que ele cobre, e não a força da cor. Uma
 * textura só, repintada quando o realce muda (o deslizante do mestre não cria uma por passo).
 */
export function criarQuedaViva(): { readonly textura: Texture; pintar(realce: number): void } {
  const { textura, pintar } = criarTexturaRedonda()
  return {
    textura,
    pintar(realce) {
      pintar((t) => {
        const queda = quedaComRealce(t, realce)
        return [queda, tomaODaTinta(queda, realce)]
      })
    },
  }
}

/** O brilho: um miolo na chama e uma névoa larga que some sem borda (a derivada também chega a zero em `t` = 1). */
export function texturaDoBrilho(): Texture {
  return texturaPintada((t) => {
    const some = t < 1 ? (1 - t * t) ** 2 : 0
    const valor = some * (0.16 * Math.exp(-((t / 0.2) ** 2)) + 0.64 * Math.exp(-((t / 0.6) ** 2)))
    return [valor, valor]
  })
}

/** Textura (pixel) → mundo: o centro da textura no ponto, a borda dela em `raio`. */
export function matrizRedonda(x: number, y: number, raio: number): Matrix {
  const k = raio / RAIO
  const meio = (LADO / 2) * k
  return new Matrix(k, 0, 0, k, x - meio, y - meio)
}
