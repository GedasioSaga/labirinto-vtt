/**
 * APOIO DO MAR BRAVO (22/12/2026, família "Tentáculos e mar bravo" do item 16 do goal): as cores da água, a tinta
 * transparente em camadas e a pincelada de espuma que o tentáculo, o redemoinho e a carga boiando dividem.
 *
 * A ESPUMA vista de cima é uma pincelada clara que engrossa, afina e some; nunca um risco de largura igual, que lê como
 * arame. Todas as de uma peça são pintadas de uma vez, de fundo transparente: quem está embaixo é a água do mapa.
 *
 * Nada aqui tem contorno. O que separa a coisa da água é o tom, a espuma encostada nela e os fios que repetem a volta.
 */
import { passoSuave, rgb, type Rgb } from '../../ruido'
import type { Caixa, Forma, Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import type { ContextoDoMovel } from './contexto'

export const VOLTA = Math.PI * 2
export const liso = (cor: Rgb): MaterialDaPeca => ({ classe: 'liso', rgb: cor })
export const limitar = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)

/** O mar, do fundo à espuma. `turva` é a água que cobre uma coisa rasa; `vulto`, a coisa funda vista por ela. */
export const MAR = {
  vulto: rgb('#1f4a5c'),
  turva: rgb('#40707e'),
  meio: rgb('#3f7f92'),
  claro: rgb('#8fc4c8'),
  fio: rgb('#cfe6ea'),
  espuma: rgb('#eaf2f0'),
} as const

// ---------- a tinta em camadas ----------

/** Põe `cor` por cima do que o ponto já tem, com a cobertura `a` de 0 a 1. `s` = [r, g, b, luz, emissão, alfa]. */
export function cobrir(s: Float32Array, cor: Rgb, a: number): void {
  if (a <= 0) return
  const total = a + s[5] * (1 - a)
  const k = a / total
  s[0] += (cor[0] - s[0]) * k
  s[1] += (cor[1] - s[1]) * k
  s[2] += (cor[2] - s[2]) * k
  s[5] = total
}

// ---------- a pincelada ----------

export interface Pincelada {
  readonly pontos: readonly Ponto[]
  /** A meia grossura e a força (0 a 1) no lugar mais cheio. */
  readonly meia: number
  readonly forca: number
  /** Em que fração dela a ponta de cada lado nasce e morre. */
  readonly nasce: number
  readonly morre: number
  readonly sem: number
}

/** O que sobra da grossura na ponta: em zero, a ponta sumia antes de afinar. */
const GROSSURA_DA_PONTA = 0.3
/** Quanto a pressão do pincel varia no meio da pincelada, e de quantos em quantos px. */
const PRESSAO = { grossura: 0.9, forca: 0.7, compasso: 0.05 } as const

function comprimentoDe(pontos: readonly Ponto[]): number {
  let soma = 0
  for (let i = 1; i < pontos.length; i += 1) soma += Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1])
  return soma
}

/** Um trecho reto de pincelada: de onde sai, quanto anda, 1 / comprimento², e a meia grossura e a força, com a variação. */
const POR_TRECHO = 9

function porTrechos(saida: number[], p: Pincelada): void {
  const total = comprimentoDe(p.pontos) || 1
  const ponta = (t: number): number => Math.min(passoSuave(0, p.nasce, t), passoSuave(0, p.morre, 1 - t))
  const pressao = (t: number, k: number): number => ruido(t * total * PRESSAO.compasso + p.sem * 7.31, p.sem * 3.7 + k)
  const meia = (t: number): number => p.meia * (GROSSURA_DA_PONTA + (1 - GROSSURA_DA_PONTA) * ponta(t)) * (1 + PRESSAO.grossura * pressao(t, 0))
  const forca = (t: number): number => Math.min(0.94, p.forca * ponta(t) * (1 + PRESSAO.forca * pressao(t, 9.5)))
  let andado = 0
  for (let i = 1; i < p.pontos.length; i += 1) {
    const [ax, ay] = p.pontos[i - 1]
    const [dx, dy] = [p.pontos[i][0] - ax, p.pontos[i][1] - ay]
    const t0 = andado / total
    andado += Math.hypot(dx, dy)
    const t1 = andado / total
    saida.push(ax, ay, dx, dy, 1 / (dx * dx + dy * dy || 1e-9), meia(t0), meia(t1) - meia(t0), forca(t0), forca(t1) - forca(t0))
  }
}

