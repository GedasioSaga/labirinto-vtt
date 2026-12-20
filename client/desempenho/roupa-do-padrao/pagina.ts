// A PÁGINA DA MEDIDA DA ROUPA DO PADRÃO (Cidade viva, parte 6, fatia e, 20/12/2026). O vite de desenvolvimento serve
// este módulo; quem abre a página e lê os números é `medir.mjs`, ao lado. Duas coisas:
// - `medir`: 80 bonecos da gente de fundo andando pela camada de verdade (`pixi/gente/camadaDaGente.ts`, o mesmo
//   atlas do mestre e da jogadora), a gente mudando a cada 400 ms como o mestre manda, com um degrau de zoom no meio
//   (o atlas do tamanho novo é pintado). Devolve o intervalo entre quadros, o trabalho de cada quadro (a sonda
//   `lab-quadro`), as tarefas longas e o primeiro `mostrar` (o atlas frio).
// - `folha`: a folha de contato dos padrões (sem zona, rico, médio, pobre), grande e no tamanho do mapa.
import { Application, Container } from 'pixi.js'
import { aparenciaNoFio } from '../../src/lib/vida/gente/aparencia'
import { criarCamadaDaGente, type PessoaNoDesenho } from '../../src/pixi/gente/camadaDaGente'
import { desenharBoneco } from '../../src/pixi/gente/desenhoDoBoneco'
import { ligarSondaDoQuadro, MEDIDA_DO_QUADRO } from '../../src/pixi/sondaDoQuadro'
import { PADROES_DA_ZONA, type PadraoDaZona } from '../../src/types/mapa/epoca'

const G = 64
const QUANTOS = 80
const TIQUE_DA_GENTE_MS = 400
/** Casas por segundo do passeio (o figurante do R0.3 anda perto disto). */
const VELOCIDADE_CASAS = 1.1
const TELA = { largura: 1920, altura: 1080 }

export interface PedidoDaMedida {
  comPadrao: boolean
  segundos: number
  casaPx: number
  zoomNoMeioPx: number
  semente: number
}

export interface Medida {
  quadros: number
  intervaloP50: number
  intervaloP95: number
  intervaloMax: number
  trabalhoP50: number
  trabalhoP95: number
  trabalhoMax: number
  longas: number
  longaMax: number
  primeiroMostrarMs: number
  mostrarP95: number
  quadroMaxDepoisDoZoom: number
  bonecosNaTela: number
}

