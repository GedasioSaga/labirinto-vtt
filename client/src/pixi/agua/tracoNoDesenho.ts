import { BufferImageSource } from 'pixi.js'
import { indiceDosAneis } from '../../lib/agua/aneis'
import { CASA_U } from '../../lib/agua/campo'
import type { RegionPoint } from '../../types/map'
import { TRACO_FINO, TRACO_LARGO } from './shaderDaAgua'

/**
 * O TRAÇO DO PINCEL DE AREIA AO VIVO (28/12/2026): a distância até a borda do traço numa textura pequena, que o próprio
 * shader da água soma à areia já pintada. A prévia é a praia de verdade, com o raso e a espuma, e não uma mancha por cima.
 * Cada movimento do mouse só mexe nos texels perto do pedaço novo do traço.
 */

/** O que o pincel já passou, em px de mundo. */
export interface TracoNoMar {
  modo: 'por' | 'tirar'
  raio: number
  pontos: readonly RegionPoint[]
  /** O contorno do mar (px): tirando, a água só volta dentro dele. `null` = o mar do fundo, que não acaba. */
  contorno: readonly number[] | null
}

interface CaixaEmU {
  x0: number
  y0: number
  x1: number
  y1: number
}

const LADO = 512
/** Até onde a distância conta (u): o fundo do mar fica raso em volta do que se pinta. */
const ALCANCE = TRACO_LARGO - TRACO_FINO
/** O texel do pincel pequeno (u); o do grande é o dobro, e o traço comprido dobra de novo. */
const TEXEL_FINO = 4
const RAIO_DO_FINO = 40

export interface TracoNoDesenho {
  readonly fonte: BufferImageSource
  /** O `uTraco` do shader. */
  readonly uniforme: Float32Array
  /** Soma o que o traço andou. `novo`: outro traço (o de antes fica, se o campo ainda não chegou e o modo é o mesmo). */
  somar: (traco: TracoNoMar, uPorPx: number, novo: boolean) => void
  /** A caixa do que o pincel cobriu (u), ou `null`. */
  caixa: () => CaixaEmU | null
  limpar: () => void
  destruir: () => void
}

const unir = (a: CaixaEmU | null, b: CaixaEmU): CaixaEmU =>
  a === null ? b : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }

/** A distância `d` (u) num byte, de `-TRACO_FINO` até `ate`. */
const emByte = (d: number, ate: number): number => Math.round((255 * (Math.min(ate, Math.max(-TRACO_FINO, d)) + TRACO_FINO)) / (ate + TRACO_FINO))

