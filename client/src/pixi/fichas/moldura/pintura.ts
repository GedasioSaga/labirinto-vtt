import type { IdDaMoldura } from '../../../types/mapa/visualDasFichas'
import { degrau, MATERIAIS, type CorpoDaMoldura, type PontoDaMoldura, type Rgb } from './materiais'

/**
 * A PINTURA DA MOLDURA (22/12/2026, item 33): do material (`materiais.ts`) aos pixels, vista de cima e com a luz do alto, à
 * esquerda, como o resto do mapa. Sem Pixi e sem canvas: a mesma conta serve à ficha dos dois lados, à miniatura do menu e
 * ao teste.
 */

/** De onde vem a luz: o alto, à esquerda (`DIRECAO_DA_SOMBRA`, em `lib/sombra.ts`, aponta para o outro lado). */
const LUZ = { x: -0.4, y: -0.63, z: 0.665 }
/** O que a peça recebe mesmo de costas para a luz. */
const AMBIENTE = 0.5
/** O ponto de luz do metal polido, somado à cor (0 a 255). */
const BRILHO_DO_METAL = 95
/** Teto do claro, para o metal não estourar em cima de chão claro. */
const CLARO_MAXIMO = 1.42
/** A sombra que o aro deixa na foto, em larguras da faixa. */
const SOMBRA_DE_DENTRO = { largura: 0.5, desvio: 0.16, forca: 0.5 }
/** A sombra de contato no chão. Curta: a sombra longa da ficha é do mapa (`regras/sombra`). */
const SOMBRA_DE_FORA = { largura: 0.2, desvio: 0.1, forca: 0.34 }

export interface PedidoDaMoldura {
  id: IdDaMoldura
  /** O raio de fora do aro, em px da imagem. */
  raio: number
  /** A largura da faixa, em px da imagem. */
  faixa: number
  /** A cor da ficha no friso; `null` = o friso do próprio material. */
  cor: number | null
}

export interface MolduraPintada {
  /** O lado da imagem, quadrada, com a ficha no centro. */
  lado: number
  pixels: Uint8ClampedArray<ArrayBuffer>
}

export function rgbDaCor(cor: number): Rgb {
  return [(cor >> 16) & 0xff, (cor >> 8) & 0xff, cor & 0xff]
}

/** `Math.hypot` custa várias vezes esta conta, e aqui ela roda por pixel. */
function distancia(x: number, y: number): number {
  return Math.sqrt(x * x + y * y)
}

/** Elevado a 32: o reflexo pequeno e duro do metal. */
function agudo(x: number): number {
  const x2 = x * x
  const x4 = x2 * x2
  const x8 = x4 * x4
  const x16 = x8 * x8
  return x16 * x16
}

/** A cor da ficha como tinta: um pouco para o escuro quente, senão o azul e o verde puros estouram em cima do chão. */
function esmalte(cor: Rgb): Rgb {
  return [cor[0] * 0.8 + 12, cor[1] * 0.8 + 10, cor[2] * 0.8 + 8]
}

/** O raio em que a foto termina, em px da imagem: por baixo da beira de dentro do aro. */
export function raioDaFotoNaMoldura(id: IdDaMoldura, raio: number, faixa: number): number {
  return raio - faixa * (1 - MATERIAIS[id].encaixe)
}

/** Quanto sobra em volta do raio para o enfeite e a sombra de contato, em px da imagem. */
export function folgaDaMoldura(id: IdDaMoldura, faixa: number): number {
  return Math.ceil(faixa * (Math.max(MATERIAIS[id].sobra, SOMBRA_DE_FORA.largura) + SOMBRA_DE_FORA.desvio) + 2)
}

/** O escuro atrás do personagem recortado: o tom da ficha, bem apagado, ou o do material. */
export function corDoFundo(id: IdDaMoldura, cor: number | null): Rgb {
  const base = MATERIAIS[id].fundo
  if (cor === null) return base
  const [r, g, b] = rgbDaCor(cor)
  return [base[0] * 0.55 + r * 0.3, base[1] * 0.55 + g * 0.3, base[2] * 0.55 + b * 0.3]
}

