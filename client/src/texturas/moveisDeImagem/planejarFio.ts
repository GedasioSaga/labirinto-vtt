import { cabosEsticados, type JeitoDoFio, type PontoDoCabo } from '../../lib/mobilia/fio'
import { eixoDoMuro, type PontoDoMuro } from '../../lib/mobilia/muroDeFogo'
import type { PlanoDaPlanta } from '../desenhado/trecho'

/**
 * O DESENHO DOS FIOS (25/12/2026, `lib/mobilia/fio.ts`): sem PNG, porque a linha é do mestre. Cada cabo é um traço redondo,
 * claro do lado da luz (de cima à esquerda) e escuro do outro, com a sombra à parte: longe no fio esticado, que está no
 * alto e chega mais perto do chão no meio do vão, e encostada no cabo que mora no chão.
 */

/** A direção da sombra do app, para baixo à direita. */
export const SOMBRA = { x: 7 / Math.hypot(7, 11), y: 11 / Math.hypot(7, 11) }

/** Os cabos; o cordão de veludo tem o desenho dele (`planejarCordao.ts`). */
export type JeitoDoCabo = Exclude<JeitoDoFio, 'cordao'>

interface Tinta {
  readonly raio: number
  readonly escuro: readonly [number, number, number]
  readonly claro: readonly [number, number, number]
  readonly sombra: { readonly longe: number; readonly raio: number; readonly forca: number }
}

/** Medidas em casas. */
const TINTAS: Readonly<Record<JeitoDoCabo, Tinta>> = {
  esticado: { raio: 0.016, escuro: [38, 41, 44], claro: [122, 130, 136], sombra: { longe: 0.2, raio: 0.02, forca: 0.5 } },
  chao: { raio: 0.062, escuro: [34, 36, 39], claro: [104, 110, 116], sombra: { longe: 0.035, raio: 0.07, forca: 0.75 } },
}
/** Quanto a barriga aproxima a sombra: o cabo que desce uma casa a encosta nisto. */
const SOMBRA_PELA_BARRIGA = 0.35
/** O terminal de metal nas pontas do cabo do chão, em casas, e a trança da capa. */
const TERMINAL = { comprimento: 0.13, raio: 0.078, escuro: [110, 112, 114], claro: [214, 214, 208] } as const
const TRANCA_EM_CASAS = 0.09
const FORCA_DA_TRANCA = 0.13
/** Folga em volta da caixa, em casas: a barriga, os cabos de fora e a sombra. */
const FOLGA = 0.62

type Pintor = (x: number, y: number, cobertura: number, lado: number, andado: number) => void

/** Passa por cada px do traço redondo de um ponto ao outro: quanto cobre, de que lado da luz (-1..1) e quanto andou. */
export function porOndePassa(pontos: readonly PontoDoMuro[], raio: number, W: number, H: number, pintar: Pintor): void {
  let andado = 0
  for (let i = 1; i < pontos.length; i += 1) {
    const a = pontos[i - 1]
    const b = pontos[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const longe = Math.hypot(dx, dy)
    if (longe === 0) continue
    const x1 = Math.min(W - 1, Math.ceil(Math.max(a.x, b.x) + raio + 1))
    const y1 = Math.min(H - 1, Math.ceil(Math.max(a.y, b.y) + raio + 1))
    for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - raio - 1)); y <= y1; y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - raio - 1)); x <= x1; x += 1) {
        const px = x + 0.5 - a.x
        const py = y + 0.5 - a.y
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (longe * longe)))
        const fx = px - dx * t
        const fy = py - dy * t
        // O traço mais fino que um px não some: cobre menos.
        const cobertura = Math.min(1, Math.max(0, raio + 0.5 - Math.hypot(fx, fy))) * Math.min(1, raio * 2)
        if (cobertura > 0) pintar(x, y, cobertura, Math.max(-1, Math.min(1, -(fx * SOMBRA.x + fy * SOMBRA.y) / raio)), andado + longe * t)
      }
    }
    andado += longe
  }
}