/** O sorteio com semente (mulberry32): a mesma semente, o mesmo passeio. */
function sorteio(semente: number): () => number {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function percentil(valores: readonly number[], p: number): number {
  if (valores.length === 0) return 0
  const ordem = [...valores].sort((a, b) => a - b)
  return ordem[Math.min(ordem.length - 1, Math.floor(p * ordem.length))] ?? 0
}

const arredondar = (n: number): number => Math.round(n * 100) / 100

interface Andante {
  id: number
  x: number
  y: number
  alvoX: number
  alvoY: number
  aparencia: number
}

async function medir(pedido: PedidoDaMedida): Promise<Medida> {
  const app = new Application()
  await app.init({ preference: ['webgl'], width: TELA.largura, height: TELA.altura, backgroundColor: 0x1f1d1a, resolution: 1, antialias: true })
  document.body.appendChild(app.canvas)
  ligarSondaDoQuadro(app)
  const mundo = new Container()
  mundo.scale.set(pedido.casaPx / G)
  app.stage.addChild(mundo)
  const camada = criarCamadaDaGente({ ticker: app.ticker, reducedMotion: () => false })
  mundo.addChild(camada.container)

  const sorte = sorteio(pedido.semente)
  const largura = (TELA.largura / pedido.zoomNoMeioPx) * G
  const altura = (TELA.altura / pedido.zoomNoMeioPx) * G
  const pontoLivre = (): [number, number] => [G + sorte() * (largura - 2 * G), G + sorte() * (altura - 2 * G)]
  const gente: Andante[] = Array.from({ length: QUANTOS }, (_, id) => {
    const [x, y] = pontoLivre()
    const [alvoX, alvoY] = pontoLivre()
    const padrao: PadraoDaZona | undefined = pedido.comPadrao ? PADROES_DA_ZONA[id % PADROES_DA_ZONA.length] : undefined
    const desenho = padrao === undefined ? { lugar: 'cidade' as const, forcaDoBalanco: 1 } : { lugar: 'cidade' as const, forcaDoBalanco: 1, padrao }
    return { id, x, y, alvoX, alvoY, aparencia: aparenciaNoFio((id * 7) % 40, desenho) }
  })
  const passoPx = VELOCIDADE_CASAS * G * (TIQUE_DA_GENTE_MS / 1000)
  const andar = (): void => {
    for (const p of gente) {
      const dx = p.alvoX - p.x
      const dy = p.alvoY - p.y
      const d = Math.hypot(dx, dy)
      if (d <= passoPx) {
        p.x = p.alvoX
        p.y = p.alvoY
        ;[p.alvoX, p.alvoY] = pontoLivre()
      } else {
        p.x += (dx / d) * passoPx
        p.y += (dy / d) * passoPx
      }
    }
  }
  const vida = (): { gente: PessoaNoDesenho[]; cones: []; marcas: []; ondas: [] } => ({
    gente: gente.map((p) => ({ id: p.id, x: p.x, y: p.y, aparencia: p.aparencia })),
    cones: [],
    marcas: [],
    ondas: [],
  })

  const comeco = performance.now()
  camada.mostrar(vida(), G)
  const primeiroMostrarMs = performance.now() - comeco

  // Um segundo para assentar (o primeiro quadro sobe as texturas); a medida começa depois.
  await new Promise((pronto) => setTimeout(pronto, 1000))
  const intervalos: number[] = []
  const trabalhos: number[] = []
  const longas: number[] = []
  const quadrosDepoisDoZoom: number[] = []
  const observaQuadro = new PerformanceObserver((lista) => {
    for (const m of lista.getEntriesByName(MEDIDA_DO_QUADRO)) trabalhos.push(m.duration)
  })
  observaQuadro.observe({ type: 'measure' })
  const observaLongas = new PerformanceObserver((lista) => {
    for (const t of lista.getEntries()) longas.push(t.duration)
  })
  observaLongas.observe({ type: 'longtask' })
  const tique = setInterval(() => {
    andar()
    camada.mostrar(vida(), G)
  }, TIQUE_DA_GENTE_MS)

  const fim = performance.now() + pedido.segundos * 1000
  const meio = performance.now() + (pedido.segundos * 1000) / 2
  let zoomTrocado = false
  let ultimo = performance.now()
  await new Promise<void>((pronto) => {
    const quadro = (agora: number): void => {
      const dt = agora - ultimo
      ultimo = agora
      intervalos.push(dt)
      if (zoomTrocado && quadrosDepoisDoZoom.length < 60) quadrosDepoisDoZoom.push(dt)
      if (!zoomTrocado && agora >= meio) {
        mundo.scale.set(pedido.zoomNoMeioPx / G)
        zoomTrocado = true
      }
      if (agora >= fim) pronto()
      else requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
  clearInterval(tique)
  observaQuadro.disconnect()
  observaLongas.disconnect()
  const medida: Medida = {
    quadros: intervalos.length,
    intervaloP50: arredondar(percentil(intervalos, 0.5)),
    intervaloP95: arredondar(percentil(intervalos, 0.95)),
    intervaloMax: arredondar(Math.max(0, ...intervalos)),
    trabalhoP50: arredondar(percentil(trabalhos, 0.5)),
    trabalhoP95: arredondar(percentil(trabalhos, 0.95)),
    trabalhoMax: arredondar(Math.max(0, ...trabalhos)),
    longas: longas.length,
    longaMax: arredondar(Math.max(0, ...longas)),
    primeiroMostrarMs: arredondar(primeiroMostrarMs),
    mostrarP95: arredondar(percentil(camada.mostrarMs.slice(1), 0.95)),
    quadroMaxDepoisDoZoom: arredondar(Math.max(0, ...quadrosDepoisDoZoom)),
    bonecosNaTela: camada.quantas,
  }
  camada.destruir()
  app.destroy(true)
  return medida
}

// ---------------------------------------------------------------- a folha de contato

const LINHAS: readonly { rotulo: string; padrao: PadraoDaZona | undefined }[] = [
  { rotulo: 'sem zona', padrao: undefined },
  ...PADROES_DA_ZONA.map((padrao) => ({ rotulo: padrao === 'medio' ? 'médio' : padrao, padrao })),
]
const CARAS_DA_FOLHA = [0, 9, 18] as const
const CELULA = 160
const BONECO_GRANDE_PX = 112
const BONECO_NO_MAPA_PX = 20
const AMPLIA_NO_MAPA = 3
const FUNDO = '#3a352d'
const TINTA = '#e9e1d0'

/** Um boneco de `px` px numa tela à parte (o carimbo do atlas), para ampliar por vizinho mais próximo. */
function carimbo(cara: number, padrao: PadraoDaZona | undefined, px: number): HTMLCanvasElement {
  const tela = document.createElement('canvas')
  tela.width = px
  tela.height = px
  const q = tela.getContext('2d')
  if (q === null) return tela
  const escala = px / 0.9
  q.scale(escala, escala)
  q.translate(0.45, 0.47)
  desenharBoneco(q, 'cidade', cara, true, padrao)
  return tela
}

/** O rótulo de duas linhas embaixo de cada quadro: o padrão em cima, o quadro embaixo. */
function rotular(q: CanvasRenderingContext2D, padrao: string, quadro: string, x: number, y: number): void {
  q.fillStyle = TINTA
  q.font = "700 13px 'Segoe UI', system-ui, sans-serif"
  q.fillText(padrao, x, y)
  q.font = "400 12px 'Segoe UI', system-ui, sans-serif"
  q.fillText(quadro, x, y + 16)
}

function folha(): string {
  const colunas = CARAS_DA_FOLHA.length + 1
  const tela = document.createElement('canvas')
  tela.width = colunas * CELULA
  tela.height = LINHAS.length * CELULA
  const q = tela.getContext('2d')
  if (q === null) return ''
  q.fillStyle = FUNDO
  q.fillRect(0, 0, tela.width, tela.height)
  q.imageSmoothingEnabled = false
  q.textAlign = 'center'
  LINHAS.forEach((linha, l) => {
    CARAS_DA_FOLHA.forEach((cara, c) => {
      const x = c * CELULA
      const y = l * CELULA
      q.drawImage(carimbo(cara, linha.padrao, BONECO_GRANDE_PX), x + (CELULA - BONECO_GRANDE_PX) / 2, y + 4)
      rotular(q, linha.rotulo, `cara ${cara}`, x + CELULA / 2, y + CELULA - 26)
    })
    // A última coluna: 8 caras no tamanho do mapa (20 px), ampliadas 3x por vizinho mais próximo. As caras saltam de
    // 7 em 7, como as do fio (um sorteio), e passam por todas as cores da paleta.
    const x = CARAS_DA_FOLHA.length * CELULA
    const y = l * CELULA
    const passo = BONECO_NO_MAPA_PX * AMPLIA_NO_MAPA * 0.75
    for (let i = 0; i < 8; i += 1) {
      const px = x + 12 + (i % 3) * passo
      const py = y + 2 + Math.floor(i / 3) * passo * 0.68
      q.drawImage(carimbo((i * 7) % 40, linha.padrao, BONECO_NO_MAPA_PX), px, py, BONECO_NO_MAPA_PX * AMPLIA_NO_MAPA, BONECO_NO_MAPA_PX * AMPLIA_NO_MAPA)
    }
    rotular(q, linha.rotulo, 'no mapa (20 px, 3x)', x + CELULA / 2, y + CELULA - 26)
  })
  return tela.toDataURL('image/png')
}

declare global {
  interface Window {
    __roupa?: { medir: (pedido: PedidoDaMedida) => Promise<Medida>; folha: () => string }
  }
}

window.__roupa = { medir, folha }