export function criarTracoNoDesenho(): TracoNoDesenho {
  const dados = new Uint8Array(LADO * LADO * 4)
  const distancia = new Float32Array(LADO * LADO)
  const fonte = new BufferImageSource({ resource: dados, width: LADO, height: LADO, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'clamp-to-edge', alphaMode: 'no-premultiply-alpha' })
  const uniforme = new Float32Array(4)
  /** Cinco números por pedaço: as duas pontas e o raio (u). */
  let pedacos: number[] = []
  let texel = TEXEL_FINO
  let origem = { x: 0, y: 0 }
  let modo: TracoNoMar['modo'] | null = null
  /** Pontos do traço de agora que já entraram. */
  let lidos = 0
  let coberta: CaixaEmU | null = null
  let voltaAgua: (x: number, y: number) => boolean = () => true

  function pintar(ax: number, ay: number, bx: number, by: number, raio: number): void {
    const alcance = raio + ALCANCE
    const tx0 = Math.max(0, Math.floor((Math.min(ax, bx) - alcance - origem.x) / texel))
    const tx1 = Math.min(LADO - 1, Math.ceil((Math.max(ax, bx) + alcance - origem.x) / texel))
    const ty0 = Math.max(0, Math.floor((Math.min(ay, by) - alcance - origem.y) / texel))
    const ty1 = Math.min(LADO - 1, Math.ceil((Math.max(ay, by) + alcance - origem.y) / texel))
    const vx = bx - ax
    const vy = by - ay
    const l2 = vx * vx + vy * vy || 1e-9
    for (let ty = ty0; ty <= ty1; ty += 1) {
      const y = origem.y + (ty + 0.5) * texel
      for (let tx = tx0; tx <= tx1; tx += 1) {
        const x = origem.x + (tx + 0.5) * texel
        const t = Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / l2))
        const ex = x - ax - vx * t
        const ey = y - ay - vy * t
        const d = Math.sqrt(ex * ex + ey * ey) - raio
        const k = ty * LADO + tx
        if (d >= distancia[k]) continue
        distancia[k] = d
        const p = k * 4
        dados[p] = emByte(d, TRACO_FINO)
        dados[p + 1] = emByte(d, ALCANCE)
        // Onde a água volta só se pergunta debaixo do pincel, uma vez por texel (1 = é terra).
        if (modo === 'tirar' && dados[p + 2] === 0 && d < 2 * texel) dados[p + 2] = voltaAgua(x, y) ? 255 : 1
      }
    }
  }

  function zerar(): void {
    dados.fill(0)
    distancia.fill(ALCANCE)
    for (let p = 0; p < dados.length; p += 4) {
      dados[p] = 255
      dados[p + 1] = 255
    }
  }

  /** A caixa que cabe o traço todo com o alcance; não coube, o texel dobra e tudo é pintado de novo. */
  function garantirCaixa(): void {
    if (coberta === null) return
    const precisa = { x0: coberta.x0 - ALCANCE, y0: coberta.y0 - ALCANCE, x1: coberta.x1 + ALCANCE, y1: coberta.y1 + ALCANCE }
    const lado = LADO * texel
    if (uniforme[2] > 0 && precisa.x0 >= origem.x && precisa.y0 >= origem.y && precisa.x1 <= origem.x + lado && precisa.y1 <= origem.y + lado) return
    while (Math.max(precisa.x1 - precisa.x0, precisa.y1 - precisa.y0) > LADO * texel * 0.9) texel *= 2
    const novo = LADO * texel
    origem = { x: (precisa.x0 + precisa.x1 - novo) / 2, y: (precisa.y0 + precisa.y1 - novo) / 2 }
    uniforme.set([origem.x, origem.y, 1 / novo, 1 / novo])
    zerar()
    for (let i = 0; i < pedacos.length; i += 5) pintar(pedacos[i], pedacos[i + 1], pedacos[i + 2], pedacos[i + 3], pedacos[i + 4])
  }

  const limpar = (): void => {
    pedacos = []
    lidos = 0
    modo = null
    coberta = null
    uniforme.fill(0)
    texel = TEXEL_FINO
  }

  return {
    fonte,
    uniforme,
    somar(traco, uPorPx, novo) {
      if (traco.modo !== modo) limpar()
      const raio = traco.raio * uPorPx
      if (modo === null) {
        modo = traco.modo
        texel = raio <= RAIO_DO_FINO ? TEXEL_FINO : 2 * TEXEL_FINO
      }
      if (novo) {
        lidos = 0
        const dentro = traco.contorno === null ? null : indiceDosAneis([traco.contorno], CASA_U / uPorPx).dentro
        voltaAgua = dentro === null ? () => true : (x, y) => dentro(x / uPorPx, y / uPorPx)
      }
      const { pontos } = traco
      for (let i = lidos; i < pontos.length; i += 1) {
        const a = pontos[Math.max(0, i - 1)]
        const b = pontos[i]
        const [ax, ay, bx, by] = [a.x * uPorPx, a.y * uPorPx, b.x * uPorPx, b.y * uPorPx]
        coberta = unir(coberta, { x0: Math.min(ax, bx) - raio, y0: Math.min(ay, by) - raio, x1: Math.max(ax, bx) + raio, y1: Math.max(ay, by) + raio })
        garantirCaixa()
        pedacos.push(ax, ay, bx, by, raio)
        pintar(ax, ay, bx, by, raio)
      }
      lidos = pontos.length
      fonte.update()
    },
    caixa: () => coberta,
    limpar,
    destruir: () => fonte.destroy(),
  }
}
