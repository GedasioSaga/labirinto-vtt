/**
 * MOEDAS SOLTAS (22/12/2026, item 16): moedas deitadas, vistas bem de cima. O tapete liga um monte de tesouro ao outro e
 * junta no canto da parede; o punhado caiu de uma bolsa; o rastro some no corredor; e há o punhado com pedras preciosas.
 * São as moedas do `monteDeMoedasDeOuro`, no mesmo tom e quase do mesmo tamanho: uma peça escorre da outra.
 *
 * A 25% de zoom o tapete é uma mancha de ouro cheia de um lado e pintada do outro; o rastro, seis pontos (1,5 px cada): some
 * antes dos outros, como deve.
 *
 * A moeda é um disco CHATO: o campo de um tom só, o aro aceso do lado da luz e apagado do outro, e o sulco ao contrário.
 * Com o tom caindo do meio para a beira e um ponto de luz redondo, ela lia como miçanga. No tapete, umas caem em cima das
 * outras e o resto escorre em grupinhos: espalhadas por igual, liam como confete.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, poligono, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { girar } from './_entulho'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

// ---------- as cores ----------

/** Do escuro ao brilho. */
type Tons = readonly [Rgb, Rgb, Rgb, Rgb, Rgb]

const OURO: Tons = [rgb('#77592f'), rgb('#a5813c'), rgb('#d0aa54'), rgb('#e4c677'), rgb('#f0e0b4')]
const PRATA: Tons = [rgb('#5f625f'), rgb('#868a87'), rgb('#b0b3af'), rgb('#cfd2cd'), rgb('#e9ebe6')]
/** As pedras de `pedraLapidada.ts`, um pouco mais claras: do tamanho de uma moeda, no tom de lá elas liam como fruta escura. */
const RUBI: Tons = [rgb('#5c2a31'), rgb('#8a3a43'), rgb('#ad5058'), rgb('#d28f8f'), rgb('#f3ded8')]
const ESMERALDA: Tons = [rgb('#2d4d3e'), rgb('#406d57'), rgb('#5b8c73'), rgb('#97bfa8'), rgb('#e4f0e6')]
const SAFIRA: Tons = [rgb('#3a4666'), rgb('#4f6088'), rgb('#6c80a5'), rgb('#a7b5cf'), rgb('#e2e8f3')]
const GEMAS: readonly Tons[] = [RUBI, ESMERALDA, SAFIRA]
/** O escuro em que o pixel escuro demais é levantado: o do ouro na sombra (`tesouroDeOuro.ts`). */
const PISO_DO_OURO: Rgb = [0x5c, 0x47, 0x2e]

/** A cor da escada em `t`, de 0 (o escuro) a 1 (o brilho). */
function daEscada(tons: Tons, t: number): Rgb {
  const k = limitar01(t) * 4
  const i = Math.min(3, Math.floor(k))
  return misturar(tons[i], tons[i + 1], k - i)
}

// ---------- a moeda ----------

interface Moeda {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly tons: Tons
  /** Mais gasta (escura) ou mais nova: soma na escada. */
  readonly gasta: number
  /** 1 = deitada; menos = encostada de lado, a elipse que se vê de cima. */
  readonly achatada: number
  readonly giro: number
}

/**
 * Da beira para dentro, em raios: o aro alto, o sulco por dentro dele e o cunho no meio. O campo é CHATO, de um tom só, com
 * a faixa de brilho do metal atravessada: com o tom caindo do meio para a beira e um ponto de luz, a moeda lia como miçanga.
 */
const ARO = 0.8
const SULCO = 0.7
const MEIO_SULCO = 0.12
const CUNHO = 0.36
/** A faixa de brilho: a que distância do meio, para o lado da luz, a meia largura e o quanto clareia. */
const FAIXA = 0.3
const MEIA_FAIXA = 0.55
const LUZ_DA_FAIXA = 0.17
/** A sombra de uma moeda na de baixo. */
const PROJETA = { dist: 1.1, forca: 0.58, suave: 0.35 } as const
/** A moeda encostada de lado mostra a espessura: quantos px. */
const ESPESSURA = 0.55

