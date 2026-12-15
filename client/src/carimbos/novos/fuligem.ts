import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { ondular, sorteio, type Grade } from './_beiraMole'
import { linhasAcima, macio } from './_nuvemEmTons'

/**
 * Fuligem: o pó negro que uma boca de fogo cospe no piso, o leque escuro em
 * volta da boca de um canhão, da porta de uma fornalha ou do pé de uma chaminé.
 * Nasce cheio na BASE (a boca), abre em leque no rumo do giro e se apaga até
 * sumir na ponta. Não é mancha lisa: o sopro deixa RAIOS que saem da boca, uns
 * mais fortes que outros, que só se separam longe dela; a beira do lado é mole
 * e torta, e a ponta se desfaz nos raios mais compridos. Por cima, uns poucos
 * GRÃOS que o sopro jogou longe, esticados no rumo dele.
 *
 * Negro-azulado, nunca preto puro, com a franja de fora um nada mais azul.
 * Rente ao chão: sem sombra e sem luz própria (pó não tem altura).
 *
 * O giro é para onde o leque abre: 0 para a direita, 90 para baixo. O leque
 * fica no meio do quadro, então a base muda de lugar com o giro: ela fica
 * `ATRAS` unidades antes do meio do quadro, contra o rumo do giro.
 */

const FULIGEM: Rgb = [14, 13, 17]
/** A franja de fora, onde o pó já é ralo: um nada mais azul. */
const FRANJA: Rgb = [24, 25, 35]
/** Um ou outro floco de cinza clara entre os grãos. */
const CINZA: Rgb = [66, 61, 70]

/** O quanto o pó tapa o piso, no mais cheio (na boca). */
const FORCA = 0.5
/** O meio do quadro, onde fica o meio do leque. */
const MEIO = { x: 0, y: -0.45 } as const
/** Da base à ponta, em unidades, e da base ao meio do quadro. */
const COMPRIDO = 0.9
const ATRAS = 0.42
/** O vértice do leque fica atrás da base: assim a base já nasce com a largura da boca. */
const RECUO = 0.15
/** A meia abertura do leque (radianos). */
const ABRE = 0.7
/** Nada passa desta distância do meio do quadro: o leque cabe nele em qualquer giro. */
const ALCANCE = 0.72

/** A grade em que a força é lida: o quadro inteiro. */
const X0 = -0.75
const Y0 = -1.2
const PASSO = 0.025
const COLUNAS = 61
const LINHAS = 61

/** Os degraus da força, da beira para o miolo; os primeiros na cor da franja. */
const DEGRAUS = 12
const DEGRAUS_DA_FRANJA = 4
const GRAOS = 18

interface Leque {
  /** A base (a boca), no quadro. */
  readonly bx: number
  readonly by: number
  /** O rumo do leque. */
  readonly c: number
  readonly s: number
  /** O quanto um lado abre mais que o outro: o sopro nunca sai reto. */
  readonly torto: number
}

function montarLeque(giro: number, semente: number): Leque {
  // O eixo vira um pouco para um lado, mas a base fica onde a ficha diz.
  const rumo = giro + (sorteio(semente, 1) - 0.5) * 0.22
  return { bx: MEIO.x - Math.cos(giro) * ATRAS, by: MEIO.y - Math.sin(giro) * ATRAS, c: Math.cos(rumo), s: Math.sin(rumo), torto: (sorteio(semente, 2) - 0.5) * 0.36 }
}

function entre(t: number): number {
  return Math.min(1, Math.max(0, t))
}

/** Quanto pó há em (x, y), de 0 a 1. */
function forcaEm(l: Leque, x: number, y: number, semente: number): number {
  const dx = x - l.bx
  const dy = y - l.by
  const ao = dx * l.c + dy * l.s
  const lado = dy * l.c - dx * l.s
  const r = Math.hypot(ao + RECUO, lado)
  const angulo = Math.atan2(lado, ao + RECUO)
  // Os raios: saem da boca, uns largos e outros finos, um pouco tortos.
  const torto = ondular(r * 2.2, 3.5, semente + 3) * 0.16
  const raio = ondular((angulo + torto) * 8, r * 0.9, semente + 2) * 0.65 + ondular((angulo + torto) * 19, r * 1.6, semente + 4) * 0.35
  // A beira de cada lado anda por conta própria, e a ponta é comida pelos raios.
  const lobo = ondular(r * 4, angulo > 0 ? 1.5 : 6.5, semente + 5) * 0.3 + ondular(r * 9, angulo > 0 ? 2.5 : 8.5, semente + 9) * 0.1 + (angulo > 0 ? l.torto : -l.torto)
  const abre = ABRE * (1 + lobo)
  const ate = COMPRIDO * (1 + 0.2 * raio + 0.06 * ondular(angulo * 13, 2.5, semente + 6))
  const longe = entre((r - RECUO) / ate)
  const corpo = (1 - longe) ** 0.6 * macio(1, 0.6, longe) * macio(-0.06, 0.03, ao)
  const lados = macio(1.08, 0.62, Math.abs(angulo) / abre)
  // Perto da boca o pó é um só; longe dela, o vão entre dois raios clareia.
  const separa = 1 - 0.7 * entre(longe * 1.6) * (0.5 - 0.5 * raio)
  const manchas = 1.02 + 0.16 * ondular(x * 4.5, y * 4.5, semente + 7) + 0.1 * ondular(x * 10, y * 10, semente + 10)
  // A boca: o pó mais grosso, que também sobe um pouco para trás dela.
  const boca = ao > 0.05 ? 0 : macio(1, 0.3, Math.hypot(ao / 0.07, lado / (0.14 * (1 + 0.2 * ondular(lado * 9, 1, semente + 11)))))
  const f = Math.min(1, Math.max(boca * 0.8, corpo * lados * separa * manchas))
  return f * macio(ALCANCE + 0.02, ALCANCE - 0.06, Math.hypot(x - MEIO.x, y - MEIO.y))
}

