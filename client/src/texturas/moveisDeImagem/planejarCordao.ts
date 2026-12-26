import { cordaoNoMapa } from '../../lib/mobilia/cordao'
import type { PontoDoMuro } from '../../lib/mobilia/muroDeFogo'
import type { PinturaDoObjeto } from '../../lib/mobilia/pinturaDoObjeto'
import type { PlanoDaPlanta } from '../desenhado/trecho'
import { porOndePassa, SOMBRA } from './planejarFio'

/**
 * O DESENHO DO CORDÃO DE VELUDO (26/12/2026, `lib/mobilia/cordao.ts`): sem PNG, como os fios, porque a linha é do mestre. O
 * poste sai com a face inclinada das peças altas do Cassino: a base redonda no ponto clicado, a haste para cima e a bola na
 * ponta, com a corda presa logo abaixo dela. A corda é da cor do corpo; o metal, da cor do detalhe.
 */

/** Medidas em casas (o pedestal de verdade tem 90 cm de alto e 32 cm de base; 1 casa = 1,5 m). */
const HASTE = { altura: 0.42, raio: 0.034 } as const
const BASE = { raio: 0.13, achatada: 0.72 } as const
const BOLA = 0.066
const GANCHO = 0.35
const CORDA = 0.052
/** Folga em volta da caixa: o poste sobe, a corda desce e a sombra vai para baixo à direita. */
const FOLGA = 0.62
const FORCA_DA_SOMBRA = 0.62

type Cor = readonly [number, number, number]
type Por = (x: number, y: number, cobertura: number, cor: Cor, luz: number) => void

function lerCor(hex: string): Cor {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** `luz` de -1 (a parte escura) a 1 (o brilho), em volta da cor. */
function iluminar(canal: number, luz: number): number {
  return luz < 0 ? canal * (1 + 0.62 * luz) : canal + (255 - canal) * 0.62 * luz
}

export function planejarCordao(casasW: number, casasH: number, tracado: readonly PontoDoMuro[] | undefined, pintura: PinturaDoObjeto, pxPorCasa: number): PlanoDaPlanta | null {
  if (!(pxPorCasa > 0) || !(casasW > 0) || !(casasH > 0)) return null
  const w = casasW * pxPorCasa
  const h = casasH * pxPorCasa
  const cordao = cordaoNoMapa(w, h, tracado, pxPorCasa)
  if (cordao === null) return null
  const cx = Math.ceil(w / 2 + FOLGA * pxPorCasa)
  const cy = Math.ceil(h / 2 + FOLGA * pxPorCasa)
  const W = cx * 2
  const H = cy * 2
  const corda = lerCor(pintura.corpo)
  const metal = lerCor(pintura.faixa)
  const px = (casas: number): number => casas * pxPorCasa
  const naCamada = (p: PontoDoMuro, acima = 0): PontoDoMuro => ({ x: p.x + cx, y: p.y + cy - px(acima) })

  /** O disco com luz de cima à esquerda; `achatado` = a base vista inclinada. */
  function disco(meio: PontoDoMuro, raio: number, achatado: number, pintar: (x: number, y: number, cobertura: number, u: number, v: number) => void): void {
    const ry = raio * achatado
    for (let y = Math.max(0, Math.floor(meio.y - ry - 1)); y <= Math.min(H - 1, Math.ceil(meio.y + ry + 1)); y += 1) {
      for (let x = Math.max(0, Math.floor(meio.x - raio - 1)); x <= Math.min(W - 1, Math.ceil(meio.x + raio + 1)); x += 1) {
        const u = (x + 0.5 - meio.x) / raio
        const v = (y + 0.5 - meio.y) / ry
        const cobertura = Math.min(1, Math.max(0, (1 - Math.hypot(u, v)) * ry + 0.5))
        if (cobertura > 0) pintar(x, y, cobertura, u, v)
      }
    }
  }

  function pintarPoste(pe: PontoDoMuro, por: Por): void {
    const base = naCamada(pe)
    // A base: a beira escura, o prato claro e o anel onde a haste entra.
    disco({ x: base.x, y: base.y + px(0.022) }, px(BASE.raio), BASE.achatada, (x, y, c) => por(x, y, c, metal, -0.62))
    disco(base, px(BASE.raio * 0.95), BASE.achatada, (x, y, c, u, v) => por(x, y, c, metal, 0.12 - 0.34 * (u + v)))
    disco(base, px(BASE.raio * 0.5), BASE.achatada, (x, y, c, u, v) => por(x, y, c, metal, -0.25 + 0.3 * (u + v)))
    porOndePassa([naCamada(pe, 0.01), naCamada(pe, HASTE.altura)], px(HASTE.raio), W, H, (x, y, c, lado) => por(x, y, c, metal, lado > 0 ? 0.75 * lado ** 1.5 : 0.75 * lado))
    const topo = naCamada(pe, HASTE.altura + 0.03)
    disco({ x: topo.x, y: topo.y + px(0.05) }, px(BOLA * 0.95), 0.5, (x, y, c, u) => por(x, y, c, metal, -0.3 - 0.3 * u))
    disco(topo, px(BOLA), 1, (x, y, c, u, v) => por(x, y, c, metal, Math.max(-0.6, 0.85 - 1.15 * Math.hypot(u + 0.36, v + 0.4))))
  }

  function* pintar(pixels: Uint8ClampedArray, sombra: Uint8ClampedArray): Generator<void, void, void> {
    if (cordao === null) return
    const por: Por = (x, y, cobertura, cor, luz) => {
      const i = (y * W + x) * 4
      for (let k = 0; k < 3; k += 1) pixels[i + k] = pixels[i + k] * (1 - cobertura) + iluminar(cor[k], luz) * cobertura
      pixels[i + 3] = pixels[i + 3] * (1 - cobertura) + 255 * cobertura
    }
    const escurecer = (x: number, y: number, cobertura: number): void => {
      const i = (y * W + x) * 4
      const v = cobertura * FORCA_DA_SOMBRA * 255
      if (v > sombra[i]) sombra.fill(v, i, i + 4)
    }
    // A sombra no chão: a haste deita na direção da luz e a corda vai junto, na altura em que está presa.
    const deitada = (p: PontoDoMuro, alta: number): PontoDoMuro => ({ x: p.x + cx + SOMBRA.x * px(alta), y: p.y + cy + SOMBRA.y * px(alta) })
    for (const linha of cordao.cordas) {
      porOndePassa(linha.map((p) => deitada(p, 0.2)), px(CORDA * 0.9), W, H, escurecer)
      yield
    }
    for (const pe of cordao.postes) {
      porOndePassa([deitada(pe, 0), deitada(pe, 0.3)], px(HASTE.raio * 1.3), W, H, escurecer)
      disco(deitada(pe, 0.05), px(BASE.raio), BASE.achatada, escurecer)
    }
    yield
    for (const linha of cordao.cordas) {
      porOndePassa(linha.map((p) => naCamada(p, GANCHO)), px(CORDA), W, H, (x, y, c, lado, andado) => {
        // O veludo: o fio torcido da corda, bem de leve, e a luz macia em cima.
        const torcida = 0.12 * Math.sin((andado / px(0.11) + lado * 0.6) * 2 * Math.PI)
        por(x, y, c, corda, (lado > 0 ? 0.42 * lado : 0.8 * lado) + torcida)
      })
      yield
    }
    for (const pe of cordao.postes) {
      pintarPoste(pe, por)
      yield
    }
  }
  return { W, H, cx, cy, pxPorCasa, giroPintado: 0, pintar }
}
