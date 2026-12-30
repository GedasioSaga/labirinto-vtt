/**
 * AS PÁS DO MOINHO numa imagem só (P46), vista de frente: quatro pás de treliça com pano na cor dos detalhes e o cubo no meio. A página
 * gira a imagem; a foto do mapa leva a mesma, parada. Quem olha de cima vê as pás deitadas: achatadas em `DEITADAS`, saindo da
 * frente da torre.
 */
import { comprimento, entre, mistura, sorte, suave } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { ruido } from '../../../regras/cidade/mar/curvas'
import { daCor } from './tom'

export const DEITADAS = 0.52
/** Medidas do moinho de tamanho 1, em casas. */
export const MOINHO = { torre: 4.2, varanda: 6, pas: 13, frente: 3.4 }
/** A que distância cai a sombra das pás, em casas. */
export const QUEDA_DAS_PAS = 3.4
const LADO = 768
/** A largura da borda lisa, na medida em que a pá tem comprimento 1. */
const AA = 2.4 / LADO
/** O moinho de quem não usa o estilo branco: torre de pedra e pano cru. */
export const DE_PEDRA: { readonly parede: Cor; readonly tinta: Cor } = { parede: [186, 178, 162], tinta: [196, 178, 146] }
const MADEIRA: Cor = [146, 118, 88]
const CUBO: Cor = [206, 172, 96]

/** Quantos radianos as pás deste moinho andam por segundo com o vento todo. Cada um no seu passo: juntos, pareceriam um relógio. */
export const giroPorSegundo = (vento: number, x: number, y: number): number => 1.7 * vento * (0.8 + sorte(151, Math.round(x), Math.round(y)) * 0.4)

export interface ImagemDoRotor {
  readonly lado: number
  /** RGBA, sem a cor vezes a opacidade. */
  readonly pixels: Uint8ClampedArray
}

const prontas = new Map<string, ImagemDoRotor>()

/** As quatro pás são a mesma girada: só uma é calculada, e a página não trava para fazer a imagem. */
export function imagemDoRotor(tinta: Cor): ImagemDoRotor {
  const chave = tinta.join()
  const pronta = prontas.get(chave)
  if (pronta !== undefined) return pronta
  const pixels = new Uint8ClampedArray(LADO * LADO * 4)
  const em = (k: number): number => ((k + 0.5) / LADO) * 2 - 1
  const por = (i: number, j: number, cor: Cor, cobre: number): void => {
    const q = (j * LADO + i) * 4
    // O que já está no pixel fica por baixo: o cubo entra por cima das varas.
    const antes = pixels[q + 3] > 0 ? 1 - cobre : 0
    for (let k = 0; k < 3; k += 1) pixels[q + k] = cor[k] * (1 - antes) + pixels[q + k] * antes
    pixels[q + 3] = Math.max(pixels[q + 3], cobre * 255)
  }
  const fim = LADO - 1
  for (let j = 0; j < LADO; j += 1) {
    for (let i = LADO / 2; i < LADO; i += 1) {
      const [s, v] = [em(i), em(j)]
      if (Math.abs(v) > s || v < -0.05 || v > 0.3 || comprimento(s, v) > 1) continue
      const pronto = pontoDaPa(s, v, tinta)
      if (pronto === null) continue
      for (const [a, b] of [[i, j], [fim - j, i], [fim - i, fim - j], [j, fim - i]]) por(a, b, pronto.cor, pronto.cobre)
    }
  }
  for (let j = Math.floor(LADO * 0.45); j < Math.ceil(LADO * 0.55); j += 1) {
    for (let i = Math.floor(LADO * 0.45); i < Math.ceil(LADO * 0.55); i += 1) {
      const [x, y] = [em(i), em(j)]
      const r = comprimento(x, y)
      const cobre = 1 - suave(0, AA, r - 0.075)
      if (cobre > 0) por(i, j, daCor(CUBO, (c) => c * entre(1.12 - r * 5 + (x + y) * -2, 0.7, 1.25)), cobre)
    }
  }
  const feita = { lado: LADO, pixels }
  prontas.set(chave, feita)
  return feita
}

/** A pá que aponta para a direita, a `s` do cubo e `v` ao lado da vara, ou `null` fora dela. */
function pontoDaPa(s: number, v: number, tinta: Cor): { readonly cor: Cor; readonly cobre: number } | null {
  let cor: Cor | null = null
  let cobre = 0
  // O pano fica só de um lado da vara, e alarga para a ponta.
  const larga = mistura(0.19, 0.27, s)
  const noPano = Math.min(s - 0.2, 0.965 - s, v + 0.02, larga - v)
  if (noPano > -AA) {
    const ripa = Math.min(Math.abs(((s * 11) % 1) - 0.5) / 11, Math.abs(v - larga * 0.52), Math.abs(noPano - 0.008))
    const dobra = 1 + ruido(s * 9, v * 26) * 0.18 - (v / larga) * 0.16
    const madeira = 1 - suave(0.006, 0.006 + AA, ripa)
    cor = daCor(tinta, (c, k) => mistura(mistura(c, 236, 0.1) * dobra, MADEIRA[k] * 1.12, madeira * 0.85))
    cobre = suave(-AA, AA * 0.4, noPano)
  }
  const vara = Math.max(Math.abs(v) - mistura(0.024, 0.013, s), s - 0.985)
  if (vara < AA) {
    const f = 1 - suave(0, AA, vara)
    const daVara = daCor(MADEIRA, (c) => c * (v < 0 ? 1.18 : 0.86))
    cor = cor === null ? daVara : daCor(cor, (c, k) => mistura(c, daVara[k], f))
    cobre = Math.max(cobre, f)
  }
  return cor === null ? null : { cor, cobre }
}