/** A tinta da ponta e do que é fraco, e a da crista. */
export interface TintaDaEspuma {
  readonly fraca: Rgb
  readonly crista: Rgb
  /** De 0 a 1: quanto ela brilha sozinha (a lava). */
  readonly acesa?: number
}
export const ESPUMA: TintaDaEspuma = { fraca: MAR.fio, crista: MAR.espuma }

/** A borda da crista e a do véu claro em volta dela, em pixels da imagem. */
const BORDA_DA_CRISTA = 1.2
const BORDA_DO_VEU = 5
const FORCA_DO_VEU = 0.34
/** Abaixo disto, em pixels da imagem, o fio sumiria no tamanho de mesa. */
const MEIA_MINIMA = 0.5
/** Até onde o véu chega além da pincelada (px), na menor escala do programa. */
const ALCANCE_DO_VEU = 3
/** O lado do quadrado em que a forma diz se há espuma, e a distância de mentira de quem está bem dentro ou bem fora. */
const LADO_DO_QUADRADO = 8
const LONGE = 9
/** A cobertura cheia nas grades, que guardam um byte por pixel: em número quebrado, só abri-las custava uma parte da peça. */
export const CHEIA = 255

// ---------- a grade de pixels da imagem ----------

/** A imagem vista de dentro da peça: a escala, a fase do meio do pixel, o canto e o tamanho em pixels. */
export interface GradeDaImagem {
  S: number
  faseX: number
  faseY: number
  coluna0: number
  linha0: number
  W: number
  H: number
}
export const gradeVazia = (): GradeDaImagem => ({ S: 0, faseX: 0, faseY: 0, coluna0: 0, linha0: 0, W: 0, H: 0 })

/** O quanto o meio do pixel pode fugir da grade antes de ela valer por outra imagem. */
const FUGA_DA_GRADE = 0.02

/** Acerta a grade da caixa `b` para a imagem em que (`x`, `y`) é o meio de um pixel. Devolve se a imagem é outra. */
export function acertarGrade(g: GradeDaImagem, b: Caixa, x: number, y: number, escala: number): boolean {
  const [px, py] = [x * escala, y * escala]
  const foge = (v: number): boolean => Math.abs(v - Math.round(v)) >= FUGA_DA_GRADE
  if (escala === g.S && !foge(px - g.faseX) && !foge(py - g.faseY)) return false
  g.S = escala
  g.faseX = px - Math.floor(px)
  g.faseY = py - Math.floor(py)
  g.coluna0 = Math.floor(b[0] * escala) - 1
  g.linha0 = Math.floor(b[1] * escala) - 1
  g.W = Math.ceil(b[2] * escala) + 2 - g.coluna0
  g.H = Math.ceil(b[3] * escala) + 2 - g.linha0
  return true
}
export const colunaNaGrade = (g: GradeDaImagem, x: number): number => Math.floor(x * g.S - g.faseX + 0.5) - g.coluna0
export const linhaNaGrade = (g: GradeDaImagem, y: number): number => Math.floor(y * g.S - g.faseY + 0.5) - g.linha0

/** O bloco de pixels da linha, em potência de dois: 16. */
const BLOCO = 4
const blocosPorLinha = (W: number): number => (W >> BLOCO) + 1

export interface Espuma {
  /** Só os quadrados por onde passa pincelada: o motor pula o resto. */
  readonly forma: Forma
  /** Pinta por cima do ponto a pincelada que passa por ele. */
  readonly pintar: (s: Float32Array, x: number, y: number, escala: number) => void
  /** O mesmo numa linha da imagem que começa em `x`: quatro bytes por pixel, a cor e a cobertura. */
  readonly pintarLinha: (linha: Uint8Array, x: number, y: number, escala: number) => void
}

/**
 * As pinceladas de uma peça, sem passar do `limite`. No primeiro ponto pedido elas são passadas todas para a grade de
 * pixels da imagem, e dali em diante cada ponto só lê: medir os trechos ponto a ponto custava, no redemoinho, mais que o
 * resto da peça inteira.
 */
