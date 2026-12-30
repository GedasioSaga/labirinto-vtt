/**
 * A FAIXA PINTADA das plataformas no ar (30/12/2026): a beira e a lateral são uma tira que se repete ao longo do contorno. Aqui mora o que as
 * duas dividem: a tira pintada ponto a ponto (cor e transparência, em casas) e as cópias dela em tons, uma por rumo da luz de cima à esquerda.
 */
import { luz, type Rgb } from '../ruido'

export const PX_POR_CASA = 48

export interface Tinta {
  readonly cor: Rgb
  /** 0 a 1. */
  readonly alfa: number
}
export const NADA: Tinta = { cor: [0, 0, 0], alfa: 0 }
/** A cor num ponto da tira: `x` ao longo e `y` de través, em casas. `null` = vazio. */
export type PintorDaFaixa = (x: number, y: number) => Tinta | null

export interface Faixa {
  readonly tela: HTMLCanvasElement
  /** Em casas: de quanto em quanto ela se repete e o quanto tem de través. */
  readonly periodo: number
  readonly alto: number
  /** A parte da tela (0 a 1) em que fica o tom `i`, já sem a folga entre eles. */
  readonly tom: (i: number) => readonly [de: number, ate: number]
  readonly tons: number
}

/** A folga entre os tons, em px: ao afastar a câmera, um não mancha o outro. */
const FOLGA = 6

function telaDe(largura: number, altura: number): { tela: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const ctx = tela.getContext('2d')
  return ctx === null ? null : { tela, ctx }
}

/** Pinta a tira uma vez e a copia nos tons pedidos (de -1, escuro, a 1, claro). `null` = sem tela 2D (teste sem navegador). */
export function pintarFaixa(periodo: number, alto: number, pintor: PintorDaFaixa, tons: readonly number[], pxPorCasa = PX_POR_CASA): Faixa | null {
  const [w, h] = [Math.round(periodo * pxPorCasa), Math.max(1, Math.round(alto * pxPorCasa))]
  const uma = telaDe(w, h)
  const passo = h + FOLGA * 2
  const todas = telaDe(w, passo * tons.length)
  if (uma === null || todas === null) return null
  const imagem = uma.ctx.createImageData(w, h)
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const t = pintor((i + 0.5) / pxPorCasa, (j + 0.5) / pxPorCasa)
      if (t === null || t.alfa <= 0) continue
      const o = (j * w + i) * 4
      imagem.data[o] = t.cor[0]
      imagem.data[o + 1] = t.cor[1]
      imagem.data[o + 2] = t.cor[2]
      imagem.data[o + 3] = Math.round(Math.min(1, t.alfa) * 255)
    }
  }
  uma.ctx.putImageData(imagem, 0, 0)
  tons.forEach((tom, n) => {
    const y = n * passo + FOLGA
    // A primeira e a última linha se repetem na folga.
    todas.ctx.drawImage(uma.tela, 0, 0, w, 1, 0, y - FOLGA, w, FOLGA)
    todas.ctx.drawImage(uma.tela, 0, h - 1, w, 1, 0, y + h, w, FOLGA)
    todas.ctx.drawImage(uma.tela, 0, y)
    todas.ctx.globalCompositeOperation = 'source-atop'
    todas.ctx.fillStyle = tom < 0 ? `rgba(16,20,34,${-tom})` : `rgba(255,240,206,${tom})`
    todas.ctx.fillRect(0, y - FOLGA, w, passo)
    todas.ctx.globalCompositeOperation = 'source-over'
  })
  const total = passo * tons.length
  return { tela: todas.tela, periodo, alto, tons: tons.length, tom: (i) => [(i * passo + FOLGA) / total, (i * passo + FOLGA + h) / total] }
}

/** `cima` por cima de `baixo`. */
export function porCima(baixo: Tinta | null, cima: Tinta | null): Tinta | null {
  if (cima === null || cima.alfa <= 0) return baixo
  if (baixo === null || cima.alfa >= 1) return cima
  const alfa = cima.alfa + baixo.alfa * (1 - cima.alfa)
  const parte = cima.alfa / alfa
  const cor: Rgb = [baixo.cor[0] + (cima.cor[0] - baixo.cor[0]) * parte, baixo.cor[1] + (cima.cor[1] - baixo.cor[1]) * parte, baixo.cor[2] + (cima.cor[2] - baixo.cor[2]) * parte]
  return { cor, alfa }
}

/** Dentro da forma de distância `d` (casas, negativa dentro), com a beira macia de um px. */
export const cobre = (d: number, macio = 0.022): number => Math.max(0, Math.min(1, 0.5 - d / macio))

/** A cor de um tubo: `q` de -1 (de cima, ou da esquerda) a 1. */
export const deTubo = (cor: Rgb, q: number): Rgb => luz(cor, 0.34 * Math.exp(-(((q + 0.42) / 0.34) ** 2)) - 0.46 * Math.max(0, q) ** 1.6 - 0.12)
