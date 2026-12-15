import type { Graphics } from 'pixi.js'
import type { LiquidoDaPoca, Poca } from '../types/mapa/pocas'
import { corDaPoca, LIQUIDOS_DA_POCA, raioEmPx } from '../regras/pocas'

/**
 * POÇAS DE LÍQUIDO, o desenho (`types/mapa/pocas.ts`). Parado e barato: um
 * `Graphics` só, repintado quando a lista muda, sem ticker nem textura. O mesmo
 * desenho no editor (`pocaNoEditor.ts`) e na tela do jogador
 * (`player/vista/pocasNaCena.ts`).
 *
 * MEIO-TERMO (`docs/design/ESTILO-DO-RPG.md`): borda orgânica (nunca um círculo
 * de compasso), contorno no tom escuro da própria cor (60% da luz, nunca
 * preto), a beira molhada do chão em volta, o fundo um pouco mais escuro e um
 * reflexo pequeno no líquido que brilha. A forma sai da posição e do raio,
 * nunca do id: o jogador recebe outro id e vê a mesma poça.
 */

const LADOS = 18
/** O tom escuro do contorno: a própria cor a 60% da luz (regra 1 do Meio-Termo). */
const LUZ_DO_CONTORNO = 0.6
/** O contorno mais claro do que isto vira o piso de luminância do estilo. */
const LUMINANCIA_MINIMA = 0.06
/** A largura do contorno em px do mundo: uma fração do raio, entre um piso e um teto. */
const TRACO = { porRaio: 0.05, minimo: 1, maximo: 2.5 } as const
/** Óleo e lama já são escuros e foscos: o contorno cheio pesava como um aro (volta 2 do conselho). */
const TRACO_FINO = { porRaio: 0.03, minimo: 0.75, maximo: 1.5 } as const
const CONTORNO_FINO: ReadonlySet<LiquidoDaPoca> = new Set<LiquidoDaPoca>(['oleo', 'lama'])
/** O miolo da lava: a própria cor clareada, nunca o amarelo de brasa (regra 5 do Meio-Termo). */
const MIOLO_DA_LAVA = 0.25

interface Rgb {
  r: number
  g: number
  b: number
}

