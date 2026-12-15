import { css, type DefinicaoDeCarimbo, type Rgb } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteio } from './_beiraMole'

/**
 * Peixes mortos: de três a cinco peixes boiando de barriga para cima na água
 * envenenada, cinza-lilás e sem ferida (morreram da água, não de bicho). Cada
 * um deitado de lado no espelho d'água, rolado com a barriga clara para o
 * alto: o dorso escuro de um lado, a barriga pálida do outro, a linha do
 * opérculo atrás da cabeça, o olho fechado num risco e a boca entreaberta. As
 * nadadeiras são finas e translúcidas, a água aparece por elas. Em volta do
 * corpo, na linha da água, um halo roxo fino (o composto que gruda na pele) e,
 * embaixo, a água escurece onde o corpo afunda.
 *
 * Fica rente à água: sem sombra. O giro dá o rumo da correnteza (os peixes
 * tendem a ele) e troca o desenho; a luz não gira.
 */

/** O corpo: o cinza-lilás do peixe morto, a barriga pálida e o dorso escuro. */
const CORPO: Rgb = [143, 135, 150]
const BARRIGA: Rgb = [158, 151, 164]
const DORSO: Rgb = [86, 78, 96]
const LUZ_DO_CORPO: Rgb = [176, 170, 182]
/** O contorno e os riscos (olho, opérculo, boca): a cor do corpo escurecida. */
const CONTORNO: Rgb = [68, 61, 78]
const OLHO: Rgb = [42, 36, 50]
/** As nadadeiras, finas: o cinza do corpo um pouco mais escuro, com a água por trás. */
const NADADEIRA: Rgb = [112, 103, 122]
/** O halo na linha da água: o roxo do composto, mais claro que a água. */
const HALO: Rgb = [150, 108, 180]
/** A água que escurece embaixo do corpo. */
const FUNDO: Rgb = [33, 20, 45]

/** O espelho d'água visto de cima e um pouco de frente (o da poça). */
const ACHATA = 0.62
/** O meio do grupo, na tela: um nada acima do ponto posto no mapa. */
const MEIO_Y = -0.2
const RAIO_DO_GRUPO = 0.22
const ANGULO_DE_OURO = 2.39996
/** O comprido dos peixes, em unidades (1 unidade = o tamanho do carimbo, 1,07 a 1,33 casa no mapa): de 0,25 a 0,5 casa no 1,2. */
const MENOR = 0.21
const MAIOR = 0.42

interface Peixe {
  readonly x: number
  readonly y: number
  /** O comprido, o rumo da cabeça (no espelho d'água) e o lado em que a barriga fica (+1 ou -1). */
  readonly comprido: number
  readonly rumo: number
  readonly lado: number
  /** A altura do corpo, em compridos (o peixe mais redondo ou mais esguio). */
  readonly alto: number
  /** A cauda caída para um lado e a boca aberta, de 0 a 1. */
  readonly torto: number
  readonly boca: number
}

function montarPeixes(giro: number, s: number): Peixe[] {
  const quantos = 3 + Math.floor(sorteio(s, 1) * 2.99)
  const peixes: Peixe[] = []
  for (let k = 0; k < quantos; k += 1) {
    const t = (k + 0.5) / quantos
    const r = RAIO_DO_GRUPO * Math.sqrt(t) * (0.75 + 0.45 * sorteio(s, 10 + k))
    const a = giro * 0.7 + k * ANGULO_DE_OURO + (sorteio(s, 20 + k) - 0.5) * 0.8
    peixes.push({
      x: Math.cos(a) * r * 1.1,
      y: MEIO_Y + Math.sin(a) * r * ACHATA,
      comprido: MENOR + (MAIOR - MENOR) * (k === 0 ? 0.75 + 0.25 * sorteio(s, 30) : sorteio(s, 30 + k)),
      // Metade segue a correnteza (o giro), metade gira solta.
      rumo: (sorteio(s, 40 + k) < 0.5 ? giro : sorteio(s, 45 + k) * 6.28) + (sorteio(s, 50 + k) - 0.5) * 1.2,
      lado: sorteio(s, 60 + k) < 0.5 ? 1 : -1,
      alto: 0.28 + sorteio(s, 70 + k) * 0.12,
      torto: sorteio(s, 80 + k) - 0.5,
      boca: sorteio(s, 90 + k),
    })
  }
  // Peixe morto encosta no outro, mas não se empilha: os que se cobrem muito são afastados (no espelho d'água).
  for (let volta = 0; volta < 4; volta += 1) {
    for (let i = 0; i < peixes.length; i += 1) {
      for (let j = i + 1; j < peixes.length; j += 1) {
        const [p, q] = [peixes[i], peixes[j]]
        const dx = q.x - p.x
        const dy = (q.y - p.y) / ACHATA
        const d = Math.hypot(dx, dy) || 1e-3
        const minimo = (p.comprido + q.comprido) * 0.36
        if (d >= minimo) continue
        const empurra = (minimo - d) / 2
        peixes[i] = { ...p, x: p.x - (dx / d) * empurra, y: p.y - (dy / d) * empurra * ACHATA }
        peixes[j] = { ...q, x: q.x + (dx / d) * empurra, y: q.y + (dy / d) * empurra * ACHATA }
      }
    }
  }
  return peixes.sort((p, q) => p.y - q.y)
}

