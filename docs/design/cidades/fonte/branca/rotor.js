/**
 * AS PÁS DO MOINHO numa imagem só, vista de frente: quatro pás de treliça com pano na cor dos detalhes e o cubo no meio.
 * O pintor usa a imagem parada na folha; a página gira a mesma imagem. Quem olha de cima vê as pás deitadas: achatadas
 * em `DEITADAS`, saindo da frente da torre.
 */
import { comprimento, entre, mistura, ruido } from '../contas.js'
import { suave } from '../pincel.js'

export const DEITADAS = 0.52
/** Medidas do moinho de tamanho 1, em quadrados. */
export const MOINHO = { torre: 4.2, varanda: 6, pas: 13, frente: 3.4 }
/** A que distância cai a sombra das pás, em quadrados. */
export const QUEDA_DAS_PAS = 3.4
const LADO = 768
/** A largura da borda lisa, na medida em que a pá tem comprimento 1. */
const AA = 2.4 / LADO
/** Cor do moinho de quem não usa o estilo branco: torre de pedra e pano cru. */
export const DE_PEDRA = { parede: [186, 178, 162], tinta: [196, 178, 146] }
const MADEIRA = [146, 118, 88]

const prontas = new Map()
/** `{ lado, pixels }` em RGBA. As quatro pás são a mesma girada: só uma é calculada, e a página não trava para fazer a imagem. */
export function imagemDoRotor(tinta) {
  const chave = String(tinta)
  if (prontas.has(chave)) return prontas.get(chave)
  const pixels = new Uint8ClampedArray(LADO * LADO * 4)
  const em = (k) => ((k + 0.5) / LADO) * 2 - 1
  const por = (i, j, cor, cobre) => {
    const q = (j * LADO + i) * 4
    // O que já está no pixel fica por baixo: o cubo entra por cima das varas.
    const antes = pixels[q + 3] ? 1 - cobre : 0
    for (let k = 0; k < 3; k += 1) pixels[q + k] = cor[k] * (1 - antes) + pixels[q + k] * antes
    pixels[q + 3] = Math.max(pixels[q + 3], cobre * 255)
  }
  const FIM = LADO - 1
  for (let j = 0; j < LADO; j += 1) {
    for (let i = LADO / 2; i < LADO; i += 1) {
      const [s, v] = [em(i), em(j)]
      if (Math.abs(v) > s || v < -0.05 || v > 0.3 || comprimento(s, v) > 1) continue
      const pronto = pontoDaPa(s, v, tinta)
      if (!pronto) continue
      for (const [a, b] of [[i, j], [FIM - j, i], [FIM - i, FIM - j], [j, FIM - i]]) por(a, b, ...pronto)
    }
  }
  const [de, ate] = [Math.floor(LADO * 0.45), Math.ceil(LADO * 0.55)]
  for (let j = de; j < ate; j += 1) {
    for (let i = de; i < ate; i += 1) {
      const [x, y] = [em(i), em(j)]
      const r = comprimento(x, y)
      const cobre = 1 - suave(0, AA, r - 0.075)
      if (cobre > 0) por(i, j, [206, 172, 96].map((c) => c * entre(1.12 - r * 5 + (x + y) * -2, 0.7, 1.25)), cobre)
    }
  }
  const feita = { lado: LADO, pixels }
  prontas.set(chave, feita)
  return feita
}

/** `[cor, cobre]` da pá que aponta para a direita, a `s` do cubo e `v` ao lado da vara, ou `null` fora dela. */
function pontoDaPa(s, v, tinta) {
  let [cor, cobre] = [null, 0]
  // O pano fica só de um lado da vara, e alarga para a ponta.
  const larga = mistura(0.19, 0.27, s)
  const noPano = Math.min(s - 0.2, 0.965 - s, v + 0.02, larga - v)
  if (noPano > -AA) {
    const ripa = Math.min(Math.abs((s * 11) % 1 - 0.5) / 11, Math.abs(v - larga * 0.52), Math.abs(noPano - 0.008))
    const dobra = 1 + ruido(s * 9, v * 26) * 0.18 - (v / larga) * 0.16
    const madeira = 1 - suave(0.006, 0.006 + AA, ripa)
    cor = tinta.map((c, k) => mistura(mistura(c, 236, 0.1) * dobra, MADEIRA[k] * 1.12, madeira * 0.85))
    cobre = suave(-AA, AA * 0.4, noPano)
  }
  const vara = Math.max(Math.abs(v) - mistura(0.024, 0.013, s), s - 0.985)
  if (vara < AA) {
    const f = 1 - suave(0, AA, vara)
    const daVara = MADEIRA.map((c) => c * (v < 0 ? 1.18 : 0.86))
    cor = cor ? cor.map((c, k) => mistura(c, daVara[k], f)) : daVara
    cobre = Math.max(cobre, f)
  }
  return cor && [cor, cobre]
}
