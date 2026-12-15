import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteio, type Ponto } from './_beiraMole'

/**
 * Cartuchos espalhados: de nove a catorze cápsulas de latão já deflagradas,
 * caídas no chão perto dos canhões, cada uma rolada para um lado. Duas ou três
 * são as grandes, de boca reta (as do canhão); as outras, menores, afinam num
 * gargalo. Duas estão amassadas (um dente num lado, a boca achatada) e uma das
 * grandes leva uma tarja vinho perto do culote.
 *
 * Cada cápsula é um cilindro deitado, visto de cima e um pouco de frente: a
 * ponta virada para quem olha mostra a cara (a boca, um buraco quase preto com
 * aro claro, ou o culote, com a espoleta no meio), e a de trás só fecha a
 * silhueta. O latão leva a faixa escura do lado contrário à luz, a faixa clara
 * e o fio de brilho do lado dela, a fuligem da pólvora na boca e o anel do
 * culote. As cápsulas não se cobrem: por isso cada camada vai num caminho só
 * para todas, e o desenho custa pouco.
 *
 * Deitada no chão: a sombra é a 'deitada' (a 'baixa' projeta pela altura na
 * tela e soltaria do chão as cápsulas do alto do punhado). O giro gira o
 * punhado e o rumo de cada cápsula; a luz não gira.
 */

/** O latão: o novo, o velho e o gasto (os três tons do corpo). */
const LATAO: Rgb = [156, 128, 68]
const LATAO_VELHO: Rgb = [136, 110, 61]
const LATAO_GASTO: Rgb = [118, 95, 55]
const TONS: readonly Rgb[] = [LATAO, LATAO_VELHO, LATAO_GASTO]
/** A faixa do lado contrário à luz, a faixa clara, o fio de brilho e o contorno (o latão escurecido). */
const LATAO_ESCURO: Rgb = [92, 72, 41]
const LATAO_CLARO: Rgb = [182, 154, 94]
const BRILHO: Rgb = [226, 207, 152]
const CONTORNO: Rgb = [78, 60, 35]
/** A fuligem da pólvora na boca, a tarja vinho, o buraco da boca e a espoleta de cobre. */
const FULIGEM: Rgb = [56, 46, 39]
const TARJA: Rgb = [109, 51, 55]
const BOCA: Rgb = [34, 27, 26]
const ESPOLETA: Rgb = [128, 90, 64]
/** O chão que escurece rente a cada cápsula. */
const RENTE: Rgb = [24, 19, 22]

/** O chão visto de cima e um pouco de frente (o mesmo das pedras e das poças). */
const ACHATA = 0.6
/** Quanto a cara de uma ponta se abre quando ela aponta para quem olha. */
const ABRE_A_PONTA = 0.8
/** O meio do punhado, na tela: um pouco acima do ponto posto no mapa. */
const MEIO_Y = -0.2
const RAIO_DO_PUNHADO = 0.44
const ANGULO_DE_OURO = 2.39996
/**
 * O comprido das cápsulas no chão, em unidades. No mapa, 1 unidade vale de
 * 0,56 a 0,92 casa (0,73 no meio): de 0,12 a 0,29 casa no tamanho do meio.
 */
const MENOR = 0.16
const MEDIO = 0.27
const MAIOR = 0.4
/** O raio sobre o comprido: a do canhão é mais esguia que a de gargalo. */
const RAIO_DA_GRANDE = 0.13
const RAIO_DA_PEQUENA = 0.15
/** O vão mínimo entre duas cápsulas, para o contorno e o escuro rente não caírem no vizinho. */
const FOLGA = 0.016
/** O que o desenho pode usar da tela: a sombra deitada desce 0,08, e o quadro dela começa em -0,6. */
const LIMITE = { x0: -0.71, x1: 0.71, y0: -0.66, y1: 0.25 } as const
const MINIMO = 9
/** Onde o gargalo começa e acaba, na fração do comprido, e quanto ele afina. */
const OMBRO = 0.66
const PESCOCO = 0.8
const AFINA = 0.4

