/**
 * AS PONTES, soltas do chão: cada uma é uma imagem com transparência. A de pedra é um arco natural da mesma rocha; a de corda,
 * tábuas com vão entre elas, por onde se vê o fundo. Veio do protótipo aprovado, vista de cima. Pura.
 */
import { entre, mistura, sorte, suave } from '../../regras/cidade/contas'
import { ruido } from '../../regras/caverna/ruido'
import type { PonteParaPintar } from './cenaDaPintura'
import { PX } from './medidas'
import { blocoDaBeira, cel, celula2, claridadeDoTopo, PEDRA, tingir } from './rocha'

/** O quanto a ponta da ponte de pedra entra no topo, para a emenda sumir. */
const EMENDA = 1.1
const FOLGA = 1.6
const TABUA = 0.42
const PONTA_DA_CORDA = 0.7
/** Deste comprimento em diante, em quadrados, a imagem sai com metade da nitidez: a ponte deitada de través é um quadrado enorme. */
const COMPRIDA = 9

/** RGBA já vezes a opacidade. `x, y` = o canto, em quadrados; `passo` = quadrados por pixel. */
export interface PontePintada {
  readonly x: number
  readonly y: number
  readonly passo: number
  readonly L: number
  readonly A: number
  readonly px: Uint8Array
}

interface NaPonte {
  /** Ao longo e de través. */
  s: number
  v: number
  readonly l: number
  readonly meia: number
  readonly passo: number
  readonly ux: number
  readonly uy: number
  readonly comeca: boolean
  readonly acaba: boolean
}

export function pintarPonte(inteira: PonteParaPintar): PontePintada {
  const passo = (Math.hypot(inteira.b[0] - inteira.a[0], inteira.b[1] - inteira.a[1]) > COMPRIDA ? 2 : 1) / PX
  const corda = inteira.que === 'corda'
  const p = corda ? comAPonta(inteira) : inteira
  const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1e-6
  const meia = p.largura / 2
  const sobra = FOLGA + meia
  const [x0, y0] = [Math.min(p.a[0], p.b[0]) - sobra, Math.min(p.a[1], p.b[1]) - sobra]
  const [L, A] = [Math.ceil((Math.max(p.a[0], p.b[0]) + sobra - x0) / passo), Math.ceil((Math.max(p.a[1], p.b[1]) + sobra - y0) / passo)]
  const px = new Uint8Array(L * A * 4)
  const cor = new Float32Array(3)
  const o: NaPonte = { s: 0, v: 0, l, meia, passo, ux: (p.b[0] - p.a[0]) / l, uy: (p.b[1] - p.a[1]) / l, comeca: p.comeca, acaba: p.acaba }
  for (let j = 0; j < A; j += 1) {
    const y = y0 + (j + 0.5) * passo
    for (let i = 0; i < L; i += 1) {
      const x = x0 + (i + 0.5) * passo
      o.s = (x - p.a[0]) * o.ux + (y - p.a[1]) * o.uy
      o.v = (y - p.a[1]) * o.ux - (x - p.a[0]) * o.uy
      const a = Math.min(1, corda ? cordas(x, y, o, cor, pontoDaCorda(o, cor)) : pontoDaPedra(x, y, o, cor))
      if (a <= 0) continue
      const q = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[q + k] = Math.min(255, Math.max(0, cor[k])) * a
      px[q + 3] = Math.round(a * 255)
    }
  }
  return { x: x0, y: y0, passo, L, A, px }
}

/** A ponte de corda entra meio passo no chão de cada lado: a beira de rocha é torta e não pode sobrar vão. */
function comAPonta(p: PonteParaPintar): PonteParaPintar {
  const l = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1e-6
  const [ux, uy] = [((p.b[0] - p.a[0]) / l) * PONTA_DA_CORDA, ((p.b[1] - p.a[1]) / l) * PONTA_DA_CORDA]
  return { ...p, a: p.comeca ? [p.a[0] - ux, p.a[1] - uy] : p.a, b: p.acaba ? [p.b[0] + ux, p.b[1] + uy] : p.b }
}

