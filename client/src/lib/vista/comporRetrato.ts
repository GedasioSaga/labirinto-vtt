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
const FUMACA_FUNDO = 'rgb(52 56 66)'
/** A emenda entre dois andares acesos: uma linha escura, para não parecer que o prédio é inteiro. */
const EMENDA = 'rgb(10 10 14 / 0.85)'
/** Quanto a beira de um andar aceso some na fumaça, em px da figura. */
const BEIRA_MACIA = 26
/** As nuvens fixas da fumaça: centro (fração da figura), raio (fração da largura) e força. */
const NUVENS: readonly (readonly [number, number, number, number])[] = [
  [0.2, 0.15, 0.55, 0.5], [0.78, 0.32, 0.5, 0.45], [0.3, 0.55, 0.6, 0.4], [0.7, 0.75, 0.55, 0.45], [0.4, 0.92, 0.6, 0.4],
]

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

/** A fumaça cobre todo o quadro antes dos andares acesos: nada fica vazio, até o fim do quadro. */
function pintarFumaca(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = FUMACA_FUNDO
  ctx.fillRect(0, 0, FIGURA_L, FIGURA_A)
  // Nuvens largas e macias por cima (fixas: quem mexe é a fumaça da página).
  for (const [x, y, r, a] of NUVENS) {
    const g = ctx.createRadialGradient(x * FIGURA_L, y * FIGURA_A, 0, x * FIGURA_L, y * FIGURA_A, r * FIGURA_L)
    g.addColorStop(0, `rgb(128 134 148 / ${a})`)
    g.addColorStop(1, 'rgb(128 134 148 / 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, FIGURA_L, FIGURA_A)
  }
}

/** A beira de um andar aceso que encosta na fumaça some devagar nela (`para`: 1 desce, -1 sobe). */
function esfumarBeira(ctx: CanvasRenderingContext2D, y: number, para: 1 | -1): void {
  const fim = y + para * BEIRA_MACIA
  const g = ctx.createLinearGradient(0, y, 0, fim)
  g.addColorStop(0, FUMACA_FUNDO)
  g.addColorStop(1, 'rgb(52 56 66 / 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, Math.min(y, fim), FIGURA_L, BEIRA_MACIA)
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
    // Volta 2 do conselho: a fumaça cobre o quadro inteiro e os andares acesos entram por cima, na escala do mestre.
    pintarFumaca(ctx)
    const acesos = pedido.pedacos.filter((p) => p.tipo === 'aceso')
    for (const p of acesos) {
      const largura = FIGURA_L * p.zoom
      ctx.drawImage(quadro, 0, p.y0 * RETRATO_A, RETRATO_L, (p.y1 - p.y0) * RETRATO_A, (FIGURA_L - largura) / 2, p.d0 * FIGURA_A, largura, (p.d1 - p.d0) * FIGURA_A)
    }
    // A beira que encosta na fumaça (ou no vazio) some macia; a que encosta noutro andar aceso vira emenda.
    for (const p of acesos) {
      const emCima = acesos.some((q) => q !== p && Math.abs(q.d1 - p.d0) < 1e-6)
      const embaixo = acesos.some((q) => q !== p && Math.abs(q.d0 - p.d1) < 1e-6)
      if (emCima) {
        ctx.fillStyle = EMENDA
        ctx.fillRect(0, p.d0 * FIGURA_A - 1, FIGURA_L, 2)
      } else if (p.d0 > 0) esfumarBeira(ctx, p.d0 * FIGURA_A, 1)
      if (!embaixo && p.d1 < 1) esfumarBeira(ctx, p.d1 * FIGURA_A, -1)
    }
    const url = c.toDataURL('image/jpeg', QUALIDADE_DO_JPEG)
    if (figuras.size >= FIGURAS_GUARDADAS) figuras.delete(figuras.keys().next().value ?? '')
    figuras.set(chave, url)
    return url
  }
}
