/**
 * AS TRÊS VISTAS DO ALTO na tela (céu alto, telhados à noite, mar com neblina; ideia 4 da imersão): a pintura já com o
 * desfoque, o escuro, a cor e a hora, e onde ela cai com a câmera. A mesma conta nos dois lados: a jogadora a desenha num
 * canvas por baixo do mapa (`player/vista/VistaDoPredioNaTela.tsx`) e o mestre no palco do editor (`pixi/fundoDaCena.ts`).
 */
import { PAISAGENS, type IdDaPaisagem, type Periodo } from '../../types/map'
import { paisagemPronta } from './arteDaVista'
import { passarAHora } from './fundos/horaDoFundo'

export const ehVistaDoAlto = (id: string): id is IdDaPaisagem => PAISAGENS.some((p) => p === id)

/** A paisagem cobre o lado maior da tela com esta folga, para a paralaxe e o vento não mostrarem a beira dela. */
const FOLGA_DA_PAISAGEM = 1.4
/** A paralaxe: quanto a paisagem anda com o mapa (0 = parada, 1 = junto). */
const PARALAXE_DA_PAISAGEM = 0.35
/** Quanto da cor escolhida entra na pintura, sem mexer no claro e escuro dela. */
const FORCA_DA_COR = 0.75

export interface VistaDoAltoNaTela {
  readonly paisagem: string
  readonly cor?: string
  readonly hora?: Periodo
  readonly tamanho: number
  readonly desfoque: number
  readonly escuro: number
}

/** A paisagem já desfocada, na cor e na hora pedidas e escurecida, uma vez por efeito. */
export function paisagemComEfeito(fora: VistaDoAltoNaTela): HTMLCanvasElement | null {
  if (!ehVistaDoAlto(fora.paisagem)) return null
  const base = paisagemPronta(fora.paisagem)
  if (base === null) return null
  const c = document.createElement('canvas')
  c.width = base.width
  c.height = base.height
  const ctx = c.getContext('2d')
  if (ctx === null) return null
  ctx.filter = `blur(${fora.desfoque}px)`
  ctx.drawImage(base, 0, 0)
  ctx.filter = 'none'
  if (fora.cor !== undefined) {
    ctx.globalCompositeOperation = 'color'
    ctx.globalAlpha = FORCA_DA_COR
    ctx.fillStyle = fora.cor
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  if (fora.hora !== undefined) passarAHora(ctx, c.width, c.height, fora.hora)
  ctx.fillStyle = `rgb(6 8 14 / ${fora.escuro / 100})`
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}

/** Onde a pintura cai na tela: parada como o chão lá embaixo, anda menos que o mapa (paralaxe). */
export function lugarDaPaisagem(cam: { readonly x: number; readonly y: number }, tamanhoPedido: number, img: { readonly width: number; readonly height: number }, w: number, h: number): { x: number; y: number; largura: number; altura: number } {
  const largura = (tamanhoPedido / 100) * Math.max(w, h) * FOLGA_DA_PAISAGEM
  const altura = img.height * (largura / img.width)
  return {
    x: w / 2 + (cam.x - w / 2) * PARALAXE_DA_PAISAGEM - largura / 2,
    y: h / 2 + (cam.y - h / 2) * PARALAXE_DA_PAISAGEM - altura / 2,
    largura,
    altura,
  }
}