export function pintarMoldura({ id, raio, faixa, cor }: PedidoDaMoldura): MolduraPintada {
  const material = MATERIAIS[id]
  const friso = cor === null ? null : esmalte(rgbDaCor(cor))
  const folga = folgaDaMoldura(id, faixa)
  const lado = 2 * (Math.ceil(raio) + folga)
  const centro = lado / 2
  const total = lado * lado
  const meio = raio - faixa / 2
  const volta = (Math.PI * 2 * meio) / faixa
  const de = raio - faixa * (1 + material.sobra) - 2
  const ate = raio + faixa * material.sobra + 2

  const altura = new Float32Array(total)
  const cobre = new Float32Array(total)
  const cores = new Float32Array(total * 4)
  const ponto: PontoDaMoldura = { b: 0, s: 0, ang: 0, volta, x: 0, y: 0 }
  const corpo: CorpoDaMoldura = { h: 0, r: 0, g: 0, bl: 0, brilho: 0, cobre: 0 }
  for (let py = 0; py < lado; py += 1) {
    const y = py + 0.5 - centro
    for (let px = 0; px < lado; px += 1) {
      const x = px + 0.5 - centro
      const r2 = x * x + y * y
      if (r2 < de * de || r2 > ate * ate) continue
      const r = Math.sqrt(r2)
      const volteado = Math.atan2(x, -y)
      const ang = volteado < 0 ? volteado + Math.PI * 2 : volteado
      ponto.b = (r - meio) / faixa
      ponto.ang = ang
      ponto.s = (ang * meio) / faixa
      ponto.x = x / faixa
      ponto.y = y / faixa
      corpo.h = 0
      corpo.r = 0
      corpo.g = 0
      corpo.bl = 0
      corpo.brilho = 0
      corpo.cobre = 0
      material.ponto(ponto, friso, corpo)
      if (corpo.cobre <= 0) continue
      const i = py * lado + px
      altura[i] = corpo.h * corpo.cobre
      cobre[i] = Math.min(1, corpo.cobre)
      cores[i * 4] = corpo.r
      cores[i * 4 + 1] = corpo.g
      cores[i * 4 + 2] = corpo.bl
      cores[i * 4 + 3] = corpo.brilho
    }
  }

  const pixels = new Uint8ClampedArray(total * 4)
  // O brilho de um metal deitado, visto de cima: o meio do caminho entre a luz e o olho.
  const hz = Math.sqrt((1 + LUZ.z) / 2)
  const hx = LUZ.x / (2 * hz)
  const hy = LUZ.y / (2 * hz)
  const raioDeDentro = raioDaFotoNaMoldura(id, raio, faixa)
  const desvio = distancia(LUZ.x, LUZ.y)
  const miolo = raioDeDentro - faixa * (SOMBRA_DE_DENTRO.largura + SOMBRA_DE_DENTRO.desvio)
  const lx = LUZ.x / desvio
  const ly = LUZ.y / desvio
  for (let py = 0; py < lado; py += 1) {
    const y = py + 0.5 - centro
    for (let px = 0; px < lado; px += 1) {
      const i = py * lado + px
      const x = px + 0.5 - centro
      const r2 = x * x + y * y
      // O miolo da ficha (quase todo o quadro) e os cantos: nada a pintar.
      if (r2 < miolo * miolo || r2 > centro * centro) continue
      const c = cobre[i]
      // A sombra embaixo: na foto (por dentro) e no chão (por fora), puxada para longe da luz.
      let sombra = 0
      if (c < 1) {
        if (r2 < meio * meio) {
          const dentro = distancia(x + lx * faixa * SOMBRA_DE_DENTRO.desvio, y + ly * faixa * SOMBRA_DE_DENTRO.desvio)
          sombra = SOMBRA_DE_DENTRO.forca * degrau(raioDeDentro - faixa * SOMBRA_DE_DENTRO.largura, raioDeDentro + faixa * 0.1, dentro)
        } else {
          const fora = distancia(x + lx * faixa * SOMBRA_DE_FORA.desvio, y + ly * faixa * SOMBRA_DE_FORA.desvio)
          sombra = SOMBRA_DE_FORA.forca * (1 - degrau(raio - faixa * 0.1, raio + faixa * SOMBRA_DE_FORA.largura, fora))
        }
      }
      if (c <= 0) {
        if (sombra > 0) pixels[i * 4 + 3] = sombra * 255
        continue
      }
      const esquerda = px > 0 ? altura[i - 1] : 0
      const direita = px < lado - 1 ? altura[i + 1] : 0
      const cima = py > 0 ? altura[i - lado] : 0
      const baixo = py < lado - 1 ? altura[i + lado] : 0
      const nx = ((esquerda - direita) * faixa) / 2
      const ny = ((cima - baixo) * faixa) / 2
      const n = 1 / Math.sqrt(nx * nx + ny * ny + 1)
      const daLuz = Math.max(0, (nx * LUZ.x + ny * LUZ.y + LUZ.z) * n)
      const claro = Math.min(CLARO_MAXIMO, AMBIENTE + ((1 - AMBIENTE) * daLuz) / LUZ.z)
      const polido = cores[i * 4 + 3]
      const espelho = Math.max(0, (nx * hx + ny * hy + hz) * n)
      const brilho = polido > 0 ? polido * BRILHO_DO_METAL * agudo(espelho) : 0
      // A beira da peça escurece no tom dela mesma: é o contorno do estilo, nunca preto.
      const beira = 0.55 + 0.45 * degrau(0.5, 1, c)
      // Peça por cima da própria sombra, na mesma imagem.
      const alfa = c + sombra * (1 - c)
      for (let k = 0; k < 3; k += 1) {
        const cor = cores[i * 4 + k] * claro * beira + brilho * (k === 2 ? 0.82 : 1)
        pixels[i * 4 + k] = (Math.min(255, cor) * c) / alfa
      }
      pixels[i * 4 + 3] = alfa * 255
    }
  }
  return { lado, pixels }
}
