/**
 * A VISTA DO JOGADOR: o retrato do prédio montado NO MESTRE para uma jogadora. A imagem inteira nunca viaja: sai
 * só a figura feita com os pedaços dos andares que ela conhece (`regras/vistaDoPredio.ts`, `comporRetrato`), as
 * emendas entre eles e a faixa de fumaça no lugar do que ela não sabe (a fumaça que mexe a página desenha por cima).
 * Quem chama é a sessão (`HostSessionOptions.comporRetrato`), injetada pela ponte; o painel do mestre usa o quadro.
 */
import type { AjusteDaImagem, IdDoRetrato } from '../../types/map'
import type { PedidoDoRetrato } from '../../net/vistaDoPredioNoHost'
import { RETRATO_A, RETRATO_L, retratoPronto } from './arteDaVista'

/** O tamanho da figura que vai à jogadora (o do protótipo). */
export const FIGURA_L = 480
export const FIGURA_A = 750
const QUALIDADE_DO_JPEG = 0.86
const FIGURAS_GUARDADAS = 24

const imagens = new Map<string, HTMLImageElement | 'falhou'>()
const figuras = new Map<string, string>()

const ehPronto = (imagem: string): imagem is IdDoRetrato => !imagem.startsWith('data:')

/** A imagem do mestre, carregada uma vez; `null` enquanto carrega (quando acabar, chama `aoCarregar`). */
function imagemDoMestre(dados: string, aoCarregar: () => void): HTMLImageElement | null {
  const ja = imagens.get(dados)
  if (ja === 'falhou') return null
  if (ja !== undefined) return ja.complete && ja.naturalWidth > 0 ? ja : null
  const img = new Image()
  imagens.set(dados, img)
  img.onload = () => aoCarregar()
  img.onerror = () => imagens.set(dados, 'falhou')
  img.src = dados
  return null
}

/** O quadro do retrato (`RETRATO_L` x `RETRATO_A`) com a imagem no ajuste dele; `null` enquanto carrega ou sem canvas. */
export function quadroDoRetrato(imagem: string, ajuste: AjusteDaImagem | undefined, aoCarregar: () => void): HTMLCanvasElement | null {
  if (ehPronto(imagem)) return retratoPronto(imagem)
  const img = imagemDoMestre(imagem, aoCarregar)
  if (img === null) return null
  const c = document.createElement('canvas')
  c.width = RETRATO_L
  c.height = RETRATO_A
  const ctx = c.getContext('2d')
  if (ctx === null) return null
  ctx.fillStyle = '#14161c'
  ctx.fillRect(0, 0, RETRATO_L, RETRATO_A)
  const { cx, cy, k } = ajuste ?? { cx: 0.5, cy: 0.5, k: 1 }
  const escala = k * Math.min(RETRATO_L / img.naturalWidth, RETRATO_A / img.naturalHeight)
  const w = img.naturalWidth * escala
  const h = img.naturalHeight * escala
  // O ponto (cx, cy) da imagem fica no meio do quadro.
  ctx.drawImage(img, RETRATO_L / 2 - cx * w, RETRATO_A / 2 - cy * h, w, h)
  return c
}

function pintarFumaca(ctx: CanvasRenderingContext2D, y0: number, y1: number): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  g.addColorStop(0, 'rgb(46 50 60)')
  g.addColorStop(0.5, 'rgb(70 74 84)')
  g.addColorStop(1, 'rgb(46 50 60)')
  ctx.fillStyle = g
  ctx.fillRect(0, y0, FIGURA_L, y1 - y0)
}

/** A figura da jogadora (data URL), ou `null` enquanto a imagem do mestre carrega. Guarda as últimas feitas. */
export function criarCompositorDoRetrato(aoCarregar: () => void): (pedido: PedidoDoRetrato) => string | null {
  return (pedido) => {
    const chave = JSON.stringify(pedido.pedacos) + (pedido.ajuste === undefined ? '' : JSON.stringify(pedido.ajuste)) + pedido.imagem.length + pedido.imagem.slice(-64)
    const feita = figuras.get(chave)
    if (feita !== undefined) return feita
    const quadro = quadroDoRetrato(pedido.imagem, pedido.ajuste, aoCarregar)
    if (quadro === null) return null
    const c = document.createElement('canvas')
    c.width = FIGURA_L
    c.height = FIGURA_A
    const ctx = c.getContext('2d')
    if (ctx === null) return null
    ctx.fillStyle = '#0e1015'
    ctx.fillRect(0, 0, FIGURA_L, FIGURA_A)
    for (const p of pedido.pedacos) {
      const d0 = p.d0 * FIGURA_A
      const d1 = p.d1 * FIGURA_A
      if (p.tipo === 'fumaca') {
        pintarFumaca(ctx, d0, d1)
        continue
      }
      const largura = FIGURA_L * p.zoom
      ctx.drawImage(quadro, 0, p.y0 * RETRATO_A, RETRATO_L, (p.y1 - p.y0) * RETRATO_A, (FIGURA_L - largura) / 2, d0, largura, d1 - d0)
    }
    // As emendas: uma linha escura entre dois pedaços, para não parecer que o prédio é inteiro.
    ctx.fillStyle = 'rgb(10 10 14 / 0.85)'
    for (const p of pedido.pedacos.slice(1)) ctx.fillRect(0, p.d0 * FIGURA_A - 1, FIGURA_L, 2)
    const url = c.toDataURL('image/jpeg', QUALIDADE_DO_JPEG)
    if (figuras.size >= FIGURAS_GUARDADAS) figuras.delete(figuras.keys().next().value ?? '')
    figuras.set(chave, url)
    return url
  }
}