export function tecerEspuma(pinceladas: readonly Pincelada[], limite: Caixa, tinta = ESPUMA, forca = 1): Espuma {
  const lista: number[] = []
  for (const p of pinceladas) porTrechos(lista, p)
  const T = Float64Array.from(lista)
  const folgaDe = (i: number): number => Math.max(T[i + 5], T[i + 5] + T[i + 6]) + ALCANCE_DO_VEU
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < T.length; i += POR_TRECHO) {
    const folga = folgaDe(i)
    x0 = Math.min(x0, T[i] - folga, T[i] + T[i + 2] - folga)
    y0 = Math.min(y0, T[i + 1] - folga, T[i + 1] + T[i + 3] - folga)
    x1 = Math.max(x1, T[i] + folga, T[i] + T[i + 2] + folga)
    y1 = Math.max(y1, T[i + 1] + folga, T[i + 1] + T[i + 3] + folga)
  }
  const b: Caixa = [Math.max(x0, limite[0]), Math.max(y0, limite[1]), Math.min(x1, limite[2]), Math.min(y1, limite[3])]
  const colunas = Math.max(1, Math.ceil((b[2] - b[0]) / LADO_DO_QUADRADO))
  const linhas = Math.max(1, Math.ceil((b[3] - b[1]) / LADO_DO_QUADRADO))
  const tem = new Uint8Array(colunas * linhas)
  const noQuadrado = (v: number, quantos: number): number => limitar(Math.floor(v / LADO_DO_QUADRADO), 0, quantos - 1)
  for (let i = 0; i < T.length; i += POR_TRECHO) {
    const folga = folgaDe(i)
    const [ax, ay, bx, by] = [T[i], T[i + 1], T[i] + T[i + 2], T[i + 1] + T[i + 3]]
    const [c0, c1] = [noQuadrado(Math.min(ax, bx) - folga - b[0], colunas), noQuadrado(Math.max(ax, bx) + folga - b[0], colunas)]
    const [l0, l1] = [noQuadrado(Math.min(ay, by) - folga - b[1], linhas), noQuadrado(Math.max(ay, by) + folga - b[1], linhas)]
    for (let l = l0; l <= l1; l += 1) tem.fill(1, l * colunas + c0, l * colunas + c1 + 1)
  }

  const g = gradeVazia()
  let naLinha = NaN
  let cristas = new Uint8Array(0)
  let veus = cristas
  /** Em quais blocos de 16 pixels de cada linha passa pincelada: a linha inteira pula os outros. */
  let blocos = cristas
  const passar = (): void => {
    const { S, faseX, faseY, coluna0, linha0, W, H } = g
    cristas = new Uint8Array(W * H)
    veus = new Uint8Array(W * H)
    const naLinhaDeBlocos = blocosPorLinha(W)
    blocos = new Uint8Array(naLinhaDeBlocos * H)
    for (let i = 0; i < T.length; i += POR_TRECHO) {
      const ax = T[i] * S - faseX - coluna0
      const ay = T[i + 1] * S - faseY - linha0
      const dx = T[i + 2] * S
      const dy = T[i + 3] * S
      const inv = T[i + 4] / (S * S)
      const ate = Math.max(MEIA_MINIMA, T[i + 5] * S, (T[i + 5] + T[i + 6]) * S) + BORDA_DO_VEU / 2
      const [l0, l1] = [Math.max(0, Math.ceil(Math.min(ay, ay + dy) - ate)), Math.min(H - 1, Math.floor(Math.max(ay, ay + dy) + ate))]
      const desce = dy < 0 ? -ate : ate
      for (let l = l0; l <= l1; l += 1) {
        const py = l - ay
        // Só o pedaço que esta linha corta: na diagonal, a caixa inteira do trecho tem o dobro de pixels.
        const de = dy === 0 ? 0 : limitar((py - desce) / dy, 0, 1) * dx
        const para = dy === 0 ? dx : limitar((py + desce) / dy, 0, 1) * dx
        const c0 = Math.max(0, Math.ceil(ax + Math.min(de, para) - ate))
        const c1 = Math.min(W - 1, Math.floor(ax + Math.max(de, para) + ate))
        for (let q = c0 >> BLOCO; q <= c1 >> BLOCO; q += 1) blocos[l * naLinhaDeBlocos + q] = 1
        for (let c = c0, o = l * W + c0; c <= c1; c += 1, o += 1) {
          const px = c - ax
          let h = (px * dx + py * dy) * inv
          h = h < 0 ? 0 : h > 1 ? 1 : h
          const ex = px - dx * h
          const ey = py - dy * h
          const longe = ex * ex + ey * ey
          const meia = Math.max((T[i + 5] + T[i + 6] * h) * S, MEIA_MINIMA)
          const fora = meia + BORDA_DO_VEU / 2
          if (longe >= fora * fora) continue
          const daBeira = meia - Math.sqrt(longe)
          const aqui = (T[i + 7] + T[i + 8] * h) * CHEIA
          const veu = Math.min(1, 0.5 + daBeira / BORDA_DO_VEU) * aqui
          if (veu > veus[o]) veus[o] = veu
          const crista = Math.min(1, 0.5 + daBeira / BORDA_DA_CRISTA) * aqui
          if (crista > cristas[o]) cristas[o] = crista
        }
      }
    }
  }

  /** Só o começo de cada linha confere a grade: dentro dela a escala e a fase não mudam. */
  const comecarLinha = (x: number, y: number, escala: number): void => {
    naLinha = y
    if (acertarGrade(g, b, x, y, escala)) passar()
  }
  /** O lugar na grade, ou -1 fora dela. */
  const lugarNaGrade = (x: number, y: number): number => {
    const [c, l] = [colunaNaGrade(g, x), linhaNaGrade(g, y)]
    return c < 0 || l < 0 || c >= g.W || l >= g.H ? -1 : l * g.W + c
  }

  const { fraca, crista: alta } = tinta
  const cor: [number, number, number] = [0, 0, 0]
  const tingir = (s: Float32Array, x: number, y: number, o: number): void => {
    const crista = cristas[o] / CHEIA
    // A tinta não cobre por igual: falha de leve, como pincel quase seco.
    const cheia = crista > 0 ? crista * (0.88 + 0.24 * ruido(x * 0.17 + 3.1, y * 0.17)) : 0
    const claro = passoSuave(0.25, 0.75, crista)
    for (let i = 0; i < 3; i += 1) cor[i] = fraca[i] + (alta[i] - fraca[i]) * claro
    cobrir(s, cor, (1 - (1 - cheia) * (1 - (veus[o] / CHEIA) * FORCA_DO_VEU)) * forca)
  }
  const ponto = new Float32Array(6)
  return {
    forma: {
      b,
      d(x, y) {
        const c = Math.floor((x - b[0]) / LADO_DO_QUADRADO)
        const l = Math.floor((y - b[1]) / LADO_DO_QUADRADO)
        return x < b[0] || y < b[1] || x > b[2] || y > b[3] || tem[Math.min(l, linhas - 1) * colunas + Math.min(c, colunas - 1)] === 0 ? LONGE : -LONGE
      },
    },
    pintar(s, x, y, escala) {
      if (y !== naLinha || escala !== g.S) comecarLinha(x, y, escala)
      const o = lugarNaGrade(x, y)
      if (o >= 0 && veus[o] > 0) tingir(s, x, y, o)
    },
    pintarLinha(linha, x, y, escala) {
      comecarLinha(x, y, escala)
      // A espuma pode começar depois do começo da linha.
      const inicio = Math.max(0, -colunaNaGrade(g, x))
      const de = lugarNaGrade(x + inicio / escala, y)
      if (de < 0) return
      const c0 = de % g.W
      const l = (de - c0) / g.W
      const c1 = Math.min(g.W, c0 + linha.length / 4 - inicio)
      for (let c = c0; c < c1; c += 1) {
        if (blocos[l * blocosPorLinha(g.W) + (c >> BLOCO)] === 0) {
          c |= (1 << BLOCO) - 1
          continue
        }
        const i = c - c0
        if (veus[de + i] === 0) continue
        const q = (inicio + i) * 4
        ponto[0] = linha[q]
        ponto[1] = linha[q + 1]
        ponto[2] = linha[q + 2]
        ponto[5] = linha[q + 3] / CHEIA
        tingir(ponto, x + (inicio + i) / escala, y, de + i)
        linha[q] = ponto[0] + 0.5
        linha[q + 1] = ponto[1] + 0.5
        linha[q + 2] = ponto[2] + 0.5
        linha[q + 3] = ponto[5] * CHEIA + 0.5
      }
    },
  }
}

