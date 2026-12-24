/** As texturas redondas da luz (o claro no chão e o brilho da chama): uma conta por texel, uma vez, e o Graphics as estica. */
import { BufferImageSource, Matrix, Texture } from 'pixi.js'
import { rotationTrig } from '../../lib/roomRotation'
import { quedaComRealce, tomaODaTinta } from './realce'

/** Lado da textura; a borda fica transparente porque o preenchimento global repete a textura. */
const LADO = 128
const BORDA = 2

/** A `t` do centro (1 = a borda), a (`dx`, `dy`) dele: a cor (igual nos três canais, já multiplicada) e a opacidade, de 0 a 1. */
type Texel = (t: number, dx: number, dy: number) => readonly [cor: number, alfa: number]
/** A que é igual em toda volta: só a distância conta. */
type TexelRedondo = (t: number) => readonly [cor: number, alfa: number]

interface TexturaRedonda {
  readonly textura: Texture
  pintar(texel: Texel): void
  /**
   * A mesma pintura, uma conta para os 8 pontos à mesma distância do centro: com o código ainda frio, texel a texel
   * levava de 7 a 13 ms (24/12/2026).
   */
  pintarRedondo(texel: TexelRedondo): void
}

function criarTexturaRedonda(lado = LADO): TexturaRedonda {
  const pixels = new Uint8Array(lado * lado * 4)
  const source = new BufferImageSource({ resource: pixels, width: lado, height: lado, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' })
  const centro = lado / 2
  /** Branco pré-multiplicado: a cor de cada luz entra pelo `color` do preenchimento. */
  function por(x: number, y: number, cor: number, alfa: number): void {
    const i = (y * lado + x) * 4
    pixels[i] = cor
    pixels[i + 1] = cor
    pixels[i + 2] = cor
    pixels[i + 3] = alfa
  }
  return {
    textura: new Texture({ source }),
    pintar(texel) {
      for (let y = 0; y < lado; y += 1) {
        for (let x = 0; x < lado; x += 1) {
          const dx = x + 0.5 - centro
          const dy = y + 0.5 - centro
          const [cor, alfa] = texel(Math.hypot(dx, dy) / (centro - BORDA), dx, dy)
          por(x, y, Math.round(255 * cor), Math.round(255 * alfa))
        }
      }
      source.update()
    },
    pintarRedondo(texel) {
      const ultimo = lado - 1
      for (let y = 0; y < centro; y += 1) {
        for (let x = y; x < centro; x += 1) {
          const valores = texel(Math.hypot(x + 0.5 - centro, y + 0.5 - centro) / (centro - BORDA))
          const cor = Math.round(255 * valores[0])
          const alfa = Math.round(255 * valores[1])
          for (const [a, b] of [[x, y], [y, x]]) {
            por(a, b, cor, alfa)
            por(ultimo - a, b, cor, alfa)
            por(a, ultimo - b, cor, alfa)
            por(ultimo - a, ultimo - b, cor, alfa)
          }
        }
      }
      source.update()
    },
  }
}

export function texturaPintada(texel: Texel, lado = LADO): Texture {
  const { textura, pintar } = criarTexturaRedonda(lado)
  pintar(texel)
  return textura
}

function texturaRedondaPintada(texel: TexelRedondo): Texture {
  const { textura, pintarRedondo } = criarTexturaRedonda()
  pintarRedondo(texel)
  return textura
}

/** O claro de sempre: para somar (`add`) e para o filtro da cor das luzes com ritmo. */
export function texturaDaQueda(): Texture {
  return texturaRedondaPintada((t) => {
    const queda = quedaComRealce(t, 0)
    return [queda, queda]
  })
}

/**
 * O claro com realce, para entrar em `normal`: a opacidade é a parte da tinta que ele cobre, e não a força da cor. Uma
 * textura só, repintada quando o realce muda (o deslizante do mestre não cria uma por passo). Nasce pintada em `inicial`,
 * o realce de quase todo mapa: a conta fica na abertura, e não no primeiro quadro da noite.
 */
export function criarQuedaViva(inicial: number): { readonly textura: Texture; pintar(realce: number): void } {
  const { textura, pintarRedondo } = criarTexturaRedonda()
  let pintado: number | null = null
  function pintar(realce: number): void {
    if (realce === pintado) return
    pintado = realce
    pintarRedondo((t) => {
      const queda = quedaComRealce(t, realce)
      return [queda, tomaODaTinta(queda, realce)]
    })
  }
  pintar(inicial)
  return { textura, pintar }
}

/** O brilho: um miolo na chama e uma névoa larga que some sem borda (a derivada também chega a zero em `t` = 1). */
export function texturaDoBrilho(): Texture {
  return texturaRedondaPintada((t) => {
    const some = t < 1 ? (1 - t * t) ** 2 : 0
    const valor = some * (0.16 * Math.exp(-((t / 0.2) ** 2)) + 0.64 * Math.exp(-((t / 0.6) ** 2)))
    return [valor, valor]
  })
}

/** Textura (pixel) → mundo: o centro da textura no ponto, a borda dela em `raio`, girada em `giro` graus (sentido horário). */
export function matrizRedonda(x: number, y: number, raio: number, giro = 0, lado = LADO): Matrix {
  const k = raio / (lado / 2 - BORDA)
  const meio = lado / 2
  const { sin, cos } = rotationTrig(giro)
  const a = k * cos
  const b = k * sin
  return new Matrix(a, b, -b, a, x - meio * a + meio * b, y - meio * b - meio * a)
}