/** O corpo, com a cabeça em +x e a barriga em +y: o perfil de um peixe de escamas lisas. */
function caminhoDoCorpo(g: CanvasRenderingContext2D, c: number, h: number, boca: number): void {
  const abre = 0.015 + 0.035 * boca
  g.beginPath()
  g.moveTo(0.5 * c, -abre * c)
  g.bezierCurveTo(0.44 * c, -0.36 * h, 0.22 * c, -0.52 * h, 0.04 * c, -0.5 * h)
  g.bezierCurveTo(-0.16 * c, -0.47 * h, -0.27 * c, -0.22 * h, -0.34 * c, -0.11 * h)
  g.lineTo(-0.37 * c, -0.09 * h)
  g.lineTo(-0.37 * c, 0.09 * h)
  g.lineTo(-0.34 * c, 0.11 * h)
  g.bezierCurveTo(-0.24 * c, 0.3 * h, -0.08 * c, 0.53 * h, 0.12 * c, 0.5 * h)
  g.bezierCurveTo(0.3 * c, 0.47 * h, 0.44 * c, 0.3 * h, 0.5 * c, abre * c)
  g.lineTo(0.465 * c, 0)
  g.closePath()
}

/** A cauda em forquilha, caída para um lado. */
function caminhoDaCauda(g: CanvasRenderingContext2D, c: number, h: number, torto: number): void {
  const cai = torto * 0.12 * h
  g.beginPath()
  g.moveTo(-0.35 * c, -0.08 * h)
  g.quadraticCurveTo(-0.43 * c, -0.2 * h + cai, -0.52 * c, -0.4 * h + cai)
  g.quadraticCurveTo(-0.47 * c, -0.08 * h + cai, -0.44 * c, cai)
  g.quadraticCurveTo(-0.47 * c, 0.1 * h + cai, -0.51 * c, 0.37 * h + cai)
  g.quadraticCurveTo(-0.43 * c, 0.2 * h + cai, -0.35 * c, 0.08 * h)
  g.closePath()
}

/** As nadadeiras de cima e de baixo, e a peitoral que deita no flanco. */
function caminhoDasNadadeiras(g: CanvasRenderingContext2D, c: number, h: number): void {
  g.beginPath()
  // A dorsal, ao longo do dorso.
  g.moveTo(0.1 * c, -0.49 * h)
  g.quadraticCurveTo(-0.02 * c, -0.78 * h, -0.2 * c, -0.62 * h)
  g.lineTo(-0.22 * c, -0.36 * h)
  g.closePath()
  // As pélvicas, em par, espetadas para fora da barriga: é o que diz que ele boia de barriga para cima.
  g.moveTo(0.1 * c, 0.4 * h)
  g.quadraticCurveTo(0.02 * c, 0.86 * h, -0.07 * c, 0.78 * h)
  g.lineTo(-0.02 * c, 0.42 * h)
  g.closePath()
  g.moveTo(0.05 * c, 0.42 * h)
  g.quadraticCurveTo(-0.05 * c, 0.72 * h, -0.12 * c, 0.6 * h)
  g.lineTo(-0.05 * c, 0.4 * h)
  g.closePath()
  // A anal, embaixo, perto da cauda.
  g.moveTo(-0.1 * c, 0.46 * h)
  g.quadraticCurveTo(-0.2 * c, 0.66 * h, -0.27 * c, 0.5 * h)
  g.lineTo(-0.26 * c, 0.27 * h)
  g.closePath()
}

function caminhoDaPeitoral(g: CanvasRenderingContext2D, c: number, h: number): void {
  g.beginPath()
  g.moveTo(0.22 * c, 0.08 * h)
  g.quadraticCurveTo(0.08 * c, 0.34 * h, 0.04 * c, 0.24 * h)
  g.quadraticCurveTo(0.06 * c, 0.1 * h, 0.2 * c, -0.02 * h)
  g.closePath()
}

function oval(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  g.beginPath()
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  g.fill()
}

/** Põe o peixe no espelho d'água: (x, y) na tela, achatado, a cabeça no rumo e a barriga no lado dele. */
function noLugar(g: CanvasRenderingContext2D, p: Peixe, dx = 0, dy = 0): void {
  g.translate(p.x + dx, p.y + dy)
  g.scale(1, ACHATA)
  g.rotate(p.rumo)
  g.scale(1, p.lado)
}