interface Cartucho {
  readonly x: number
  readonly y: number
  /** O comprido e o raio, em unidades; o rumo no chão, do culote para a boca. */
  readonly comprido: number
  readonly raio: number
  readonly rumo: number
  readonly grande: boolean
  readonly tom: number
  /** O lado do amassado (+1 ou -1, o lado de `lado` na tela); 0 = inteira. */
  readonly dente: number
  readonly tarja: boolean
}

/** O cartucho na tela: as duas pontas, o eixo, a perpendicular e de que lado vem a luz. */
interface NaTela {
  readonly c: Cartucho
  readonly culote: Ponto
  readonly eixo: Ponto
  readonly lado: Ponto
  readonly comprido: number
  /** A meia-largura da elipse das pontas, em raios: 0 de lado, 0,8 apontando para quem olha. */
  readonly abre: number
  readonly bocaNaFrente: boolean
  /** +1 se a luz vem do lado de `lado`, -1 se do outro; `deTraves`: 0 com a luz ao longo, 1 com ela de través. */
  readonly ladoDaLuz: number
  readonly deTraves: number
}

function naTela(c: Cartucho): NaTela {
  const dx = Math.cos(c.rumo)
  const dy = Math.sin(c.rumo) * ACHATA
  const n = Math.hypot(dx, dy)
  const eixo = { x: dx / n, y: dy / n }
  const lado = { x: -eixo.y, y: eixo.x }
  const comprido = c.comprido * n
  const daLuz = -lado.x * LUZ_X - lado.y * LUZ_Y
  return {
    c,
    culote: { x: c.x - (eixo.x * comprido) / 2, y: c.y - (eixo.y * comprido) / 2 },
    eixo,
    lado,
    comprido,
    abre: Math.max(0.12, ABRE_A_PONTA * Math.abs(Math.sin(c.rumo))),
    bocaNaFrente: Math.sin(c.rumo) > 0,
    ladoDaLuz: daLuz >= 0 ? 1 : -1,
    deTraves: Math.abs(daLuz),
  }
}

/** O ponto a `d` do culote ao longo do eixo e `w` para o lado (em unidades). */
function em(t: NaTela, d: number, w: number): Ponto {
  return { x: t.culote.x + t.eixo.x * d + t.lado.x * w, y: t.culote.y + t.eixo.y * d + t.lado.y * w }
}

/** O raio do corpo na fração `f` do comprido: a grande afina um nada para a boca; a pequena tem ombro e gargalo. */
function raioEm(t: NaTela, f: number): number {
  const r = t.c.raio
  if (t.c.grande) return r * (1 - 0.07 * f)
  if (f <= OMBRO) return r
  if (f >= PESCOCO) return r * (1 - AFINA)
  return r * (1 - (AFINA * (f - OMBRO)) / (PESCOCO - OMBRO))
}

/** Quanto do raio o amassado tira na fração `f`: uma cova macia no meio do corpo. */
function denteEm(f: number): number {
  const k = Math.max(0, 1 - Math.abs(f - 0.42) / 0.2)
  return 0.38 * k * k * (3 - 2 * k)
}

const FRACOES_DA_GRANDE = [0, 0.22, 0.32, 0.42, 0.52, 0.62, 1]
const FRACOES_DA_PEQUENA = [0, 0.22, 0.32, 0.42, 0.52, 0.62, OMBRO, PESCOCO, 1]
const MEIA_VOLTA = 6
/** A largura do contorno, fora do corpo, em unidades (perto de um texel do desenho assado). */
const CONTORNO_LARGO = 0.006

/**
 * A silhueta: um lado do culote à boca, a meia volta da boca, o outro lado de
 * volta e a meia volta do culote. `folga` engorda a volta toda (o contorno).
 */