function texturaDaMoeda(m: Moeda): Textura {
  const co = Math.cos(m.giro)
  const si = Math.sin(m.giro)
  return (_u, _v, x, y, _p, s) => {
    const dx = (x - m.x) / m.r
    const dy = (y - m.y) / m.r
    const rho = Math.hypot(dx * co + dy * si, (dy * co - dx * si) / m.achatada)
    const paraALuz = dx * LUZ_X + dy * LUZ_Y
    const noAro = limitar01((rho - ARO) / 0.08 + 0.5)
    const noSulco = Math.max(0, 1 - Math.abs(rho - SULCO) / MEIO_SULCO)
    const perto = limitar01(1 - Math.abs(paraALuz - FAIXA) / MEIA_FAIXA)
    const faixa = LUZ_DA_FAIXA * perto * perto * (3 - 2 * perto)
    let t = 0.47 + m.gasta + faixa
    // O aro acende do lado da luz e apaga do outro; o sulco por dentro dele faz o contrário.
    t += noAro * (0.08 - faixa + 0.56 * paraALuz)
    t -= noSulco * (0.15 + 0.17 * paraALuz)
    if (rho < CUNHO) t += 0.55 * paraALuz * (1 - rho / CUNHO)
    const c = daEscada(m.tons, t)
    for (let i = 0; i < 3; i += 1) s[i] = c[i]
  }
}

function porMoeda(c: ContextoDoCarimbo, cena: Cena, m: Moeda, semente: number): void {
  const forma = elipseGirada(m.x, m.y, m.r, m.r * m.achatada, m.giro)
  const deLado = m.achatada < 0.9
  cena.sombras.push(contato(forma, 0.24), { forma, z: deLado ? 3 : 1.5, suave: 0.6, forca: 0.3 })
  if (deLado) {
    // A mesma elipse, escura, um nada para o lado contrário ao da luz.
    const e = -Math.sin(m.giro) * LUZ_X + Math.cos(m.giro) * LUZ_Y < 0 ? ESPESSURA : -ESPESSURA
    cena.partes.push(c.peca(elipseGirada(m.x - Math.sin(m.giro) * e, m.y + Math.cos(m.giro) * e, m.r, m.r * m.achatada, m.giro), { classe: 'liso', rgb: m.tons[1] }, { bisel: 0, contorno: 0.2, projeta: PROJETA, semente }))
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: m.tons[2] }, { bisel: 0, contorno: 0.24, projeta: deLado ? undefined : PROJETA, textura: texturaDaMoeda(m), semente: semente + 1 }))
}

/** Quantas são de prata e quantas ficaram encostadas de lado (frações). */
const DE_PRATA = 0.07
const DE_LADO = 0.08

/** Uma moeda sorteada no lugar `x`, `y`: quase todas de ouro e deitadas. */
function sortear(x: number, y: number, r: number, numero: number, semente: number): Moeda {
  const s = (k: number): number => hash(numero, k, semente)
  return { x, y, r, tons: s(1) < DE_PRATA ? PRATA : OURO, gasta: (s(2) - 0.55) * 0.22, achatada: s(3) < DE_LADO ? 0.36 + 0.2 * s(4) : 1, giro: s(5) * VOLTA }
}

// ---------- a gema ----------

interface Gema {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly tons: Tons
  readonly giro: number
  /** O contorno, em raios: a redonda de oito lados, a esmeralda comprida ou a gota. */
  readonly corte: readonly Ponto[]
}