function desenharPeixe(g: CanvasRenderingContext2D, p: Peixe): void {
  const c = p.comprido
  const h = c * p.alto
  // A luz no desenho do peixe: o rumo dela desfeito do giro e do lado (o achatado quase não muda o lado).
  const lx = (-LUZ_X * Math.cos(p.rumo) - LUZ_Y * Math.sin(p.rumo)) * 1
  const ly = (LUZ_X * Math.sin(p.rumo) - LUZ_Y * Math.cos(p.rumo)) * p.lado

  // A água escurece embaixo do corpo, um nada para baixo e para a direita.
  g.save()
  noLugar(g, p, 0.012, 0.016)
  g.fillStyle = css(FUNDO, 0.32)
  caminhoDoCorpo(g, c * 1.04, h * 1.1, p.boca)
  g.fill()
  g.restore()

  g.save()
  noLugar(g, p)
  // O halo na linha da água: um fio roxo em volta do corpo, por baixo de tudo.
  g.strokeStyle = css(HALO, 0.62)
  g.lineWidth = 0.05 * c
  g.lineJoin = 'round'
  caminhoDoCorpo(g, c, h, p.boca)
  g.stroke()
  // Cauda e nadadeiras: finas, a água aparece por elas.
  g.fillStyle = css(NADADEIRA, 0.62)
  caminhoDaCauda(g, c, h, p.torto)
  g.fill()
  caminhoDasNadadeiras(g, c, h)
  g.fill()
  g.strokeStyle = css(CONTORNO, 0.45)
  g.lineWidth = 0.012 * c
  caminhoDaCauda(g, c, h, p.torto)
  g.stroke()
  // Os raios da cauda: dois de cada lado, só para a forquilha ter osso.
  g.beginPath()
  for (const lado of [-1, 1]) {
    for (const k of [0.45, 0.8]) {
      g.moveTo(-0.37 * c, lado * 0.05 * h)
      g.lineTo((-0.37 - 0.12 * k) * c, lado * (0.08 + 0.26 * k) * h + p.torto * 0.12 * h * k)
    }
  }
  g.strokeStyle = css(CONTORNO, 0.3)
  g.lineWidth = 0.008 * c
  g.stroke()

  // O corpo: o tom, o dorso escuro, a barriga pálida e a luz do lado de cima à esquerda.
  g.fillStyle = css(CORPO)
  caminhoDoCorpo(g, c, h, p.boca)
  g.fill()
  g.save()
  caminhoDoCorpo(g, c, h, p.boca)
  g.clip()
  g.fillStyle = css(DORSO, 0.75)
  oval(g, -0.02 * c, -0.5 * h, 0.5 * c, 0.42 * h)
  g.fillStyle = css(BARRIGA, 0.85)
  oval(g, 0.04 * c, 0.34 * h, 0.4 * c, 0.3 * h)
  g.fillStyle = css(LUZ_DO_CORPO, 0.3)
  oval(g, 0.08 * c + lx * 0.07 * c, 0.12 * h + ly * 0.22 * h, 0.22 * c, 0.16 * h)
  g.fillStyle = css(DORSO, 0.3)
  oval(g, 0.02 * c - lx * 0.08 * c, -ly * 0.3 * h, 0.46 * c, 0.24 * h)
  g.restore()

  // A peitoral, deitada no flanco.
  g.fillStyle = css(NADADEIRA, 0.55)
  caminhoDaPeitoral(g, c, h)
  g.fill()

  // Os riscos: o opérculo atrás da cabeça, a boca e o olho fechado.
  g.lineCap = 'round'
  g.strokeStyle = css(CONTORNO, 0.7)
  g.lineWidth = 0.014 * c
  g.beginPath()
  g.moveTo(0.27 * c, -0.4 * h)
  g.quadraticCurveTo(0.2 * c, 0, 0.27 * c, 0.4 * h)
  g.stroke()
  g.strokeStyle = css(OLHO, 0.9)
  g.lineWidth = 0.018 * c
  g.beginPath()
  g.moveTo(0.33 * c, -0.13 * h)
  g.quadraticCurveTo(0.375 * c, -0.07 * h, 0.415 * c, -0.14 * h)
  g.stroke()
  g.strokeStyle = css(LUZ_DO_CORPO, 0.5)
  g.lineWidth = 0.008 * c
  g.beginPath()
  g.moveTo(0.335 * c, -0.07 * h)
  g.quadraticCurveTo(0.375 * c, -0.01 * h, 0.41 * c, -0.08 * h)
  g.stroke()

  // O contorno, na cor do corpo escurecida.
  g.strokeStyle = css(CONTORNO, 0.6)
  g.lineWidth = 0.012 * c
  caminhoDoCorpo(g, c, h, p.boca)
  g.stroke()
  g.restore()
}

function desenhar(g: CanvasRenderingContext2D, giro: number, semente: number): void {
  for (const p of montarPeixes(giro, semente)) desenharPeixe(g, p)
}

export const carimbo: DefinicaoDeCarimbo = {
  id: 'peixes-mortos',
  nome: 'Peixes mortos',
  tamanho: 12,
  sombra: 'nenhuma',
  desenhar,
}

export const paleta: readonly Rgb[] = [CORPO, BARRIGA, DORSO, LUZ_DO_CORPO, CONTORNO, OLHO, NADADEIRA, HALO, FUNDO]
