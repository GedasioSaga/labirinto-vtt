/**
 * AS COPAS CARIMBADAS, na cor pedida: a redonda, a larga (a árvore velha, que passa por cima das outras), a moita e o pinheiro. Cada
 * uma é pintada uma vez, na primeira vez que alguém a usa, e depois só carimbada: uma mata inteira tem mais de dez mil.
 */
import { alfa, arvore, bola, mancha, mistura, moita, pinheiro, respiro, sorteio, tela, tons, type Ctx } from '../pincel'

const { PI, cos, sin, sqrt } = Math

export interface Tinta {
  readonly cor: string
  readonly claro: string
}
export type Feitio = 'redonda' | 'larga' | 'moita' | 'pinheiro'

/** Quantos desenhos diferentes há de cada feitio. */
const QUANTAS: Readonly<Record<Feitio, number>> = { redonda: 5, larga: 4, moita: 2, pinheiro: 3 }
/** O carimbo vai até aqui, em raios da copa: cabe a sombra dela. */
const ALCANCE = 1.72
const LADO_GRANDE = 224
const LADO_PEQUENO = 56
/** Abaixo disto na tela, o carimbo pequeno: reduzir o grande de uma vez serrilha. */
const TROCA_EM = 70

export interface Copas {
  /** Carimba uma copa de raio `r` em (a, b). `qual` de 0 a 1 escolhe entre os desenhos do feitio. */
  por(x: Ctx, res: number, tinta: number, feitio: Feitio, qual: number, a: number, b: number, r: number): void
}

/** A copa de uma árvore velha: muitos tufos em três andares, com a beira recortada e sombra entre os galhos. */
function copaLarga(x: Ctx, semente: number, { cor, claro }: Tinta): void {
  const s = sorteio(semente)
  const t = tons(cor)
  mancha(x, 0.3, 0.38, 1.18, 1.1, '#1b2620', 0.55, 0.62)
  const roda = (n: number, longe: number, raio: number, tinta: string, puxa: number, solta = 0): void => {
    x.fillStyle = tinta
    const vira = s() * PI
    for (let i = 0; i < n; i += 1) {
      const a = vira + (i / n) * PI * 2 + (s() - 0.5) * 0.35
      const d = longe * (0.88 + s() * 0.2)
      bola(x, cos(a) * d - puxa, sin(a) * d - puxa, raio * (0.82 + s() * 0.4) + solta)
      x.fill()
    }
  }
  const guardada = sorteio(semente + 1)
  const beira = Array.from({ length: 15 }, (_, i): [number, number, number] => {
    const a = (i / 15) * PI * 2 + (guardada() - 0.5) * 0.3
    const d = 0.68 + guardada() * 0.12
    return [cos(a) * d, sin(a) * d, 0.2 + guardada() * 0.09]
  })
  const daBeira = (tinta: string, solta: number, puxa: number, vezes: number): void => {
    x.fillStyle = tinta
    for (const [a, b, q] of beira) { bola(x, a - puxa, b - puxa, q * vezes + solta); x.fill() }
    bola(x, -puxa, -puxa, 0.74 * vezes + solta)
    x.fill()
  }
  daBeira(t.traco, 0.03, 0, 1)
  daBeira(mistura(cor, t.som, 0.6), 0, 0, 1)
  daBeira(cor, 0, 0.045, 0.86)
  roda(9, 0.44, 0.2, mistura(cor, t.som, 0.35), 0.02, 0.025)
  roda(9, 0.44, 0.2, mistura(cor, claro, 0.35), 0.06)
  roda(5, 0.2, 0.19, mistura(cor, t.som, 0.2), 0.07, 0.025)
  roda(5, 0.2, 0.19, mistura(cor, claro, 0.75), 0.11)
  x.fillStyle = claro
  for (let i = 0; i < 9; i += 1) {
    const a = PI * (0.8 + s() * 0.95)
    const d = 0.2 + s() * 0.42
    bola(x, cos(a) * d - 0.05, sin(a) * d - 0.06, 0.07 + s() * 0.07)
    x.fill()
  }
  const luz = tons(claro).luz
  x.lineCap = 'round'
  x.lineWidth = 0.028
  for (let i = 0; i < 120; i += 1) {
    const a = s() * PI * 2
    const d = sqrt(s()) * 0.86
    const [p, q] = [cos(a) * d, sin(a) * d]
    const naLuz = -p - q + (s() - 0.5) > 0
    x.strokeStyle = alfa(naLuz ? luz : t.traco, naLuz ? 0.45 : 0.3)
    const de = s() * 6
    x.beginPath()
    x.arc(p, q, 0.045, de, de + 2)
    x.stroke()
  }
}

interface Carimbo {
  readonly grande: HTMLCanvasElement
  readonly pequeno: HTMLCanvasElement
}

function carimbo(feitio: Feitio, semente: number, tinta: Tinta): Carimbo | null {
  const grande = tela(LADO_GRANDE, LADO_GRANDE)
  const pequeno = tela(LADO_PEQUENO, LADO_PEQUENO)
  if (grande === null || pequeno === null) return null
  grande.x.translate(LADO_GRANDE / 2, LADO_GRANDE / 2)
  grande.x.scale(LADO_GRANDE / 2 / ALCANCE, LADO_GRANDE / 2 / ALCANCE)
  if (feitio === 'redonda') arvore(grande.x, 0, 0, 1, semente, tinta)
  else if (feitio === 'larga') copaLarga(grande.x, semente, tinta)
  else if (feitio === 'moita') moita(grande.x, 0, 0, 0.62, semente, tinta.cor, tinta.claro)
  else pinheiro(grande.x, 0, 0, 1, semente, tinta.cor, null)
  pequeno.x.imageSmoothingQuality = 'high'
  pequeno.x.drawImage(grande.c, 0, 0, LADO_PEQUENO, LADO_PEQUENO)
  return { grande: grande.c, pequeno: pequeno.c }
}

/** As cores do último fundo pedido: arrastar a cor pede dezenas, e só a última vale. */
const guardadas = new Map<string, Copas>()

/** `usadas` = os feitios que já saem prontos (cada carimbo leva perto de 1 ms: dentro de uma fatia, pesaria). */
export async function pedirCopas(tintas: readonly Tinta[], usadas: readonly Feitio[]): Promise<Copas> {
  const chave = [...tintas.map((t) => t.cor + t.claro), ...usadas].join('|')
  const prontas = guardadas.get(chave)
  if (prontas !== undefined) return prontas
  const deCada = new Map<string, readonly Carimbo[]>()
  for (const [i, tinta] of tintas.entries()) for (const [f, feitio] of usadas.entries()) {
    const familia: Carimbo[] = []
    for (let k = 0; k < QUANTAS[feitio]; k += 1) {
      const c = carimbo(feitio, 500 + i * 31 + f * 211 + k * 7, tinta)
      if (c !== null) familia.push(c)
      await respiro()
    }
    deCada.set(`${i}${feitio}`, familia)
  }
  const novas: Copas = {
    por(x, res, tinta, feitio, qual, a, b, r) {
      const familia = deCada.get(`${tinta}${feitio}`)
      const c = familia?.[Math.min(familia.length - 1, Math.floor(qual * familia.length))]
      if (c === undefined) return
      const t = r * ALCANCE
      x.drawImage(t * res * 2 < TROCA_EM ? c.pequeno : c.grande, a - t, b - t, t * 2, t * 2)
    },
  }
  guardadas.clear()
  guardadas.set(chave, novas)
  return novas
}
