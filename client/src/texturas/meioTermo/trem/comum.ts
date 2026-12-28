/**
 * O QUE OS CARROS DO TREM DIVIDEM NA PINTURA (28/12/2026): tons, chapas, tábuas e o engate. Tudo visto de cima, com a frente para a
 * direita e a unidade em casas; o contorno é o tom fundo da própria cor, nunca preto (`docs/design/ESTILO-DO-RPG.md`).
 *
 * O carro gira com a linha, então a luz pintada é igual dos dois lados: clara no meio do teto e funda nas beiras. A sombra no chão, que
 * tem lado, é desenhada à parte.
 */
export type Pincel = CanvasRenderingContext2D

/** Meio engate para cada lado do carro: dois carros juntos fecham o engate de uma casa. */
export const MEIO_ENGATE = 0.5
/** O tanto que os degraus e as rodas saem para os lados. */
export const SOBRA_DO_LADO = 0.25

const canais = (cor: string): [number, number, number] => [parseInt(cor.slice(1, 3), 16), parseInt(cor.slice(3, 5), 16), parseInt(cor.slice(5, 7), 16)]

/** `k` = quanto da cor `b` entra na `a`. */
export function mistura(a: string, b: string, k: number): string {
  const [ca, cb] = [canais(a), canais(b)]
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * k).toString(16).padStart(2, '0')).join('')}`
}

export function comAlfa(cor: string, alfa: number): string {
  return `rgba(${canais(cor).join(',')},${alfa})`
}

export interface Tons {
  cor: string
  luz: string
  sombra: string
  /** O contorno. */
  fundo: string
}
/** A sombra puxa para o vinho e a luz para o creme, como no resto do mapa: cor nenhuma escurece em cinza. */
export const tons = (cor: string): Tons => ({ cor, luz: mistura(cor, '#fff0d2', 0.34), sombra: mistura(cor, '#33222c', 0.38), fundo: mistura(cor, '#2b1d26', 0.66) })

export const FERRO = '#5d5a60'
export const ACO = '#a29c96'

export function sorteio(semente: number): () => number {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function caixa(g: Pincel, x: number, y: number, l: number, a: number, raio = 0.06): void {
  g.beginPath()
  g.roundRect(x, y, l, a, Math.min(raio, l / 2, a / 2))
}

export function encher(g: Pincel, dentro: string | CanvasGradient, contorno?: string, traco = 0.055): void {
  g.fillStyle = dentro
  g.fill()
  if (contorno === undefined) return
  g.strokeStyle = contorno
  g.lineWidth = traco
  g.stroke()
}

export function risco(g: Pincel, x1: number, y1: number, x2: number, y2: number, cor: string, largura: number): void {
  g.beginPath()
  g.moveTo(x1, y1)
  g.lineTo(x2, y2)
  g.strokeStyle = cor
  g.lineWidth = largura
  g.stroke()
}

export function disco(g: Pincel, x: number, y: number, raio: number): void {
  g.beginPath()
  g.arc(x, y, raio, 0, Math.PI * 2)
}

/** Uma superfície que cai para os dois lados: clara no meio, funda nas beiras. */
export function abaulado(g: Pincel, { cor, luz, sombra, fundo }: Tons, meia: number): CanvasGradient {
  const d = g.createLinearGradient(0, -meia, 0, meia)
  for (const [k, tom] of [[0, fundo], [0.1, sombra], [0.3, cor], [0.5, luz], [0.7, cor], [0.9, sombra], [1, fundo]] as const) d.addColorStop(k, tom)
  return d
}

/** O que está em volta de uma peça alta fica um pouco mais escuro. */
export function pePor(g: Pincel, desenhar: () => void, forca = 0.45, borrao = 0.16): void {
  g.save()
  g.shadowColor = `rgba(38,24,34,${forca})`
  // O borrão do canvas é em pixel, e não segue a escala.
  g.shadowBlur = borrao * g.getTransform().a
  desenhar()
  g.restore()
}

/** Poeira, ferrugem e desgaste, só por cima do que já foi pintado. */
export function gastar(g: Pincel, l: number, a: number, semente: number, forca: number): void {
  const r = sorteio(semente)
  g.save()
  g.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < l * a * 5; i += 1) {
    g.fillStyle = r() < 0.5 ? `rgba(58,38,34,${0.05 + r() * 0.1 * forca})` : `rgba(255,240,214,${0.04 + r() * 0.08 * forca})`
    disco(g, (r() - 0.5) * l, (r() - 0.5) * a, 0.03 + r() * 0.09)
    g.fill()
  }
  // A água escorre para os lados e leva a ferrugem com ela.
  for (let i = 0; i < l * 1.6; i += 1) {
    const x = (r() - 0.5) * l
    const lado = r() < 0.5 ? -1 : 1
    const de = (0.2 + r() * 0.2) * a
    risco(g, x, lado * de, x + (r() - 0.5) * 0.06, lado * a * 0.5, `rgba(96,58,40,${0.06 + r() * 0.12 * forca})`, 0.05 + r() * 0.1)
  }
  g.restore()
}

/** O que sai de baixo do carro: as pontas dos eixos dos dois truques, as mangueiras e meio engate em cada testa. */
export function porBaixo(g: Pincel, l: number, a: number): void {
  const ferro = tons(FERRO)
  for (const ponta of [-1, 1]) {
    const x = ponta * (l / 2)
    caixa(g, ponta < 0 ? x - MEIO_ENGATE : x - 0.35, -0.2, MEIO_ENGATE + 0.35, 0.4, 0.05)
    encher(g, ferro.sombra, ferro.fundo, 0.05)
    // A mão do engate, na ponta de fora.
    caixa(g, ponta < 0 ? x - MEIO_ENGATE : x + MEIO_ENGATE - 0.24, -0.28, 0.24, 0.56, 0.08)
    encher(g, ferro.cor, ferro.fundo, 0.05)
    risco(g, x, -0.34 * ponta, x + ponta * (MEIO_ENGATE - 0.02), -0.4 * ponta, comAlfa(ferro.fundo, 0.9), 0.08)
    // Dois eixos por truque, um pouco para fora do corpo.
    const truque = ponta * (l / 2 - Math.max(0.9, l * 0.14))
    for (const eixo of [-0.62, 0.62]) {
      for (const lado of [-1, 1]) {
        caixa(g, truque + eixo - 0.24, lado > 0 ? a / 2 - 0.16 : -a / 2 - 0.13, 0.48, 0.29, 0.07)
        encher(g, ferro.sombra, ferro.fundo, 0.045)
        caixa(g, truque + eixo - 0.09, lado > 0 ? a / 2 + 0.02 : -a / 2 - 0.11, 0.18, 0.09, 0.03)
        encher(g, ACO)
      }
    }
  }
}

/** Passadiço de grade: o caminho de quem anda por cima ou do lado do carro. */
export function grade(g: Pincel, x: number, y: number, l: number, a: number, cor = ACO): void {
  const t = tons(cor)
  caixa(g, x, y, l, a, 0.04)
  encher(g, t.sombra, t.fundo, 0.04)
  g.save()
  caixa(g, x, y, l, a, 0.04)
  g.clip()
  for (let i = x + 0.1; i < x + l; i += 0.17) risco(g, i, y, i, y + a, comAlfa(t.luz, 0.55), 0.06)
  risco(g, x, y + a / 2, x + l, y + a / 2, comAlfa(t.luz, 0.35), 0.05)
  g.restore()
}