/** Põe as pinceladas na cena, numa peça só, sem passar do `limite`. */
export function porEspuma(c: ContextoDoMovel, cena: Cena, pinceladas: readonly Pincelada[], limite: Caixa, sem: number, tinta = ESPUMA, forca = 1): void {
  if (pinceladas.length === 0) return
  const espuma = tecerEspuma(pinceladas, limite, tinta, forca)
  cena.partes.push(
    c.peca(espuma.forma, liso(tinta.fraca), {
      bisel: 0,
      contorno: 0,
      semente: sem,
      textura: (_u, _v, x, y, _p, s, escala) => {
        s[5] = 0
        s[4] = tinta.acesa ?? 0
        espuma.pintar(s, x, y, escala)
      },
    }),
  )
}

// ---------- as voltas ----------

/** Um arco de elipse que treme `treme` px, de `de` a `ate` radianos. */
export function arcoNaAgua(cx: number, cy: number, rx: number, ry: number, de: number, ate: number, treme: number, sem: number): Ponto[] {
  const passos = Math.max(4, Math.ceil((Math.abs(ate - de) * Math.max(rx, ry)) / 4))
  return Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const a = de + ((ate - de) * i) / passos
    const foge = treme * 2 * ruido(Math.cos(a) * 1.9 + sem * 1.7, Math.sin(a) * 1.9 + sem * 0.9)
    return [cx + Math.cos(a) * (rx + foge), cy + Math.sin(a) * (ry + foge)]
  })
}

