import type { Graphics } from 'pixi.js'
import type { Poca } from '../types/mapa/pocas'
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
/** As três ondulações da borda, em fração do raio: 2, 3 e 5 ondas por volta. */
const ONDULACAO = { duas: 0.08, tres: 0.05, cinco: 0.03 } as const
/** A borda mais longe do centro, em raios: as três ondulações somadas no mesmo ponto (o anel do editor fica fora dela). */
export const BORDA_MAXIMA_DA_POCA = 1 + (ONDULACAO.duas + ONDULACAO.tres + ONDULACAO.cinco)
/** A poça é um pouco achatada, sorteada entre `minimo` e `minimo + variacao` (1 = redonda). */
const ACHATADO = { minimo: 0.88, variacao: 0.12 } as const
/** A poça "Oculta para jogadores", esmaecida no editor do mestre. */
const ESMAECIDA = 0.45
/** A beira molhada do chão: a borda um pouco maior, na própria cor escurecida e quase transparente. */
const BEIRA = { escala: 1.1, luz: 0.55, alfa: 0.16 } as const
/** O tom escuro do contorno: a própria cor a 60% da luz (regra 1 do Meio-Termo). */
const LUZ_DO_CONTORNO = 0.6
const ALFA_DO_CONTORNO = 0.9
/** O contorno mais claro do que isto vira o piso de luminância do estilo. */
const LUMINANCIA_MINIMA = 0.06
/** A largura do contorno em px do mundo: uma fração do raio, entre um piso e um teto. */
const TRACO = { porRaio: 0.05, minimo: 1, maximo: 2.5 } as const
/** O contorno fino (`contornoFino` na tabela dos líquidos). */
const TRACO_FINO = { porRaio: 0.03, minimo: 0.75, maximo: 1.5 } as const
/** O fundo: a borda encolhida e deslocada para baixo e à direita (em raios), mais escura. */
const FUNDO = { escala: 0.6, direita: 0.05, abaixo: 0.07, luz: 0.8, alfa: 0.32 } as const
/** O miolo (`miolo` na tabela, a lava): a própria cor clareada, nunca o amarelo de brasa (regra 5 do Meio-Termo). */
const MIOLO = { clareia: 0.25, alfa: 0.6 } as const
/** O reflexo dos líquidos que brilham: uma risca e um ponto no alto à esquerda, em raios. */
const REFLEXO = {
  clareia: 0.6,
  risca: { esquerda: 0.3, acima: 0.32, largura: 0.24, altura: 0.09, alfa: 0.5 },
  ponto: { esquerda: 0.04, acima: 0.42, raio: 0.045, raioMinimo: 0.8, alfa: 0.6 },
} as const
/** Os torrões da lama: a semente desviada da da borda, a distância do centro e o tamanho sorteados, em raios. */
const TORROES = {
  quantos: 3,
  desvioDaSemente: { x: 7, y: 11 },
  luz: 0.72,
  distancia: { minimo: 0.2, variacao: 0.4 },
  raio: { minimo: 0.07, variacao: 0.06 },
  alfa: 0.45,
} as const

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
function contornoDaPoca(poca: Pick<Poca, 'x' | 'y' | 'raio'>, grid: number): Ponto[] {
  const sorteio = sorteioDa(poca)
  const r = raioEmPx(poca, grid)
  const f1 = sorteio() * Math.PI * 2
  const f2 = sorteio() * Math.PI * 2
  const f3 = sorteio() * Math.PI * 2
  const achatado = ACHATADO.minimo + sorteio() * ACHATADO.variacao
  const giro = sorteio() * Math.PI
  const pontos: Ponto[] = []
  for (let i = 0; i < LADOS; i++) {
    const a = (i / LADOS) * Math.PI * 2
    const k = 1 + ONDULACAO.duas * Math.sin(2 * a + f1) + ONDULACAO.tres * Math.sin(3 * a + f2) + ONDULACAO.cinco * Math.sin(5 * a + f3)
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
  const opaco = opcoes.esmaecerSecretas === true && poca.secret === true ? ESMAECIDA : 1

  // A beira molhada do chão, um pouco além da borda.
  tracarBorda(g, borda, centro, BEIRA.escala)
  g.fill({ color: numeroDe(escurecer(base, BEIRA.luz)), alpha: BEIRA.alfa * opaco })
  // O corpo e o contorno no tom escuro da própria cor.
  tracarBorda(g, borda, centro, 1)
  g.fill({ color: numeroDe(base), alpha: dados.corpo * opaco })
  const traco = dados.contornoFino ? TRACO_FINO : TRACO
  g.stroke({ width: Math.min(traco.maximo, Math.max(traco.minimo, r * traco.porRaio)), color: numeroDe(escurecer(base, LUZ_DO_CONTORNO)), alpha: ALFA_DO_CONTORNO * opaco })
  // O fundo: mais escuro na água e no sangue; com miolo (a lava), um pouco mais claro, da própria cor (sem amarelo estourado).
  const fundo = dados.miolo ? clarear(base, MIOLO.clareia) : escurecer(base, FUNDO.luz)
  tracarBorda(g, borda, centro, FUNDO.escala, { x: r * FUNDO.direita, y: r * FUNDO.abaixo })
  g.fill({ color: numeroDe(fundo), alpha: (dados.miolo ? MIOLO.alfa : FUNDO.alfa) * opaco })

  if (dados.brilho) {
    // O reflexo: uma risca clara no alto à esquerda e um ponto, pequenos (sem estourar no zoom 100%).
    const reflexo = numeroDe(clarear(base, REFLEXO.clareia))
    const { risca, ponto } = REFLEXO
    g.ellipse(poca.x - r * risca.esquerda, poca.y - r * risca.acima, r * risca.largura, r * risca.altura)
    g.fill({ color: reflexo, alpha: risca.alfa * opaco })
    g.circle(poca.x - r * ponto.esquerda, poca.y - r * ponto.acima, Math.max(ponto.raioMinimo, r * ponto.raio))
    g.fill({ color: reflexo, alpha: ponto.alfa * opaco })
    return
  }
  // Fosco (a lama): torrões mais escuros, sorteados pela posição.
  const sorteio = sorteioDa({ x: poca.x + TORROES.desvioDaSemente.x, y: poca.y + TORROES.desvioDaSemente.y, raio: poca.raio })
  const torrao = numeroDe(escurecer(base, TORROES.luz))
  for (let i = 0; i < TORROES.quantos; i++) {
    const a = sorteio() * Math.PI * 2
    const d = r * (TORROES.distancia.minimo + sorteio() * TORROES.distancia.variacao)
    g.circle(poca.x + Math.cos(a) * d, poca.y + Math.sin(a) * d, r * (TORROES.raio.minimo + sorteio() * TORROES.raio.variacao))
  }
  g.fill({ color: torrao, alpha: TORROES.alfa * opaco })
}

/** Repinta todas as poças no `Graphics`, na ordem da lista (a última por cima). */
export function desenharPocas(g: Graphics, pocas: readonly Poca[] | undefined, opcoes: OpcoesDoDesenhoDasPocas): void {
  g.clear()
  if (pocas === undefined) return
  for (const poca of pocas) desenharUma(g, poca, opcoes)
}