function silhueta(t: NaTela, folga = 0): Ponto[] {
  const pontos: Ponto[] = []
  const fracoes = t.c.grande ? FRACOES_DA_GRANDE : FRACOES_DA_PEQUENA
  for (const lado of [1, -1]) {
    for (const f of lado === 1 ? fracoes : [...fracoes].reverse()) {
      const amassa = t.c.dente === lado ? denteEm(f) : 0
      pontos.push(em(t, f * t.comprido, lado * (raioEm(t, f) * (1 - amassa) + folga)))
    }
    const naBoca = lado === 1
    const r = raioEm(t, naBoca ? 1 : 0)
    for (let k = 1; k < MEIA_VOLTA; k += 1) {
      const a = (k / MEIA_VOLTA) * Math.PI
      const ao = (r * t.abre + folga) * Math.sin(a)
      const de = (r + folga) * Math.cos(a)
      pontos.push(naBoca ? em(t, t.comprido + ao, de) : em(t, -ao, -de))
    }
  }
  return pontos
}

/** Uma faixa ao longo do corpo, de `w0` a `w1` raios para o lado da luz, entre `d0` e `d1` do culote. */
function faixa(t: NaTela, w0: number, w1: number, d0: number, d1: number): Ponto[] {
  const s = t.ladoDaLuz * t.c.raio
  return [em(t, d0, w0 * s), em(t, d1, w0 * s), em(t, d1, w1 * s), em(t, d0, w1 * s)]
}

/** A faixa inteira, de uma ponta à outra (a meia volta das pontas incluída): o recorte apara o que sobra. */
function aoLongo(t: NaTela, w0: number, w1: number): Ponto[] {
  const alem = t.c.raio * t.abre + 0.01
  return faixa(t, w0, w1, -alem, t.comprido + alem)
}

/** Um anel em volta do corpo, de `d0` a `d1` do culote. */
function anel(t: NaTela, d0: number, d1: number): Ponto[] {
  return faixa(t, -1.4, 1.4, d0, d1)
}

/** A fuligem da pólvora: escurece a boca, com a beira de dentro irregular. */
function fuligemDaBoca(t: NaTela, s: number, i: number): Ponto[] {
  const fim = t.comprido + t.c.raio * t.abre + 0.01
  const beira = [-1.4, -0.45, 0.45, 1.4].map((w, k) => em(t, (0.74 + 0.1 * sorteio(s, 200 + i * 4 + k)) * t.comprido, w * t.c.raio))
  return [...beira, em(t, fim, 1.4 * t.c.raio), em(t, fim, -1.4 * t.c.raio)]
}

function caminho(g: CanvasRenderingContext2D, poligonos: readonly (readonly Ponto[])[], dx = 0, dy = 0): void {
  g.beginPath()
  for (const p of poligonos) {
    g.moveTo(p[0].x + dx, p[0].y + dy)
    for (let k = 1; k < p.length; k += 1) g.lineTo(p[k].x + dx, p[k].y + dy)
    g.closePath()
  }
}

function pintar(g: CanvasRenderingContext2D, cor: string, poligonos: readonly (readonly Ponto[])[]): void {
  if (poligonos.length === 0) return
  g.fillStyle = cor
  caminho(g, poligonos)
  g.fill()
}

/** As duas pontas do eixo, com a meia volta: o que conta para uma cápsula não encostar na outra. */
function pontas(t: NaTela): [Ponto, Ponto] {
  const alem = t.c.raio * t.abre
  return [em(t, -alem, 0), em(t, t.comprido + alem, 0)]
}

function maisPerto(p: Ponto, a: Ponto, b: Ponto): Ponto {
  const [abx, aby] = [b.x - a.x, b.y - a.y]
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1)))
  return { x: a.x + abx * k, y: a.y + aby * k }
}

function giraPara(a: Ponto, b: Ponto, c: Ponto): number {
  return Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
}