/** O pedaço de uma volta, de `de` a `ate` (0 a 1 = a volta inteira). */
export type VoltaNaAgua = (de: number, ate: number) => Ponto[]

const RAIOS_DA_VOLTA = 120
/** Metades do intervalo ao procurar a beira: 11 deixam o erro abaixo de 0,03 px. */
const METADES = 11

/**
 * A volta a `longe` px da beira da `forma` vista de (`cx`, `cy`), que tem de ver a forma inteira. Quanto mais longe, mais
 * redonda, como a onda de verdade: `amacia` = quantos vizinhos de cada lado entram na média.
 */
export function voltaDe(forma: Forma, cx: number, cy: number, longe: number, amacia: number): VoltaNaAgua {
  const [x0, y0, x1, y1] = forma.b
  const alcance = Math.hypot(Math.max(cx - x0, x1 - cx), Math.max(cy - y0, y1 - cy)) + longe + 4
  const crus = Array.from({ length: RAIOS_DA_VOLTA }, (_, i): number => {
    const a = (i / RAIOS_DA_VOLTA) * VOLTA
    let [dentro, fora] = [0, alcance]
    for (let k = 0; k < METADES; k += 1) {
      const meio = (dentro + fora) / 2
      if (forma.d(cx + Math.cos(a) * meio, cy + Math.sin(a) * meio) < longe) dentro = meio
      else fora = meio
    }
    return fora
  })
  const raios = crus.map((_, i) => {
    let soma = 0
    for (let k = -amacia; k <= amacia; k += 1) soma += crus[(i + k + RAIOS_DA_VOLTA) % RAIOS_DA_VOLTA]
    return soma / (2 * amacia + 1)
  })
  const em = (t: number): Ponto => {
    const f = (t - Math.floor(t)) * RAIOS_DA_VOLTA
    const i = Math.floor(f) % RAIOS_DA_VOLTA
    const r = raios[i] + (raios[(i + 1) % RAIOS_DA_VOLTA] - raios[i]) * (f - Math.floor(f))
    return [cx + Math.cos(t * VOLTA) * r, cy + Math.sin(t * VOLTA) * r]
  }
  return (de, ate) => {
    const passos = Math.max(3, Math.ceil(Math.abs(ate - de) * 44))
    return Array.from({ length: passos + 1 }, (_, i) => em(de + ((ate - de) * i) / passos))
  }
}
