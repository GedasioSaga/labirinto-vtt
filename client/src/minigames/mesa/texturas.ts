/**
 * Texturas por código dos jogos de mesa, determinísticas (mesma semente, mesma
 * imagem): a madeira das casas e da moldura e o feltro do dominó. Porte de
 * `prototipo/js/texturas.js` do estúdio (jogos-de-mesa), aprovado pela folha
 * de contato. Regra do estilo Meio-Termo: grão leve, contorno no tom escuro da
 * própria cor, nunca preto puro.
 *
 * Sem contexto 2D (jsdom, WebView sem canvas) nada é pintado: a tela fica com
 * a cor de base do CSS.
 */

type Sorteio = () => number

/** mulberry32: pseudoaleatório pequeno e determinístico. */
function sorteador(semente: number): Sorteio {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface CoresDaMadeira {
  base: string
  veio: string
  luz: string
}

function novaTela(largura: number, altura: number): HTMLCanvasElement {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  return tela
}

/** Faixas largas de tom, veios finos ondulados e poros curtos. `null` sem contexto 2D. */
function madeiraTela(cores: CoresDaMadeira, semente: number, largura: number, altura: number): HTMLCanvasElement | null {
  const tela = novaTela(largura, altura)
  const g = tela.getContext('2d')
  if (g === null) return null
  const r = sorteador(semente)
  g.fillStyle = cores.base
  g.fillRect(0, 0, largura, altura)

  // Anéis de crescimento vistos de lado.
  for (let i = 0; i < 22; i++) {
    const y0 = r() * altura
    const espessura = 6 + r() * 30
    const amplitude = 2 + r() * 8
    const frequencia = 0.003 + r() * 0.008
    const fase = r() * Math.PI * 2
    g.globalAlpha = 0.05 + r() * 0.08
    g.fillStyle = r() < 0.55 ? cores.veio : cores.luz
    g.beginPath()
    for (let x = 0; x <= largura; x += 8) {
      const y = y0 + Math.sin(x * frequencia + fase) * amplitude
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    for (let x = largura; x >= 0; x -= 8) g.lineTo(x, y0 + espessura + Math.sin(x * frequencia + fase + 0.6) * amplitude)
    g.closePath()
    g.fill()
  }

  // Veios finos.
  for (let i = 0; i < 110; i++) {
    const y0 = r() * altura
    const amplitude = 0.6 + r() * 3.5
    const frequencia = 0.004 + r() * 0.012
    const fase = r() * Math.PI * 2
    g.globalAlpha = 0.07 + r() * 0.15
    g.strokeStyle = r() < 0.78 ? cores.veio : cores.luz
    g.lineWidth = 0.5 + r() * 1.1
    g.beginPath()
    for (let x = 0; x <= largura; x += 6) {
      const y = y0 + Math.sin(x * frequencia + fase) * amplitude + Math.sin(x * frequencia * 3.3 + fase * 2) * amplitude * 0.25
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
  }

  // Poros.
  g.fillStyle = cores.veio
  for (let i = 0; i < 520; i++) {
    g.globalAlpha = 0.06 + r() * 0.1
    g.fillRect(r() * largura, r() * altura, 2 + r() * 6, 0.9)
  }
  g.globalAlpha = 1
  return tela
}

const CORES_CLARA: CoresDaMadeira = { base: '#d6b27c', veio: '#a57a47', luz: '#ecd0a0' }
const CORES_ESCURA: CoresDaMadeira = { base: '#87573a', veio: '#5c3720', luz: '#a06d48' }
const CORES_MOLDURA: CoresDaMadeira = { base: '#5b3a24', veio: '#3b2414', luz: '#78502f' }
/** Cada casa mostra um quarto da largura da textura, em ponto sorteado pela semente. */
const FRACAO_DA_TEXTURA = 0.25
const LADO_DA_TEXTURA = 512

const telasDasCasas = new Map<boolean, HTMLCanvasElement | null>()

function telaDaCasa(escura: boolean): HTMLCanvasElement | null {
  if (!telasDasCasas.has(escura)) {
    telasDasCasas.set(escura, madeiraTela(escura ? CORES_ESCURA : CORES_CLARA, escura ? 23 : 11, LADO_DA_TEXTURA, LADO_DA_TEXTURA))
  }
  return telasDasCasas.get(escura) ?? null
}

/**
 * Pinta as 64 casas num canvas só, atrás dos botões das casas. Medido no
 * estúdio: 64 fundos separados davam uma tarefa de 207-231 ms na primeira
 * pintura; o canvas único, nenhuma tarefa longa. A casa a1 é escura (xadrez e
 * damas). `invertido` = visto pelo lugar 1 (a1 no canto de cima à direita).
 */
export function pintarCasas(canvas: HTMLCanvasElement, semente: number, invertido: boolean): void {
  const proporcao = Math.min(window.devicePixelRatio || 1, 2)
  const lado = Math.round(canvas.clientWidth * proporcao)
  const chave = `${semente}:${invertido ? 1 : 0}:${lado}`
  if (lado === 0 || canvas.dataset.pintado === chave) return
  const g = canvas.getContext('2d')
  if (g === null) return
  canvas.width = lado
  canvas.height = lado
  canvas.dataset.pintado = chave
  const r = sorteador(semente)
  for (let k = 0; k < 64; k++) {
    const linha = k >> 3
    const coluna = k & 7
    const indice = invertido ? linha * 8 + (7 - coluna) : (7 - linha) * 8 + coluna
    const fonte = telaDaCasa(((indice >> 3) + (indice & 7)) % 2 === 0)
    if (fonte === null) return
    const recorte = fonte.width * FRACAO_DA_TEXTURA
    const sx = r() * (fonte.width - recorte)
    const sy = r() * (fonte.height - recorte)
    const x0 = Math.round((coluna * lado) / 8)
    const y0 = Math.round((linha * lado) / 8)
    const x1 = Math.round(((coluna + 1) * lado) / 8)
    const y1 = Math.round(((linha + 1) * lado) / 8)
    g.drawImage(fonte, sx, sy, recorte, recorte, x0, y0, x1 - x0, y1 - y0)
  }
}

let madeiraDaMolduraEmCache: string | null | undefined
let feltroEmCache: string | null | undefined

/** Madeira da moldura como `url(...)` para o CSS; `null` sem canvas. Gerada uma vez. */
export function madeiraDaMoldura(): string | null {
  if (madeiraDaMolduraEmCache === undefined) {
    const tela = madeiraTela(CORES_MOLDURA, 37, 768, 256)
    madeiraDaMolduraEmCache = tela === null ? null : `url("${tela.toDataURL('image/png')}")`
  }
  return madeiraDaMolduraEmCache
}

/** Feltro: ruído fino por pixel sobre o verde (ladrilho pequeno, o grão não mostra repetição). */
export function feltroDoDomino(): string | null {
  if (feltroEmCache === undefined) feltroEmCache = gerarFeltro([50, 72, 58], 5)
  return feltroEmCache
}

function gerarFeltro(base: readonly [number, number, number], semente: number): string | null {
  const lado = 192
  const tela = novaTela(lado, lado)
  const g = tela.getContext('2d')
  if (g === null) return null
  const imagem = g.createImageData(lado, lado)
  const r = sorteador(semente)
  const [br, bg, bb] = base
  for (let i = 0; i < lado * lado; i++) {
    const ruido = (r() - 0.5) * 16 + (r() < 0.04 ? (r() - 0.5) * 26 : 0)
    imagem.data[i * 4] = br + ruido
    imagem.data[i * 4 + 1] = bg + ruido
    imagem.data[i * 4 + 2] = bb + ruido * 0.8
    imagem.data[i * 4 + 3] = 255
  }
  g.putImageData(imagem, 0, 0)
  return `url("${tela.toDataURL('image/png')}")`
}