/** A distância entre os eixos de duas cápsulas e o rumo de uma para a outra. */
function entreEixos(a: NaTela, b: NaTela): { d: number; n: Ponto } {
  const [a0, a1] = pontas(a)
  const [b0, b1] = pontas(b)
  const doMeio = { x: b.c.x - a.c.x, y: b.c.y - a.c.y }
  const m = Math.hypot(doMeio.x, doMeio.y) || 1
  if (giraPara(a0, a1, b0) !== giraPara(a0, a1, b1) && giraPara(b0, b1, a0) !== giraPara(b0, b1, a1)) return { d: 0, n: { x: doMeio.x / m, y: doMeio.y / m } }
  const pares: [Ponto, Ponto][] = [[a0, maisPerto(a0, b0, b1)], [a1, maisPerto(a1, b0, b1)], [maisPerto(b0, a0, a1), b0], [maisPerto(b1, a0, a1), b1]]
  let melhor = { d: Infinity, n: { x: doMeio.x / m, y: doMeio.y / m } }
  for (const [p, q] of pares) {
    const d = Math.hypot(q.x - p.x, q.y - p.y)
    if (d < melhor.d) melhor = { d, n: d > 1e-6 ? { x: (q.x - p.x) / d, y: (q.y - p.y) / d } : melhor.n }
  }
  return melhor
}

/** Empurra para dentro do espaço do desenho, pela caixa da cápsula na tela. */
function dentro(c: Cartucho): Cartucho {
  const t = naTela(c)
  const meio = t.comprido / 2 + c.raio * t.abre
  const hx = Math.abs(t.eixo.x) * meio + Math.abs(t.lado.x) * c.raio + 0.012
  const hy = Math.abs(t.eixo.y) * meio + Math.abs(t.lado.y) * c.raio + 0.016
  return { ...c, x: Math.min(LIMITE.x1 - hx, Math.max(LIMITE.x0 + hx, c.x)), y: Math.min(LIMITE.y1 - hy, Math.max(LIMITE.y0 + hy, c.y)) }
}

/** Afasta as que se cobrem (cápsula não se empilha no chão) e, se ainda sobrar uma por cima da outra, tira a menor. */
function afastar(lista: readonly Cartucho[]): Cartucho[] {
  let atual = lista.map(dentro)
  for (let volta = 0; volta < 10; volta += 1) {
    const telas = atual.map(naTela)
    const mexe = atual.map(() => ({ x: 0, y: 0 }))
    for (let i = 0; i < telas.length; i += 1) {
      for (let j = i + 1; j < telas.length; j += 1) {
        const { d, n } = entreEixos(telas[i], telas[j])
        const precisa = telas[i].c.raio + telas[j].c.raio + FOLGA
        if (d >= precisa) continue
        const empurra = (precisa - d) / 2 + 0.002
        mexe[i] = { x: mexe[i].x - n.x * empurra, y: mexe[i].y - n.y * empurra }
        mexe[j] = { x: mexe[j].x + n.x * empurra, y: mexe[j].y + n.y * empurra }
      }
    }
    atual = atual.map((c, i) => dentro({ ...c, x: c.x + mexe[i].x, y: c.y + mexe[i].y }))
  }
  // As que contam (a da tarja, as amassadas e as grandes) ficam primeiro: se alguma tiver de sair, sai uma miúda.
  const peso = (c: Cartucho): number => (c.tarja ? 4 : 0) + (c.dente !== 0 ? 2 : 0) + (c.grande ? 1 : 0)
  const ordem = atual.map((c, i) => ({ c, i })).sort((a, b) => peso(b.c) - peso(a.c) || a.i - b.i)
  const ficam: NaTela[] = []
  ordem.forEach(({ c }, k) => {
    const t = naTela(c)
    const cobre = ficam.some((f) => entreEixos(f, t).d < f.c.raio + c.raio + 0.004)
    if (!cobre || ficam.length + (ordem.length - k) <= MINIMO) ficam.push(t)
  })
  return ficam.map((t) => t.c)
}

