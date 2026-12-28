/**
 * A FACHADA DE HOJE (28/12/2026): as paredes de tijolo, concreto e vidro, a janela de alumínio e a porta de metal e vidro. No mesmo
 * traço das antigas (`pintarFachada.ts`): cores da paleta do Meio-Termo, contorno no tom da própria peça e o hash das texturas no
 * sorteio. Tudo em casas, do topo da parede ao chão.
 */
import { contornoDoTom } from '../meioTermo/barranco'
import { PALETA_MEIO_TERMO } from '../meioTermo/paleta'
import { hash, luz, misturar, rgb, type Rgb } from '../ruido'
import { css, linha, retangulo } from './tracos'
import type { Vao } from './vaos'

const ALUMINIO = luz(rgb(PALETA_MEIO_TERMO.metal.base), 0.3)
const METAL_ESCURO = luz(rgb(PALETA_MEIO_TERMO.ferro.base), -0.3)
/** Mais claro que o vidro antigo: a janela de hoje é um pano só e reflete o céu. */
const VIDRO = luz(misturar(rgb(PALETA_MEIO_TERMO.telhaAzulClara.base), rgb(PALETA_MEIO_TERMO.ferro.base), 0.45), -0.24)
const CEU = luz(rgb(PALETA_MEIO_TERMO.telhaAzulClara.base), 0.34)
const PERSIANA = luz(rgb(PALETA_MEIO_TERMO.linho.base), -0.04)

/** O tijolo à vista, em casas: 0,26 por 0,11, com meia peça para o lado na fiada seguinte. */
const TIJOLO = { largura: 0.26, altura: 0.11, junta: 0.011 }
const QUEIMADO = 0.93

export function tijolos(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, semente: number): void {
  const { largura, altura, junta } = TIJOLO
  // A massa entre eles, por baixo: clara e puxada para a cor da parede.
  g.fillStyle = css(misturar(cor, rgb(PALETA_MEIO_TERMO.linho.base), 0.42))
  retangulo(g, 0, 0, l, a)
  for (let fiada = 0; fiada * altura < a; fiada += 1) {
    const y = fiada * altura
    for (let i = 0; ; i += 1) {
      const x = i * largura - (fiada % 2) * (largura / 2)
      if (x >= l) break
      const de = Math.max(0, x)
      const ate = Math.min(l, x + largura)
      if (ate - de < 0.05) continue
      const sorte = hash(i, fiada, semente)
      g.fillStyle = css(luz(cor, sorte > QUEIMADO ? -0.2 : (sorte - 0.5) * 0.18))
      retangulo(g, de + junta, y + junta, ate - de - 2 * junta, altura - 2 * junta, 0.012)
    }
  }
}

/** Placas de concreto: a laje de cada andar mais clara, a junta em pé, os quatro furos da forma e o escorrido da chuva. */
export function concreto(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, porAndar: number, semente: number): void {
  const placas = Math.max(1, Math.round(l / 1.5))
  const largo = l / placas
  const alto = porAndar > 0 ? porAndar : a
  const junta = luz(cor, -0.24)
  for (let andar = 0; andar * alto < a - 0.01; andar += 1) {
    const y = a - (andar + 1) * alto
    for (let i = 0; i < placas; i += 1) {
      g.fillStyle = css(luz(cor, (hash(i, andar, semente) - 0.5) * 0.09))
      retangulo(g, i * largo, y, largo, alto)
      g.fillStyle = css(junta, 0.6)
      for (const dx of [0.1, 0.9]) {
        for (const dy of [0.2, 0.86]) {
          g.beginPath()
          g.arc((i + dx) * largo, y + alto * dy, 0.018, 0, Math.PI * 2)
          g.fill()
        }
      }
      // O escorrido nasce embaixo da laje, onde a água pinga.
      const x = (i + 0.2 + hash(i, andar + 7, semente) * 0.6) * largo
      g.fillStyle = css(luz(cor, -0.4), 0.09)
      retangulo(g, x, y + alto * 0.12, 0.05 + hash(i, andar + 9, semente) * 0.07, alto * (0.3 + hash(i, andar + 11, semente) * 0.4))
    }
  }
  g.strokeStyle = css(junta, 0.75)
  g.lineWidth = 0.022
  for (let i = 1; i < placas; i += 1) linha(g, i * largo, 0, i * largo, a)
  if (porAndar <= 0) return
  for (let y = a - porAndar; y > 0.05; y -= porAndar) {
    g.fillStyle = css(luz(cor, 0.16))
    retangulo(g, 0, y - 0.055, l, 0.09)
    g.fillStyle = css(luz(cor, -0.36), 0.55)
    retangulo(g, 0, y + 0.035, l, 0.03)
  }
}

