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
const FUMACA_FUNDO = 'rgb(40 44 54)'
/** A emenda entre dois andares acesos: uma linha escura, para não parecer que o prédio é inteiro. */
const EMENDA = 'rgb(10 10 14 / 0.85)'
/** Quanto a beira livre de um andar aceso some na fumaça, em px da figura (por alfa: nunca vira linha). */
const BEIRA_MACIA = 64
/** O alfa da beira macia ao longo dela (suave nas duas pontas, sem quina de degradê). */
const ALFA_DA_BEIRA: readonly (readonly [number, number])[] = [[0, 0], [0.25, 0.16], [0.5, 0.5], [0.75, 0.84], [1, 1]]
/** As nuvens da fumaça (volta 3 do conselho, foto 3): centro (fração da figura), raio (fração da largura), força e se é clara. */
const NUVENS: readonly (readonly [number, number, number, number, boolean])[] = [
  [0.15, 0.06, 0.75, 0.6, false], [0.85, 0.14, 0.6, 0.5, false], [0.3, 0.3, 0.55, 0.45, true], [0.78, 0.42, 0.6, 0.42, true],
  [0.12, 0.5, 0.5, 0.4, false], [0.55, 0.6, 0.65, 0.42, true], [0.88, 0.7, 0.5, 0.45, false], [0.3, 0.8, 0.6, 0.4, true],
  [0.62, 0.96, 0.75, 0.6, false], [0.05, 0.36, 0.45, 0.35, true],
]
const NUVEM_CLARA = '132 138 152'
const NUVEM_ESCURA = '12 14 20'
/** As nuvens são mais largas que altas. */
const ACHATAR = 0.45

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
  // Nuvens claras e escuras alternadas, achatadas (fixas: quem mexe é a fumaça da página).
  for (const [x, y, r, forca, clara] of NUVENS) {
    const cor = clara ? NUVEM_CLARA : NUVEM_ESCURA
    const raio = r * FIGURA_L
    ctx.save()
    ctx.translate(x * FIGURA_L, y * FIGURA_A)
    ctx.scale(1, ACHATAR)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, raio)
    g.addColorStop(0, `rgb(${cor} / ${forca})`)
    g.addColorStop(0.55, `rgb(${cor} / ${forca * 0.45})`)
    g.addColorStop(1, `rgb(${cor} / 0)`)
    ctx.fillStyle = g
    ctx.fillRect(-raio, -raio, raio * 2, raio * 2)
    ctx.restore()
  }
}

/** As bordas do quadro na sombra, por cima de tudo (foto 3): o miolo limpo, a beira escura. */
function escurecerBordas(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createRadialGradient(FIGURA_L / 2, FIGURA_A * 0.45, FIGURA_L * 0.32, FIGURA_L / 2, FIGURA_A * 0.45, FIGURA_A * 0.72)
  g.addColorStop(0, 'rgb(6 7 10 / 0)')
  g.addColorStop(1, 'rgb(6 7 10 / 0.72)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, FIGURA_L, FIGURA_A)
}

/**
 * Um andar aceso pronto para entrar sobre a fumaça: a faixa dele na escala do mestre e a beira livre (a que encosta
 * na fumaça) apagando por alfa, para a fumaça de baixo aparecer sem linha. A beira que encosta noutro andar aceso
 * fica inteira (vira emenda). `null` sem canvas.
 */
function andarAceso(quadro: HTMLCanvasElement, p: PedidoDoRetrato['pedacos'][number], someEmCima: boolean, someEmbaixo: boolean): HTMLCanvasElement | null {
  const alto = Math.max(1, Math.round((p.d1 - p.d0) * FIGURA_A))
  const largura = FIGURA_L * p.zoom
  const t = document.createElement('canvas')
  t.width = FIGURA_L
  t.height = alto
  const g = t.getContext('2d')
  if (g === null) return null
  g.drawImage(quadro, 0, p.y0 * RETRATO_A, RETRATO_L, (p.y1 - p.y0) * RETRATO_A, (FIGURA_L - largura) / 2, 0, largura, alto)
  const macia = Math.min(BEIRA_MACIA, alto / 2) / alto
  if (!someEmCima && !someEmbaixo) return t
  const m = g.createLinearGradient(0, 0, 0, alto)
  for (const [k, alfa] of ALFA_DA_BEIRA) {
    if (someEmCima) m.addColorStop(k * macia, `rgb(0 0 0 / ${alfa})`)
    if (someEmbaixo) m.addColorStop(1 - k * macia, `rgb(0 0 0 / ${alfa})`)
  }
  if (!someEmCima) m.addColorStop(0, '#000')
  if (!someEmbaixo) m.addColorStop(1, '#000')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = m
  g.fillRect(0, 0, FIGURA_L, alto)
  return t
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
    // A fumaça cobre o quadro inteiro e os andares acesos entram por cima, na escala do mestre; a beira livre de cada
    // um some por alfa na fumaça (volta 3 do conselho: sem a faixa sólida que fazia linha) e a que encosta noutro
    // andar aceso vira emenda.
    pintarFumaca(ctx)
    const acesos = pedido.pedacos.filter((p) => p.tipo === 'aceso')
    for (const p of acesos) {
      const emCima = acesos.some((q) => q !== p && Math.abs(q.d1 - p.d0) < 1e-6)
      const embaixo = acesos.some((q) => q !== p && Math.abs(q.d0 - p.d1) < 1e-6)
      const faixa = andarAceso(quadro, p, !emCima && p.d0 > 0, !embaixo && p.d1 < 1)
      if (faixa !== null) ctx.drawImage(faixa, 0, p.d0 * FIGURA_A)
      if (emCima) {
        ctx.fillStyle = EMENDA
        ctx.fillRect(0, p.d0 * FIGURA_A - 1, FIGURA_L, 2)
      }
    }
    escurecerBordas(ctx)
    const url = c.toDataURL('image/jpeg', QUALIDADE_DO_JPEG)
    if (figuras.size >= FIGURAS_GUARDADAS) figuras.delete(figuras.keys().next().value ?? '')
    figuras.set(chave, url)
    return url
  }
}
