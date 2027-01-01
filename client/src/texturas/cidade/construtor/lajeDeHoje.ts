/**
 * A LAJE DE HOJE, com a conta do protótipo: platibanda em volta, casa de máquinas, caixa de ar, caixa-d'água, placa solar, jardim ou
 * heliponto. Sai como imagem no nível pedido, igual ao telhado de telha: o pintor da cidade carimba as duas sem saber a diferença. O
 * desenho gira com a casa, a luz não. Puro.
 */
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { caixaDosPontos, comprimento, entre, mistura, sorte, suave, type Cantos } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { ruido } from '../../../regras/cidade/mar/curvas'
import type { TelhadoDoNivel } from '../imagemDoNivel'
import { PX } from '../medida'

export interface LajeDeHoje {
  readonly cor: Cor
  /** Semeia o que há em cima. */
  readonly h: number
  readonly andares: number
}

type Topo = 'laje' | 'heliponto' | 'jardim' | 'solar' | 'ar' | 'tanque'
interface PecaDaLaje {
  readonly topo: Topo
  readonly u: number
  readonly v: number
  readonly w: number
  readonly d: number
  readonly alto: number
  readonly tom: Cor
  readonly jeito: number
  readonly redonda: boolean
}
/** Onde o pixel cai: dentro da peça, quanto falta para a beira dela, no mundo, e quantas casas cabem nele. */
type Onde = readonly [u: number, v: number, dentro: number, x: number, y: number, passo: number]
type Tampo = Pick<PecaDaLaje, 'w' | 'd' | 'tom' | 'jeito'>

const PLATIBANDA = 0.42
/** A cor do pixel: uma lista só para todos eles. */
const P: [number, number, number] = [0, 0, 0]

function tinta([r, g, b]: Cor, luz: number): void {
  P[0] = r * luz
  P[1] = g * luz
  P[2] = b * luz
}
function por([r, g, b]: Cor, a: number): void {
  P[0] += (r - P[0]) * a
  P[1] += (g - P[1]) * a
  P[2] += (b - P[2]) * a
}
function vezes(k: number): void {
  for (let c = 0; c < 3; c += 1) P[c] *= k
}
/** Quanto do pixel um risco de meia largura `meia` cobre, a `d` do eixo dele. O que não cabe no pixel vira a média: de longe não cintila. */
function risco(d: number, meia: number, passo: number): number {
  const m = Math.max(meia, passo * 0.5)
  return entre((m - Math.abs(d)) / passo + 0.5, 0, 1) * (meia / m)
}
const riscos = (v: number, periodo: number, meia: number, passo: number): number => (passo > periodo * 0.45 ? (2 * meia) / periodo : risco((v / periodo - Math.round(v / periodo)) * periodo, meia, passo))
const suja = (x: number, y: number): number => 1 + ruido(x * 0.7, y * 0.7) * 0.09 + ruido(x * 2.6, y * 2.6) * 0.06