const REDONDA: readonly Ponto[] = Array.from({ length: 8 }, (_, i): Ponto => [Math.cos(((i + 0.5) * VOLTA) / 8), Math.sin(((i + 0.5) * VOLTA) / 8)])
const COMPRIDA: readonly Ponto[] = [[1.12, -0.36], [0.72, -0.78], [-0.72, -0.78], [-1.12, -0.36], [-1.12, 0.36], [-0.72, 0.78], [0.72, 0.78], [1.12, 0.36]]
const GOTA: readonly Ponto[] = [[1.35, 0], [0.55, -0.68], [-0.3, -0.86], [-0.95, -0.45], [-0.95, 0.45], [-0.3, 0.86], [0.55, 0.68]]
const CORTES = [REDONDA, COMPRIDA, GOTA]
/** A mesa da gema: a face de cima, em fração do raio. */
const MESA = 0.52

/** A gema lapidada: cada faceta de um tom só, conforme olha para a luz, e a mesa clara com um canto aceso. */
function porGema(c: ContextoDoCarimbo, cena: Cena, g: Gema, semente: number): void {
  const co = Math.cos(g.giro)
  const si = Math.sin(g.giro)
  const naCena = (k: number) => ([u, v]: Ponto): Ponto => [g.x + (u * co - v * si) * g.r * k, g.y + (u * si + v * co) * g.r * k]
  const pontos = g.corte.map(naCena(1))
  const forma = poligono(pontos)
  const mesa = poligono(g.corte.map(naCena(MESA)))
  cena.sombras.push(contato(forma, 0.24), { forma, z: 2, suave: 0.6, forca: 0.3 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: g.tons[1] }, { bisel: 0, contorno: 0.16, projeta: PROJETA, semente }))
  pontos.forEach(([ax, ay], i) => {
    const [bx, by] = pontos[(i + 1) % pontos.length]
    const [mx, my] = [(ax + bx) / 2 - g.x, (ay + by) / 2 - g.y]
    const paraALuz = (mx * LUZ_X + my * LUZ_Y) / Math.hypot(mx, my)
    const faceta = poligono([[ax, ay], [bx, by], [g.x, g.y]])
    cena.partes.push(c.peca(faceta, { classe: 'liso', rgb: daEscada(g.tons, 0.44 + 0.4 * paraALuz) }, { bisel: 0, contorno: 0, semente: semente + 1 }))
  })
  cena.partes.push(c.peca(mesa, { classe: 'liso', rgb: daEscada(g.tons, 0.58) }, { bisel: 0, contorno: 0, semente: semente + 2 }))
  const brilho = elipseGirada(g.x + LUZ_X * g.r * 0.26, g.y + LUZ_Y * g.r * 0.26, g.r * 0.24, g.r * 0.15, -0.9)
  cena.partes.push(c.peca(brilho, { classe: 'liso', rgb: g.tons[4] }, { bisel: 0, contorno: 0, suave: 0.3, semente: semente + 3 }))
}

// ---------- os arranjos ----------

/** O raio das moedas (px): as do monte têm 3,25. */
const RAIO_MENOR = 2.55
const RAIO_MAIOR = 3.1

/** O tapete: o monte rente, com umas moedas em cima das outras, e o que escorreu dele em grupinhos até sumir. */
function montarTapete(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OURO
  const semente = 211 + c.semente * 37
  const comum = { raioMenor: RAIO_MENOR, raioMaior: RAIO_MAIOR, limite: 35.5 }
  const escorrido = espalharPunhado({ ...comum, quantos: 26, ninhos: 7, alcance: 8, vao: -1.4, semente, lugar: (a, b) => girar(c.giro, -8 + 40 * a, (b - 0.5) * (36 - 20 * a)) })
  const monte = espalharPunhado({ ...comum, quantos: 46, ninhos: 4, alcance: 13, vao: -2.5, semente: semente + 5, lugar: (a, b) => girar(c.giro, -22 + 14 * a, (b - 0.5) * 24) })
  const todas = [...escorrido, ...monte]
  todas.forEach((g, i) => porMoeda(c, cena, sortear(g.x, g.y, g.raio, i, semente), i * 3))
}