/** A parede de vidro: panos de alto a baixo em caixilho escuro, a faixa opaca da laje e o céu refletido na diagonal. */
export function panosDeVidro(g: CanvasRenderingContext2D, cor: Rgb, l: number, a: number, porAndar: number, semente: number): void {
  const colunas = Math.max(1, Math.round(l / 0.72))
  const largo = l / colunas
  const alto = porAndar > 0 ? porAndar : a
  const caixilho = luz(cor, -0.52)
  const faixa = porAndar > 0 ? 0.17 * porAndar : 0
  g.fillStyle = css(caixilho)
  retangulo(g, 0, 0, l, a)
  for (let andar = 0; andar * alto < a - 0.01; andar += 1) {
    const y = a - (andar + 1) * alto
    for (let i = 0; i < colunas; i += 1) {
      const x = i * largo + 0.018
      const sorte = hash(i, andar, semente)
      g.fillStyle = css(luz(cor, -0.36))
      retangulo(g, x, y + 0.018, largo - 0.036, faixa)
      g.fillStyle = css(luz(cor, (sorte - 0.5) * 0.2))
      retangulo(g, x, y + faixa + 0.036, largo - 0.036, alto - faixa - 0.054)
      // Uma sala em cada quatro com a persiana baixada: sem isso o prédio parece vazio.
      if (sorte < 0.25) {
        g.fillStyle = css(PERSIANA, 0.5)
        retangulo(g, x, y + faixa + 0.036, largo - 0.036, (alto - faixa) * (0.25 + sorte * 1.6))
      }
    }
  }
  const reflexo = g.createLinearGradient(0, 0, l, a)
  for (const [onde, alfa] of [[0, 0.3], [0.3, 0.05], [0.34, 0.26], [0.46, 0.24], [0.5, 0.03], [1, 0]] as const) reflexo.addColorStop(onde, css(CEU, alfa))
  g.fillStyle = reflexo
  retangulo(g, 0, 0, l, a)
}

/** O risco de céu que atravessa o vidro de canto a canto. */
function reflexoNoVidro(g: CanvasRenderingContext2D, v: Vao): void {
  g.fillStyle = css(CEU, 0.4)
  g.beginPath()
  g.moveTo(v.x, v.y + v.altura * 0.62)
  g.lineTo(v.x, v.y + v.altura * 0.2)
  g.lineTo(v.x + v.largura * 0.42, v.y)
  g.lineTo(v.x + v.largura * 0.86, v.y)
  g.closePath()
  g.fill()
}

/** Caixilho fino de alumínio e um vidro só: sem cruzeta e sem peitoril de pedra. */
export function janelaDeHoje(g: CanvasRenderingContext2D, v: Vao): void {
  g.fillStyle = css(contornoDoTom(ALUMINIO))
  retangulo(g, v.x - 0.042, v.y - 0.042, v.largura + 0.084, v.altura + 0.084, 0.02)
  g.fillStyle = css(ALUMINIO)
  retangulo(g, v.x - 0.026, v.y - 0.026, v.largura + 0.052, v.altura + 0.052, 0.012)
  g.fillStyle = css(VIDRO)
  retangulo(g, v.x, v.y, v.largura, v.altura)
  reflexoNoVidro(g, v)
  // A pingadeira: uma lâmina, e não uma pedra.
  g.fillStyle = css(luz(ALUMINIO, -0.16))
  retangulo(g, v.x - 0.045, v.y + v.altura + 0.03, v.largura + 0.09, 0.028)
}

/** Metal e vidro. A cor própria da porta no mapa pinta o metal; larga, ela abre no meio. */
export function portaDeHoje(g: CanvasRenderingContext2D, v: Vao & { readonly cor: string | null }): void {
  const metal = v.cor === null ? METAL_ESCURO : rgb(v.cor)
  g.fillStyle = css(contornoDoTom(metal))
  retangulo(g, v.x - 0.055, v.y - 0.055, v.largura + 0.11, v.altura + 0.055, 0.02)
  g.fillStyle = css(metal)
  retangulo(g, v.x, v.y, v.largura, v.altura)
  const folhas = v.largura > 1 ? 2 : 1
  const largo = v.largura / folhas
  for (let i = 0; i < folhas; i += 1) {
    const pano: Vao = { x: v.x + i * largo + 0.07, y: v.y + 0.08, largura: largo - 0.14, altura: v.altura - 0.24 }
    g.fillStyle = css(luz(VIDRO, -0.1))
    retangulo(g, pano.x, pano.y, pano.largura, pano.altura)
    reflexoNoVidro(g, pano)
    // O puxador em pé, do lado em que a folha abre: no meio, quando são duas.
    const puxador = folhas === 2 && i === 0 ? pano.x + pano.largura - 0.05 : folhas === 2 ? pano.x + 0.02 : pano.x + pano.largura - 0.06
    g.fillStyle = css(luz(ALUMINIO, 0.25))
    retangulo(g, puxador, v.y + v.altura * 0.38, 0.03, v.altura * 0.26, 0.015)
  }
  if (folhas === 2) {
    g.strokeStyle = css(contornoDoTom(metal))
    g.lineWidth = 0.03
    linha(g, v.x + v.largura / 2, v.y, v.x + v.largura / 2, v.y + v.altura)
  }
}