const TOPOS: Readonly<Record<Topo, (c: Tampo, onde: Onde) => void>> = {
  laje({ tom, jeito, w, d }, [u, v, , x, y, passo]) {
    tinta(tom, suja(x, y))
    // As faixas da manta e uma mancha de água parada.
    vezes(1 - 0.06 * riscos((jeito % 2 === 1 ? u : v) + 0.4, 1.5, 0.05, passo))
    const [mx, my] = [(sorte(jeito, 1) - 0.5) * w * 0.6, (sorte(jeito, 2) - 0.5) * d * 0.6]
    vezes(1 - 0.1 * (1 - suave(0.5, 1.1, comprimento((u - mx) * 0.8, v - my) + ruido(x * 1.3, y * 1.3) * 0.9)))
  },
  heliponto({ tom, w, d: fundo }, [u, v, , x, y, passo]) {
    const raio = Math.min(w, fundo) * 0.42
    const d = comprimento(u, v)
    por([116, 120, 122], entre((raio - d) / passo + 0.5, 0, 1))
    if (d >= raio) tinta(tom, suja(x, y))
    por([232, 224, 204], 0.92 * risco(d - raio * 0.84, 0.09, passo))
    const [de, trave] = [risco(Math.abs(u) - raio * 0.28, 0.13, passo) * (Math.abs(v) < raio * 0.48 ? 1 : 0), risco(v, 0.13, passo) * (Math.abs(u) < raio * 0.3 ? 1 : 0)]
    por([232, 196, 96], 0.95 * Math.max(de, trave))
  },
  jardim({ tom, d }, [u, v, dentro, x, y, passo]) {
    tinta(tom, 0.98 + ruido(x * 1.8, y * 1.8) * 0.3 + ruido(x * 6, y * 6) * 0.18)
    por([178, 150, 118], 0.85 * risco(v - d * 0.12 + Math.sin(u * 0.9) * 0.3, 0.3, passo))
    if (dentro < 0.16) por([188, 180, 164], 0.85)
  },
  solar({ tom }, [u, v, dentro, , , passo]) {
    tinta(tom, 1 + (u * 0.03 - v * 0.05) + 0.1 * Math.sin(u * 1.1 + v))
    por([146, 162, 180], 0.5 * Math.max(riscos(u, 0.75, 0.035, passo), riscos(v, 0.52, 0.035, passo)))
    if (dentro < 0.07) por([190, 194, 194], 0.85)
  },
  ar({ w, d, jeito }, [u, v, , x, y, passo]) {
    tinta([178, 178, 172], suja(x, y))
    const [r, meia] = [comprimento(u, v), Math.min(w, d) * 0.36]
    por([86, 90, 92], 0.8 * entre((meia - r) / passo + 0.5, 0, 1))
    if (r < meia && passo < 0.12 && Math.cos(Math.atan2(v, u) * 5 + jeito) > 0.3) por([150, 152, 150], 0.7)
  },
  tanque({ tom, w }, [u, v, , x, y]) {
    // A tampa em cone baixo: o lado do sol clareia, o outro escurece.
    tinta(tom, 1.02 - ((u * 0.54 + v * 0.84) / (w / 2)) * 0.2 + ruido(x * 1.4, y * 1.4) * 0.08)
  },
}

const TENTATIVAS = 6
/** O que esta laje tem em cima: o mesmo sorteio sempre, e nada que não caiba nela. */
function pecasDaLaje(w: number, d: number, { h, andares }: LajeDeHoje): readonly PecaDaLaje[] {
  const q = (k: number): number => sorte(h, 91, k)
  const [mw, md] = [w / 2 - 0.9, d / 2 - 0.9]
  const postas: PecaDaLaje[] = []
  const pousar = (topo: Topo, [largura, fundo, alto]: readonly [number, number, number], tom: Cor, k: number, redonda = false): void => {
    if (largura > mw * 1.7 || fundo > md * 1.7) return
    for (let vez = 0; vez < TENTATIVAS; vez += 1) {
      const [u, v] = [(q(k + vez * 7) - 0.5) * 2 * (mw - largura / 2), (q(k + vez * 7 + 1) - 0.5) * 2 * (md - fundo / 2)]
      if (postas.some((p) => Math.abs(p.u - u) < (p.w + largura) / 2 + 0.3 && Math.abs(p.v - v) < (p.d + fundo) / 2 + 0.3)) continue
      postas.push({ topo, u, v, w: largura, d: fundo, alto, tom, jeito: Math.floor(q(k + 3) * 999), redonda })
      return
    }
  }
  const menor = Math.min(w, d)
  if (andares >= 7 && menor > 8 && q(1) < 0.4) pousar('heliponto', [menor * 0.62, menor * 0.62, 0.1], [128, 132, 134], 10, true)
  else if (q(2) < 0.35) pousar('jardim', [w * 0.44, d * 0.4, 0.1], [122, 146, 88], 20)
  else if (q(2) < 0.7) pousar('solar', [Math.min(4, w * 0.44), Math.min(2.4, d * 0.34), 0.2], [52, 70, 98], 30)
  pousar('laje', [2.3, 1.8, 0.6], [198, 192, 180], 40)
  pousar('ar', [1.1, 1.1, 0.3], [180, 180, 174], 50)
  if (q(4) < 0.7) pousar('tanque', [1.5, 1.5, 0.5], [150, 168, 182], 60, true)
  if (w * d > 60) pousar('ar', [1.1, 1.1, 0.3], [180, 180, 174], 70)
  return postas
}