function montarCartuchos(giro: number, s: number): Cartucho[] {
  const quantos = 9 + Math.floor(sorteio(s, 1) * 5.99)
  const grandes = 2 + (sorteio(s, 2) < 0.45 ? 1 : 0)
  const primeiro = Math.floor(sorteio(s, 3) * quantos)
  const amassados = [primeiro, (primeiro + 1 + Math.floor(sorteio(s, 4) * (quantos - 1))) % quantos]
  const comTarja = Math.floor(sorteio(s, 5) * grandes)
  const lista = Array.from({ length: quantos }, (_, i): Cartucho => {
    // Em espiral (o ângulo de ouro): as grandes no meio, as miúdas roladas para a beira.
    const t = (i + 0.5) / quantos
    const rho = RAIO_DO_PUNHADO * Math.sqrt(t) * (0.8 + 0.3 * sorteio(s, 10 + i))
    const a = giro + i * ANGULO_DE_OURO + (sorteio(s, 20 + i) - 0.5) * 0.7
    const grande = i < grandes
    const comprido = grande ? MAIOR * (0.8 + 0.2 * sorteio(s, 30 + i)) : MENOR + (MEDIO - MENOR) * sorteio(s, 30 + i)
    const tom = sorteio(s, 50 + i)
    return {
      x: Math.cos(a) * rho,
      y: MEIO_Y + Math.sin(a) * rho * ACHATA,
      comprido,
      raio: comprido * (grande ? RAIO_DA_GRANDE : RAIO_DA_PEQUENA),
      rumo: giro + sorteio(s, 40 + i) * Math.PI * 2,
      grande,
      tom: tom < 0.4 ? 0 : tom < 0.75 ? 1 : 2,
      dente: amassados.includes(i) ? (sorteio(s, 60 + i) < 0.5 ? 1 : -1) : 0,
      tarja: i === comTarja,
    }
  })
  const ficam = afastar(lista)
  // Se o aperto tirou uma amassada, a primeira miúda inteira leva o dente: são sempre duas.
  const faltam = amassados.length - ficam.filter((c) => c.dente !== 0).length
  const novas = ficam.filter((c) => !c.grande && c.dente === 0).slice(0, Math.max(0, faltam))
  return ficam.map((c, i) => (novas.includes(c) ? { ...c, dente: sorteio(s, 70 + i) < 0.5 ? 1 : -1 } : c))
}

/** Abre a elipse da cara de uma ponta, girada no eixo da cápsula, sem ligar com a anterior. */
function elipse(g: CanvasRenderingContext2D, t: NaTela, centro: Ponto, ao: number, de: number): void {
  g.moveTo(centro.x + t.eixo.x * ao, centro.y + t.eixo.y * ao)
  g.ellipse(centro.x, centro.y, ao, de, Math.atan2(t.eixo.y, t.eixo.x), 0, Math.PI * 2)
}

/** O amassado: o vinco escuro na cova e o fio claro da parede dela que pega a luz. */
function vincar(g: CanvasRenderingContext2D, t: NaTela): void {
  const s = t.c.dente
  const r = t.c.raio
  for (const [cor, largura, w0, w1] of [[css(CONTORNO, 0.75), 0.17, 0.95, 0.42], [css(LATAO_CLARO, 0.6), 0.1, 0.72, 0.18]] as const) {
    const a = em(t, 0.25 * t.comprido, s * w0 * r)
    const meio = em(t, 0.42 * t.comprido, s * w1 * r)
    const b = em(t, 0.59 * t.comprido, s * w0 * r)
    g.strokeStyle = cor
    g.lineWidth = largura * r
    g.beginPath()
    g.moveTo(a.x, a.y)
    g.quadraticCurveTo(meio.x, meio.y, b.x, b.y)
    g.stroke()
  }
}