function montarPunhado(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OURO
  const semente = 401 + c.semente * 41
  const graos = espalharPunhado({ quantos: 20, ninhos: 3, alcance: 9, raioMenor: RAIO_MENOR, raioMaior: RAIO_MAIOR, vao: -2.1, limite: 20.5, semente, lugar: (a, b) => girar(c.giro, -7 + 20 * a, (b - 0.5) * 12) })
  graos.forEach((g, i) => porMoeda(c, cena, sortear(g.x, g.y, g.raio, i, semente), i * 3))
}

/** De quantas em quantas as seis caem, ao longo do rastro. */
const GRUPOS_DO_RASTRO: readonly (readonly number[])[] = [[3, 2, 1], [2, 1, 3], [1, 2, 2, 1], [3, 1, 1, 1], [2, 2, 2], [1, 3, 2], [2, 3, 1], [1, 1, 2, 2]]

function montarRastro(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OURO
  const semente = 607 + c.semente * 43
  const grupos = GRUPOS_DO_RASTRO[c.semente % GRUPOS_DO_RASTRO.length]
  let n = 0
  grupos.forEach((quantas, g) => {
    const gx = -28 + (56 * (g + 0.15 + 0.7 * hash(g, 1, semente))) / grupos.length
    const gy = (hash(g, 2, semente) - 0.5) * 12
    for (let i = 0; i < quantas; i += 1) {
      const a = hash(n, 3, semente) * VOLTA + i * 2.2
      const d = i === 0 ? 0 : 3.4 + 3.6 * hash(n, 4, semente)
      const [x, y] = girar(c.giro, gx + Math.cos(a) * d, gy + Math.sin(a) * d)
      porMoeda(c, cena, sortear(x, y, RAIO_MENOR + 0.2 + 0.6 * hash(n, 5, semente), n, semente), n * 3)
      n += 1
    }
  })
}

/** Das peças do punhado, uma a cada tantas é gema. */
const UMA_GEMA_A_CADA = 6

function montarComGemas(c: ContextoDoCarimbo, cena: Cena): void {
  cena.corDoPiso = PISO_DO_OURO
  const semente = 809 + c.semente * 47
  const graos = espalharPunhado({ quantos: 27, ninhos: 4, alcance: 11, raioMenor: RAIO_MENOR, raioMaior: RAIO_MAIOR, vao: -1.6, limite: 25.5, semente, lugar: (a, b) => girar(c.giro, -14 + 30 * a, (b - 0.5) * 18) })
  const naGema = (i: number): boolean => i % UMA_GEMA_A_CADA === 3
  graos.forEach((g, i) => {
    if (!naGema(i)) porMoeda(c, cena, sortear(g.x, g.y, g.raio, i, semente), i * 3)
  })
  // As gemas por último, em cima das moedas; a cor e o corte se revezam, para o punhado nunca sair de uma pedra só.
  graos.filter((_, i) => naGema(i)).forEach((g, k) => {
    const n = k + c.semente
    porGema(c, cena, { x: g.x, y: g.y, r: 2.9 + 0.6 * hash(k, 9, semente), tons: GEMAS[n % GEMAS.length], corte: CORTES[(n + k + 1) % CORTES.length], giro: hash(k, 8, semente) * VOLTA }, 300 + k * 5)
  })
}

function deMoedas(id: string, nome: string, casas: number, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = deMoedas('moedas-soltas', 'Moedas soltas', 1.3, montarTapete)
export const punhado = deMoedas('moedas-soltas-punhado', 'Punhado de moedas', 0.8, montarPunhado)
export const rastro = deMoedas('moedas-soltas-rastro', 'Rastro de moedas', 1.3, montarRastro)
export const gemas = deMoedas('moedas-soltas-gemas', 'Moedas e pedras preciosas', 1, montarComGemas)

export const paleta: readonly Rgb[] = [...OURO, ...PRATA, ...RUBI, ...ESMERALDA, ...SAFIRA]