function rgbDe(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function numeroDe(c: Rgb): number {
  const canal = (v: number): number => Math.max(0, Math.min(255, Math.round(v)))
  return (canal(c.r) << 16) | (canal(c.g) << 8) | canal(c.b)
}

function escurecer(c: Rgb, luz: number): Rgb {
  const piso = LUMINANCIA_MINIMA * 255
  return { r: Math.max(piso, c.r * luz), g: Math.max(piso, c.g * luz), b: Math.max(piso, c.b * luz) }
}

function clarear(c: Rgb, quanto: number): Rgb {
  return { r: c.r + (255 - c.r) * quanto, g: c.g + (255 - c.g) * quanto, b: c.b + (255 - c.b) * quanto }
}

/** Sorteio determinístico (mulberry32) semeado pela posição e pelo raio. */
function sorteioDa(poca: Pick<Poca, 'x' | 'y' | 'raio'>): () => number {
  let h = 2166136261
  for (const n of [Math.round(poca.x), Math.round(poca.y), Math.round(poca.raio * 10)]) {
    h ^= n
    h = Math.imul(h, 16777619)
  }
  let semente = h >>> 0
  return () => {
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Ponto {
  x: number
  y: number
}

/** A borda orgânica: um círculo com três ondulações suaves de fase sorteada (de 0,84 a 1,16 do raio). */
export function contornoDaPoca(poca: Pick<Poca, 'x' | 'y' | 'raio'>, grid: number): Ponto[] {
  const sorteio = sorteioDa(poca)
  const r = raioEmPx(poca, grid)
  const f1 = sorteio() * Math.PI * 2
  const f2 = sorteio() * Math.PI * 2
  const f3 = sorteio() * Math.PI * 2
  const achatado = 0.88 + sorteio() * 0.12
  const giro = sorteio() * Math.PI
  const pontos: Ponto[] = []
  for (let i = 0; i < LADOS; i++) {
    const a = (i / LADOS) * Math.PI * 2
    const k = 1 + 0.08 * Math.sin(2 * a + f1) + 0.05 * Math.sin(3 * a + f2) + 0.03 * Math.sin(5 * a + f3)
    const lx = Math.cos(a) * r * k
    const ly = Math.sin(a) * r * k * achatado
    pontos.push({ x: poca.x + lx * Math.cos(giro) - ly * Math.sin(giro), y: poca.y + lx * Math.sin(giro) + ly * Math.cos(giro) })
  }
  return pontos
}

/** Traça a borda fechada e lisa (curva pelos pontos médios), encolhida para `escala` em volta de `centro`. */
function tracarBorda(g: Graphics, pontos: readonly Ponto[], centro: Ponto, escala: number, desvio: Ponto = { x: 0, y: 0 }): void {
  const p = (i: number): Ponto => {
    const ponto = pontos[(i + pontos.length) % pontos.length] ?? centro
    return { x: centro.x + (ponto.x - centro.x) * escala + desvio.x, y: centro.y + (ponto.y - centro.y) * escala + desvio.y }
  }
  const meio = (a: Ponto, b: Ponto): Ponto => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const inicio = meio(p(-1), p(0))
  g.moveTo(inicio.x, inicio.y)
  for (let i = 0; i < pontos.length; i++) {
    const fim = meio(p(i), p(i + 1))
    const ctrl = p(i)
    g.quadraticCurveTo(ctrl.x, ctrl.y, fim.x, fim.y)
  }
  g.closePath()
}

export interface OpcoesDoDesenhoDasPocas {
  grid: number
  /** Só no editor: a poça "Oculta para jogadores" aparece esmaecida para o mestre. */
  esmaecerSecretas?: boolean
}

function desenharUma(g: Graphics, poca: Poca, opcoes: OpcoesDoDesenhoDasPocas): void {
  const dados = LIQUIDOS_DA_POCA[poca.liquido]
  const base = rgbDe(corDaPoca(poca))
  const r = raioEmPx(poca, opcoes.grid)
  const centro = { x: poca.x, y: poca.y }
  const borda = contornoDaPoca(poca, opcoes.grid)
  const opaco = opcoes.esmaecerSecretas === true && poca.secret === true ? 0.45 : 1
  const corpo = poca.liquido === 'agua' ? 0.78 : 0.92

  // A beira molhada do chão, um pouco além da borda.
  tracarBorda(g, borda, centro, 1.1)
  g.fill({ color: numeroDe(escurecer(base, 0.55)), alpha: 0.16 * opaco })
  // O corpo e o contorno no tom escuro da própria cor.
  tracarBorda(g, borda, centro, 1)
  g.fill({ color: numeroDe(base), alpha: corpo * opaco })
  const traco = CONTORNO_FINO.has(poca.liquido) ? TRACO_FINO : TRACO
  g.stroke({ width: Math.min(traco.maximo, Math.max(traco.minimo, r * traco.porRaio)), color: numeroDe(escurecer(base, LUZ_DO_CONTORNO)), alpha: 0.9 * opaco })
  // O fundo: mais escuro na água e no sangue; na lava, o miolo um pouco mais claro, da própria cor (sem amarelo estourado).
  const lava = poca.liquido === 'lava'
  const fundo = lava ? clarear(base, MIOLO_DA_LAVA) : escurecer(base, 0.8)
  tracarBorda(g, borda, centro, 0.6, { x: r * 0.05, y: r * 0.07 })
  g.fill({ color: numeroDe(fundo), alpha: (lava ? 0.6 : 0.32) * opaco })

  if (dados.brilho) {
    // O reflexo: uma risca clara no alto à esquerda e um ponto, pequenos (sem estourar no zoom 100%).
    const reflexo = numeroDe(clarear(base, 0.6))
    g.ellipse(poca.x - r * 0.3, poca.y - r * 0.32, r * 0.24, r * 0.09)
    g.fill({ color: reflexo, alpha: 0.5 * opaco })
    g.circle(poca.x - r * 0.04, poca.y - r * 0.42, Math.max(0.8, r * 0.045))
    g.fill({ color: reflexo, alpha: 0.6 * opaco })
    return
  }
  // A lama é fosca: três torrões mais escuros, sorteados pela posição.
  const sorteio = sorteioDa({ x: poca.x + 7, y: poca.y + 11, raio: poca.raio })
  const torrao = numeroDe(escurecer(base, 0.72))
  for (let i = 0; i < 3; i++) {
    const a = sorteio() * Math.PI * 2
    const d = r * (0.2 + sorteio() * 0.4)
    g.circle(poca.x + Math.cos(a) * d, poca.y + Math.sin(a) * d, r * (0.07 + sorteio() * 0.06))
  }
  g.fill({ color: torrao, alpha: 0.45 * opaco })
}

/** Repinta todas as poças no `Graphics`, na ordem da lista (a última por cima). */
export function desenharPocas(g: Graphics, pocas: readonly Poca[] | undefined, opcoes: OpcoesDoDesenhoDasPocas): void {
  g.clear()
  if (pocas === undefined) return
  for (const poca of pocas) desenharUma(g, poca, opcoes)
}