/** Ponto do arco de pedra: devolve a opacidade e põe a cor. */
function pontoDaPedra(x: number, y: number, o: NaPonte, cor: Float32Array): number {
  const { s, v, l, meia, passo } = o
  if (Math.abs(v) > meia * 1.45 + 0.4 || s < -FOLGA || s > l + FOLGA) return 0
  // Pedras menores que as da beira: a ponte é fina e um bloco largo a cortaria em gomos.
  blocoDaBeira(x * 1.6, y * 1.6)
  const t = entre(s / l, 0, 1)
  // Mais estreita no meio, aberta nas pontas onde nasce da rocha.
  const larga = meia * (0.92 + 0.5 * (2 * t - 1) ** 4) + ruido(x * 0.9 + 12, y * 0.9) * 0.3 - (cel.f1 - 0.4) * 0.45
  const dentro = larga - Math.abs(v)
  const ponta = Math.min(s, l - s)
  let a = suave(-passo * 0.7, passo * 0.7, dentro)
  if (a > 0 && ponta < 0) a *= (s < 0 ? o.comeca : o.acaba) ? 1 - suave(0.15, EMENDA, -ponta + ruido(x * 1.7, y * 1.7) * 0.7) : 0
  if (a <= 0) return 0
  const lado = Math.sign(v)
  const [gx, gy] = [-o.uy * lado, o.ux * lado]
  // O miolo pisado é mais claro; a beira cai no escuro.
  const L = claridadeDoTopo(x, y, Math.max(0, dentro), 1.4, gx, gy, passo, 66) + 5 * suave(meia, 0, Math.abs(v)) - 24 * (1 - suave(0, 0.3, dentro)) * (gx * 0.54 + gy * 0.84 > 0 ? 1 : 0.45)
  tingir(PEDRA, L, cor)
  const musgo = suave(0.12, 0.34, ruido(x * 0.8 + 40, y * 0.8)) * suave(0.15, 0.5, dentro) * 0.55
  cor[0] = mistura(cor[0], 112, musgo)
  cor[1] = mistura(cor[1], 126, musgo)
  cor[2] = mistura(cor[2], 74, musgo)
  return a
}

/** Ponto das tábuas: cada uma tem o seu tamanho, tom e folga. */
function pontoDaCorda({ s, v, l, meia, passo }: NaPonte, cor: Float32Array): number {
  const n = Math.max(3, Math.round(l / TABUA))
  const d = (s / l) * n
  const k = Math.floor(d)
  if (k < 0 || k >= n) return 0
  const t = d - k
  const torta = (sorte(31, k) - 0.5) * 0.12
  const ponta = meia * (0.82 + sorte(32, k) * 0.16)
  const perto = Math.min(t, 1 - t) * (l / n) - 0.035 + torta * 0.2 * v
  const a = suave(-passo * 0.6, passo * 0.6, perto) * suave(-passo * 0.6, passo * 0.6, ponta - Math.abs(v))
  if (a <= 0) return 0
  const tom = 0.82 + sorte(33, k) * 0.3 + ruido(v * 1.6 + k * 7, t * 6) * 0.22 + (t < 0.2 ? 0.1 : 0) - (t > 0.82 ? 0.2 : 0)
  cor[0] = 152 * tom
  cor[1] = 116 * tom
  cor[2] = 78 * tom
  return a
}

/** As duas cordas, uma de cada lado, presas em estacas; devolve a opacidade já com a tábua de baixo. */
function cordas(x: number, y: number, { s, v, l, meia, passo }: NaPonte, cor: Float32Array, tabua: number): number {
  if (s < -0.5 || s > l + 0.5) return tabua
  let melhor = 0
  const barriga = 0.05 * Math.sin((s / l) * Math.PI)
  const naCorda = 1 - suave(0.045, 0.045 + passo, Math.abs(Math.abs(v) - meia * 0.96 + barriga))
  if (naCorda > 0) {
    melhor = naCorda
    const trama = 0.85 + 0.25 * Math.sin(s * 34)
    cor[0] = 206 * trama
    cor[1] = 172 * trama
    cor[2] = 122 * trama
  }
  const naEstaca = Math.min(Math.abs(s + 0.1), Math.abs(l + 0.1 - s))
  const estaca = 1 - suave(0.15, 0.15 + passo, Math.hypot(naEstaca, Math.abs(v) - meia * 0.96))
  if (estaca > melhor) {
    melhor = estaca
    celula2(x * 3, y * 3)
    cor[0] = 108 + cel.sorte * 20
    cor[1] = 78 + cel.sorte * 14
    cor[2] = 52 + cel.sorte * 10
  }
  return Math.max(tabua, melhor)
}