function lerForca(l: Leque, semente: number): Grade {
  const valores = new Float32Array(COLUNAS * LINHAS)
  for (let j = 0; j < LINHAS; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const x = X0 + i * PASSO
      const y = Y0 + j * PASSO
      const f = forcaEm(l, x, y, semente)
      // Onde o pó é ralo a força treme um pouco: sem isso, cada degrau desenharia uma linha de nível.
      valores[j * COLUNAS + i] = f + ondular(x * 31 + y * 7, y * 29, semente + 8) * 0.22 * f * (1 - f)
    }
  }
  return { x0: X0, y0: Y0, passo: PASSO, colunas: COLUNAS, linhas: LINHAS, valores }
}

function encherAcima(g: CanvasRenderingContext2D, grade: Grade, nivel: number): void {
  g.beginPath()
  for (const linha of linhasAcima(grade, nivel)) {
    g.moveTo(linha[0], linha[1])
    for (let n = 2; n < linha.length; n += 2) g.lineTo(linha[n], linha[n + 1])
    g.closePath()
  }
  g.fill()
}

/** O pó, em degraus que fecham da beira para a boca: cada um tapa um tanto a mais do piso. */
function pintarPo(g: CanvasRenderingContext2D, forca: Grade): void {
  let tapado = 0
  for (let k = 0; k < DEGRAUS; k += 1) {
    const tapa = (FORCA * (k + 1)) / DEGRAUS
    g.fillStyle = css(k < DEGRAUS_DA_FRANJA ? FRANJA : FULIGEM, (tapa - tapado) / (1 - tapado))
    encherAcima(g, forca, (k + 0.5) / DEGRAUS)
    tapado = tapa
  }
}

/** Os grãos que o sopro jogou: esticados no rumo dele, mais longe da boca que perto. */
function pintarGraos(g: CanvasRenderingContext2D, l: Leque, semente: number): void {
  for (let i = 0; i < GRAOS; i += 1) {
    const longe = 0.3 + sorteio(semente, 100 + i) ** 0.7 * 0.78
    const angulo = (sorteio(semente, 130 + i) - 0.5) * 2 * ABRE * 1.05
    const r = longe * COMPRIDO + RECUO
    const ao = Math.cos(angulo) * r - RECUO
    const lado = Math.sin(angulo) * r
    const x = l.bx + ao * l.c - lado * l.s
    const y = l.by + ao * l.s + lado * l.c
    if (Math.hypot(x - MEIO.x, y - MEIO.y) > ALCANCE - 0.04) continue
    const tamanho = 0.008 + sorteio(semente, 160 + i) ** 2 * 0.013
    const rumo = Math.atan2(l.s, l.c) + angulo
    const [rc, rs] = [Math.cos(rumo), Math.sin(rumo)]
    const cinza = i % 9 === 4
    g.fillStyle = cinza ? css(CINZA, 0.3) : css(FULIGEM, 0.3 + 0.18 * sorteio(semente, 190 + i))
    g.beginPath()
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2 + sorteio(semente, 220 + i * 5 + k) * 0.7
      const q = 0.6 + 0.5 * sorteio(semente, 260 + i * 5 + k)
      const u = Math.cos(a) * tamanho * 1.7 * q
      const v = Math.sin(a) * tamanho * 0.75 * q
      const px = x + u * rc - v * rs
      const py = y + u * rs + v * rc
      if (k === 0) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    g.closePath()
    g.fill()
  }
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  const l = montarLeque(giro, semente)
  pintarPo(g, lerForca(l, semente))
  pintarGraos(g, l, semente)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'fuligem',
  nome: 'Fuligem',
  tamanho: 24,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [FULIGEM, FRANJA, CINZA]