/** Dentro do corpo: o anel do culote, a tarja, a fuligem da boca, as faixas de luz e os amassados. */
function pintarCorpo(g: CanvasRenderingContext2D, todos: readonly NaTela[], semente: number): void {
  pintar(g, css(LATAO_CLARO, 0.45), todos.map((t) => anel(t, -t.c.raio * t.abre - 0.01, 0.07 * t.comprido)))
  pintar(g, css(CONTORNO, 0.6), todos.map((t) => anel(t, 0.075 * t.comprido, 0.1 * t.comprido)))
  pintar(g, css(TARJA), todos.filter((t) => t.c.tarja).map((t) => anel(t, 0.15 * t.comprido, 0.27 * t.comprido)))
  pintar(g, css(FULIGEM, 0.42), todos.map((t, i) => fuligemDaBoca(t, semente, i)))
  // O lado contrário à luz escurece mais quando ela vem de través; com ela ao longo, as duas beiras escurecem iguais.
  pintar(g, css(LATAO_ESCURO, 0.66), todos.map((t) => aoLongo(t, -1.4, -0.55 + 0.45 * t.deTraves)))
  pintar(g, css(LATAO_ESCURO, 0.3), todos.map((t) => aoLongo(t, 0.8 + 0.1 * t.deTraves, 1.4)))
  // O reflexo quente do chão na beira escura: é o que diz que é metal.
  pintar(g, css(LATAO, 0.35), todos.map((t) => aoLongo(t, -0.98, -0.8)))
  pintar(g, css(LATAO_CLARO, 0.45), todos.map((t) => aoLongo(t, -0.15 + 0.3 * t.deTraves, 0.45 + 0.25 * t.deTraves)))
  pintar(g, css(BRILHO, 0.6), todos.map((t) => faixa(t, 0.14 + 0.28 * t.deTraves, 0.24 + 0.28 * t.deTraves, 0.1 * t.comprido, 0.86 * t.comprido)))
  for (const t of todos) if (t.c.dente !== 0) vincar(g, t)
}

/** A cara da ponta virada para quem olha: a boca (aro claro, buraco quase preto) ou o culote (disco e espoleta). */
function pintarPontas(g: CanvasRenderingContext2D, todos: readonly NaTela[]): void {
  const visiveis = todos.filter((t) => t.abre > 0.15)
  const bocas = visiveis.filter((t) => t.bocaNaFrente)
  const culotes = visiveis.filter((t) => !t.bocaNaFrente)
  const camadas: [string, readonly NaTela[], (t: NaTela) => [Ponto, number, number]][] = [
    [css(LATAO_CLARO), bocas, (t) => [em(t, t.comprido, 0), raioEm(t, 1) * t.abre, raioEm(t, 1)]],
    [css(BOCA), bocas, (t) => [em(t, t.comprido, 0), raioEm(t, 1) * t.abre * 0.66, raioEm(t, 1) * (t.c.dente === 0 ? 0.68 : 0.36)]],
    [css(LATAO_VELHO), culotes, (t) => [t.culote, t.c.raio * t.abre, t.c.raio]],
    [css(ESPOLETA), culotes, (t) => [t.culote, t.c.raio * t.abre * 0.27, t.c.raio * 0.27]],
  ]
  for (const [cor, quais, medida] of camadas) {
    if (quais.length === 0) continue
    g.fillStyle = cor
    g.beginPath()
    for (const t of quais) elipse(g, t, ...medida(t))
    g.fill()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const todos = montarCartuchos(giro, semente).map(naTela)
  const silhuetas = todos.map((t) => silhueta(t))
  // O chão escurece rente a cada cápsula, um nada para baixo e para a direita.
  g.fillStyle = css(RENTE, 0.4)
  caminho(g, silhuetas, 0.007, 0.013)
  g.fill()
  // O contorno é a silhueta um nada mais gorda, embaixo do corpo: um preenchimento só custa bem menos que um traço.
  pintar(g, css(CONTORNO), todos.map((t) => silhueta(t, CONTORNO_LARGO)))
  TONS.forEach((tom, i) => pintar(g, css(tom), silhuetas.filter((_, k) => todos[k].c.tom === i)))
  g.save()
  caminho(g, silhuetas)
  g.clip()
  pintarCorpo(g, todos, semente)
  g.restore()
  pintarPontas(g, todos)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'cartuchos-espalhados',
  nome: 'Cartuchos espalhados',
  tamanho: 10,
  sombra: 'deitada',
  desenhar,
}

export const paleta: readonly Rgb[] = [LATAO, LATAO_VELHO, LATAO_GASTO, LATAO_ESCURO, LATAO_CLARO, BRILHO, CONTORNO, FULIGEM, TARJA, BOCA, ESPOLETA, RENTE]
