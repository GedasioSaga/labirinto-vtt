import { css, misturar, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { ateAElipse, contornos, fita, fundir, lerCampo, LUZ_X, LUZ_Y, ondular, pintarLuas, sorteio, tracar, type Campo, type Grade, type Ponto } from './_beiraMole'

/**
 * Poça roxa: resíduo químico parado no piso, raso e fosco. É prima da poça de
 * esgoto, mas de outro líquido: a de esgoto é água de bueiro, de beira em
 * lóbulos, brilho reto e espuma de escória; esta é grossa, espalha conforme a
 * chapa deixa, com veios de óleo boiando no meio e gotas adiante da ponta. Não
 * tem contorno: a beira mancha o piso e some nele, e a espessura vem de uma lua
 * clara do lado da luz e outra escura do lado de lá. Um reflexo só, rosado, em
 * vírgula, e umas bolhas juntas num canto.
 *
 * Fica rente ao chão: sem sombra.
 */

const SOMBRA: Rgb = [26, 17, 32]
const BEIRA: Rgb = [45, 26, 59]
const FUNDO: Rgb = [70, 45, 89]
const MIOLO: Rgb = [91, 58, 114]
const PELICULA: Rgb = [118, 92, 133]
const LABIO: Rgb = [158, 134, 170]
const REFLEXO: Rgb = [167, 119, 127]
const BRILHO_DA_BOLHA: Rgb = [206, 180, 190]

/** O quanto a poça achata: o piso é visto de cima, um pouco de lado. */
const ACHATA = 0.62
/** A caixa em que a poça inteira cabe, com as gotas: o resto do quadro é respiro. */
const CAIXA = { x0: -0.58, y0: -0.37, x1: 0.58, y1: 0.21 }
const MEIO_Y = (CAIXA.y0 + CAIXA.y1) / 2
const PASSO_DA_GRADE = 0.025
/** O quanto do piso aparece através do líquido: a poça é rasa. */
const PISO_QUE_APARECE = 0.17

/** Um pingo redondo no piso (a elipse dele já sai achatada). */
interface Pingo {
  readonly x: number
  readonly y: number
  readonly r: number
}

interface Poca {
  readonly corpo: readonly Pingo[]
  readonly gotas: readonly Pingo[]
  /** O seco no meio de algumas poças: o líquido dá a volta num calombo do piso. */
  readonly seco: Pingo | null
}

/** Centra o corpo na caixa e o encolhe se não couber: o mapa põe a poça pelo meio dela. */
function caber(p: Poca): Poca {
  const todos = [...p.corpo, ...p.gotas]
  const x0 = Math.min(...todos.map((b) => b.x - b.r))
  const x1 = Math.max(...todos.map((b) => b.x + b.r))
  const y0 = Math.min(...todos.map((b) => b.y - b.r))
  const y1 = Math.max(...todos.map((b) => b.y + b.r))
  const k = Math.min(1, (CAIXA.x1 - CAIXA.x0) / (x1 - x0), (CAIXA.y1 - CAIXA.y0) / ((y1 - y0) * ACHATA))
  const por = (b: Pingo): Pingo => ({ x: (CAIXA.x0 + CAIXA.x1) / 2 + (b.x - (x0 + x1) / 2) * k, y: (CAIXA.y0 + CAIXA.y1) / 2 + (b.y - (y0 + y1) / 2) * k * ACHATA, r: b.r * k })
  return { corpo: p.corpo.map(por), gotas: p.gotas.map(por), seco: p.seco === null ? null : por(p.seco) }
}

/**
 * A poça: três ou quatro pingos largos, bem dentro um do outro, espalhados no
 * rumo do giro, e de 1 a 3 gotas adiante da ponta. Quem faz a beira é a
 * ondulação do campo, não os pingos: pingo à vista vira cabeça e pata de bicho.
 */
function montarPoca(giro: number, s: number): Poca {
  const c = Math.cos(giro)
  const sn = Math.sin(giro)
  const torto = sorteio(s, 2) < 0.5 ? -1 : 1
  const em = (ao: number, lado: number, r: number): Pingo => ({ x: c * ao - sn * lado * torto, y: sn * ao + c * lado * torto, r })
  const corpo = [
    em(0, 0, 0.22 + sorteio(s, 3) * 0.05),
    em(0.24 + sorteio(s, 4) * 0.1, 0.04 + sorteio(s, 5) * 0.11, 0.15 + sorteio(s, 6) * 0.05),
    em(-0.2 - sorteio(s, 7) * 0.12, -0.03 - sorteio(s, 8) * 0.13, 0.12 + sorteio(s, 9) * 0.07),
  ]
  if (sorteio(s, 10) > 0.4) corpo.push(em(0.02 - sorteio(s, 11) * 0.12, 0.21 + sorteio(s, 12) * 0.07, 0.1 + sorteio(s, 13) * 0.04))
  const gotas: Pingo[] = []
  const quantas = 1 + Math.floor(sorteio(s, 15) * 2.99)
  for (let k = 0; k < quantas; k += 1) {
    const ponta = k === 2 ? corpo[2] : corpo[1]
    const rumo = giro + (k === 2 ? Math.PI : 0) + (sorteio(s, 17 + k) - 0.5) * 1.9
    const r = [0.04, 0.024, 0.031][k]
    const longe = ponta.r + r + 0.06 + k * 0.035
    gotas.push({ x: ponta.x + Math.cos(rumo) * longe, y: ponta.y + Math.sin(rumo) * longe, r })
  }
  const seco = sorteio(s, 24) > 0.55 ? em(0.1 + sorteio(s, 25) * 0.1, -0.05 - sorteio(s, 27) * 0.06, 0.07 + sorteio(s, 26) * 0.025) : null
  return caber({ corpo, gotas, seco })
}

/** A distância até a beira da poça toda. A sujeira e o caimento do piso entortam a beira: ondas largas, médias e miúdas. */
function campoDaPoca(p: Poca, s: number): Campo {
  return (x, y) => {
    let d = Infinity
    for (const b of p.corpo) d = fundir(d, ateAElipse(x, y, b.x, b.y, b.r, b.r * ACHATA), 0.13)
    if (p.seco !== null) d = -fundir(-d, ateAElipse(x, y, p.seco.x, p.seco.y, p.seco.r * 1.3, p.seco.r * 0.8), 0.05)
    return d + ondular(x * 3.4, y * 5.2, s + 3) * 0.055 + ondular(x * 8, y * 12, s + 4) * 0.033 + ondular(x * 18, y * 26, s + 5) * 0.008
  }
}

/** A película oleosa: veios largos que boiam no meio e nunca chegam à beira. */
function campoDaPelicula(poca: Campo, giro: number, s: number): Campo {
  const c = Math.cos(giro)
  const sn = Math.sin(giro)
  return (x, y) => {
    const d = poca(x, y) + 0.03
    if (d > 0.02) return d
    const ao = x * c + (y / ACHATA) * sn
    const lado = (y / ACHATA) * c - x * sn
    const torce = ondular(ao * 3.2, lado * 4.6, s + 7)
    return Math.max(d, ondular(ao * 3 + torce * 0.9, lado * 8.5 + torce * 1.6, s + 8) * 0.06 + 0.008)
  }
}

/**
 * O trecho da linha que olha para a luz, do tamanho de uma vírgula: é onde o
 * céu aparece no líquido.
 */
function trechoNaLuz(linha: readonly Ponto[], comprimento: number): Ponto[] {
  let melhor = 0
  let nota = -Infinity
  linha.forEach((p, k) => {
    const n = -(p.x * LUZ_X + p.y * LUZ_Y)
    if (n > nota) [melhor, nota] = [k, n]
  })
  const trecho: Ponto[] = [linha[melhor]]
  let andou = 0
  for (let k = 1; k < linha.length && andou < comprimento; k += 1) {
    const p = linha[(melhor + k) % linha.length]
    const q = trecho[trecho.length - 1]
    andou += Math.hypot(p.x - q.x, p.y - q.y)
    trecho.push(p)
  }
  return trecho
}

/** A vírgula: cabeça grossa na saída, cauda que afina até sumir. */
function meiaDaVirgula(t: number): number {
  return 0.027 * Math.sqrt(Math.min(1, t * 4 + 0.05)) * (1 - t) ** 0.8
}

/** Uma gota solta: um pingo raso, com a beira escura e a luz num risco. */
function gota(g: CanvasRenderingContext2D, b: Pingo): void {
  const oval = (dx: number, dy: number, k: number): void => {
    g.beginPath()
    g.ellipse(b.x + b.r * dx, b.y + b.r * dy, b.r * k, b.r * k * 0.74, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = css(SOMBRA, 0.3)
  oval(0.1, 0.14, 1.3)
  g.fillStyle = css(BEIRA, 0.9)
  oval(0, 0, 1)
  g.fillStyle = css(MIOLO, 0.9)
  oval(0.02, 0.02, 0.72)
  g.fillStyle = css(LABIO, 0.5)
  oval(-0.3, -0.26, 0.26)
}

/** Uma bolha: película fina, quase da cor do líquido, com a luz num ponto e a base escura. */
function bolha(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const redonda = (dx: number, dy: number, rx: number, ry: number): void => {
    g.beginPath()
    g.ellipse(x + dx, y + dy, rx, ry, 0, 0, Math.PI * 2)
    g.fill()
  }
  g.fillStyle = css(BEIRA, 0.8)
  redonda(r * 0.1, r * 0.14, r * 1.14, r)
  g.fillStyle = css(PELICULA, 0.8)
  redonda(-r * 0.04, -r * 0.05, r * 0.88, r * 0.74)
  g.fillStyle = css(FUNDO)
  redonda(r * 0.1, r * 0.1, r * 0.72, r * 0.6)
  g.fillStyle = css(BRILHO_DA_BOLHA, 0.75)
  redonda(-r * 0.38, -r * 0.36, r * 0.24, r * 0.16)
}

/** As bolhas de um ninho: a distância e o rumo a partir da maior, e o raio. Nunca duas iguais lado a lado (viram olhos). */
const NINHO: readonly (readonly [longe: number, rumo: number, r: number])[] = [
  [0, 0, 0.022],
  [0.037, 0.4, 0.011],
  [0.066, 2.2, 0.015],
  [0.06, 3.1, 0.008],
]

/** Um ponto bem dentro da poça, na metade de baixo, à direita: entre os fundos, o sorteado. */
function acharFundo(grade: Grade, sorte: number): Ponto {
  const fundos: Ponto[] = []
  for (let k = 0; k < grade.valores.length; k += 1) {
    const x = grade.x0 + (k % grade.colunas) * grade.passo
    const y = grade.y0 + Math.floor(k / grade.colunas) * grade.passo
    if (grade.valores[k] < -0.06 && x * LUZ_X + (y - MEIO_Y) * LUZ_Y > 0.02) fundos.push({ x, y })
  }
  return fundos[Math.floor(sorte * fundos.length)] ?? { x: 0.05, y: MEIO_Y + 0.04 }
}

/** Da mancha no piso ao miolo: quanto para dentro da beira, a cor e a força. */
const CAMADAS: readonly (readonly [nivel: number, cor: Rgb, alfa: number])[] = [
  [0.026, SOMBRA, 0.16],
  [0.011, SOMBRA, 0.3],
  [0, BEIRA, 0.62],
  [-0.011, misturar(BEIRA, MIOLO, 0.3), 0.6],
  [-0.022, misturar(BEIRA, MIOLO, 0.65), 0.65],
  [-0.036, MIOLO, 0.85],
]

function pintar(g: CanvasRenderingContext2D, grade: Grade, pelicula: Grade, p: Poca, s: number): void {
  for (const [nivel, cor, alfa] of CAMADAS) {
    g.fillStyle = css(cor, alfa)
    tracar(g, contornos(grade, nivel))
    g.fill()
  }
  for (const nivel of [0, -0.014, -0.028]) {
    g.fillStyle = css(PELICULA, 0.2)
    tracar(g, contornos(pelicula, nivel))
    g.fill()
  }
  // A espessura, pequena: escura do lado de lá, clara e fina do lado da luz.
  pintarLuas(g, contornos(grade, -0.01), [
    { dx: -LUZ_X * 0.02, dy: -LUZ_Y * 0.02, cor: css(SOMBRA, 0.26) },
    { dx: LUZ_X * 0.008, dy: LUZ_Y * 0.008, cor: css(LABIO, 0.42) },
  ])
  // As bolhas se juntam num canto do miolo, longe do reflexo.
  const ninho = acharFundo(grade, sorteio(s, 30))
  const quantas = 2 + Math.floor(sorteio(s, 31) * 2.99)
  const vira = sorteio(s, 32) * 6.28
  for (const [longe, rumo, r] of NINHO.slice(0, quantas)) bolha(g, ninho.x + Math.cos(vira + rumo) * longe, ninho.y + Math.sin(vira + rumo) * longe * 0.7, r)
  for (const b of p.gotas) gota(g, b)
  // O piso aparece por baixo: o líquido é raso.
  g.globalCompositeOperation = 'destination-out'
  g.fillStyle = css(SOMBRA, PISO_QUE_APARECE)
  g.fillRect(-0.75, -0.6, 1.5, 0.9)
  g.globalCompositeOperation = 'source-over'
  // O reflexo do céu: uma vírgula só, que acompanha a beira do lado da luz.
  const funda = contornos(grade, -0.05).sort((a, b) => b.length - a.length)[0]
  if (funda !== undefined) {
    g.fillStyle = css(REFLEXO, 0.35)
    tracar(g, [fita(trechoNaLuz(funda, 0.28), meiaDaVirgula)])
    g.fill()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const p = montarPoca(giro, semente)
  const campo = campoDaPoca(p, semente)
  const ler = (c: Campo): Grade => lerCampo(c, -0.73, -0.55, 0.73, 0.3, PASSO_DA_GRADE)
  pintar(g, ler(campo), ler(campoDaPelicula(campo, giro, semente)), p, semente)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'poca-roxa',
  nome: 'Poça roxa',
  tamanho: 18,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [SOMBRA, BEIRA, FUNDO, MIOLO, PELICULA, LABIO, REFLEXO, BRILHO_DA_BOLHA]