export function planejarFio(jeito: JeitoDoCabo, casasW: number, casasH: number, tracado: readonly PontoDoMuro[] | undefined, pxPorCasa: number): PlanoDaPlanta | null {
  if (!(pxPorCasa > 0) || !(casasW > 0) || !(casasH > 0)) return null
  const w = casasW * pxPorCasa
  const h = casasH * pxPorCasa
  const eixo = eixoDoMuro(w, h, tracado)
  if (eixo === null) return null
  const cx = Math.ceil(w / 2 + FOLGA * pxPorCasa)
  const cy = Math.ceil(h / 2 + FOLGA * pxPorCasa)
  const W = cx * 2
  const H = cy * 2
  const cabos: readonly (readonly PontoDoCabo[])[] = jeito === 'esticado' ? cabosEsticados(w, h, tracado, pxPorCasa) : [eixo.pontos.map((p) => ({ ...p, barriga: 0 }))]
  const tinta = TINTAS[jeito]
  const naCamada = (cabo: readonly PontoDoCabo[], sombra: boolean): PontoDoMuro[] =>
    cabo.map((p) => {
      const longe = sombra ? Math.max(0, tinta.sombra.longe * pxPorCasa - p.barriga * SOMBRA_PELA_BARRIGA) : 0
      return { x: p.x + cx + SOMBRA.x * longe, y: p.y + cy + SOMBRA.y * longe }
    })

  function* pintar(pixels: Uint8ClampedArray, sombra: Uint8ClampedArray): Generator<void, void, void> {
    // O cabo que se cruza fica com o de mais cobertura: sem emenda mais escura no canto.
    const por = (x: number, y: number, cobertura: number, cor: (k: number) => number): void => {
      const i = (y * W + x) * 4
      if (cobertura * 255 <= pixels[i + 3]) return
      for (let k = 0; k < 3; k += 1) pixels[i + k] = cor(k) * cobertura
      pixels[i + 3] = 255 * cobertura
    }
    for (const cabo of cabos) {
      porOndePassa(naCamada(cabo, true), tinta.sombra.raio * pxPorCasa, W, H, (x, y, cobertura) => {
        const i = (y * W + x) * 4
        const v = cobertura * tinta.sombra.forca * 255
        if (v > sombra[i]) sombra.fill(v, i, i + 4)
      })
      yield
      const linha = naCamada(cabo, false)
      // O terminal antes do cabo: onde os dois cobrem tudo, fica quem chegou primeiro.
      if (jeito === 'chao') for (const ponta of [linha, [...linha].reverse()]) pintarTerminal(ponta, por)
      porOndePassa(linha, tinta.raio * pxPorCasa, W, H, (x, y, cobertura, lado, andado) => {
        const tranca = jeito === 'chao' ? 1 - FORCA_DA_TRANCA * (0.5 + 0.5 * Math.sin(((andado / pxPorCasa + lado * 0.03) * 2 * Math.PI) / TRANCA_EM_CASAS)) : 1
        const luz = (0.18 + 0.82 * Math.max(0, lado) ** 1.5) * tranca
        por(x, y, cobertura, (k) => tinta.escuro[k] * tranca + (tinta.claro[k] - tinta.escuro[k]) * luz)
      })
      yield
    }
  }

  /** O terminal de metal que fecha a ponta do cabo do chão. */
  function pintarTerminal(linha: readonly PontoDoMuro[], por: (x: number, y: number, cobertura: number, cor: (k: number) => number) => void): void {
    const a = linha[0]
    const b = linha.find((p) => Math.hypot(p.x - a.x, p.y - a.y) >= TERMINAL.comprimento * pxPorCasa) ?? linha[linha.length - 1]
    const longe = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const passo = (TERMINAL.comprimento * pxPorCasa) / longe
    porOndePassa([a, { x: a.x + (b.x - a.x) * passo, y: a.y + (b.y - a.y) * passo }], TERMINAL.raio * pxPorCasa, W, H, (x, y, cobertura, lado) => {
      const luz = 0.25 + 0.75 * Math.max(0, lado)
      por(x, y, cobertura, (k) => TERMINAL.escuro[k] + (TERMINAL.claro[k] - TERMINAL.escuro[k]) * luz)
    })
  }
  return { W, H, cx, cy, pxPorCasa, giroPintado: 0, pintar }
}