export function pintarLaje(cantos: Cantos, laje: LajeDeHoje, nivel: number): TelhadoDoNivel {
  const passo = 2 ** nivel / PX
  const [A, B, C, D] = cantos
  const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
  const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
  const [co, si] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w]
  const pecas = pecasDaLaje(w, d, laje)
  const [x0, y0, x1, y1] = caixaDosPontos(cantos, 0.05)
  const [ox, oy] = [Math.floor(x0 / passo), Math.floor(y0 / passo)]
  const [L, H] = [Math.ceil(x1 / passo) - ox, Math.ceil(y1 / passo) - oy]
  const px = new Uint8ClampedArray(L * H * 4)
  const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
  const [su, sv] = [SX * co + SY * si, SY * co - SX * si]
  const toda: Tampo = { tom: laje.cor, jeito: laje.h, w, d }
  for (let j = 0; j < H; j += 1) {
    for (let i = 0; i < L; i += 1) {
      const [x, y] = [(ox + i + 0.5) * passo, (oy + j + 0.5) * passo]
      const [u, v] = [(x - cx) * co + (y - cy) * si, (y - cy) * co - (x - cx) * si]
      const beira = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v))
      const a = entre(beira / passo + 0.5, 0, 1)
      if (a <= 0) continue
      TOPOS.laje(toda, [u, v, beira, x, y, passo])
      let luz = 1
      if (beira < PLATIBANDA) {
        // A platibanda pega sol por fora e faz sombra por dentro.
        const lado = w / 2 - Math.abs(u) < d / 2 - Math.abs(v) ? Math.sign(u) * su : Math.sign(v) * sv
        for (let k = 0; k < 3; k += 1) P[k] = mistura(P[k], 236, 0.34)
        luz = 1.04 - lado * 0.16
      } else {
        const daSombra = Math.min(w / 2 - PLATIBANDA + (u - su * 0.7) * Math.sign(su || 1), d / 2 - PLATIBANDA + (v - sv * 0.7) * Math.sign(sv || 1))
        luz = 1 - 0.26 * (1 - suave(0, 0.18, daSombra))
      }
      for (const p of pecas) {
        const [pu, pv] = [u - p.u, v - p.v]
        const naSombra = Math.min(p.w / 2 - Math.abs(pu - su * p.alto), p.d / 2 - Math.abs(pv - sv * p.alto))
        if (naSombra > -0.1) luz *= 1 - 0.3 * suave(-0.1, 0.12, naSombra)
        const dentro = p.redonda ? p.w / 2 - comprimento(pu, pv) : Math.min(p.w / 2 - Math.abs(pu), p.d / 2 - Math.abs(pv))
        if (dentro <= 0) continue
        TOPOS[p.topo](p, [pu, pv, dentro, x, y, passo])
        luz = 1 + 0.12 * (1 - suave(0, 0.2, dentro)) * (pu * su + pv * sv > 0 ? -1.6 : 1)
      }
      const o = (j * L + i) * 4
      for (let k = 0; k < 3; k += 1) px[o + k] = entre(P[k] * luz, 0, 250) * a
      px[o + 3] = a * 255
    }
  }
  return { L, A: H, x: ox, y: oy, px }
}
