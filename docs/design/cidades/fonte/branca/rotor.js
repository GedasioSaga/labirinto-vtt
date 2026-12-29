/**
 * AS PÁS DO MOINHO numa imagem só, vista de frente: quatro pás de treliça com pano na cor dos detalhes e o cubo no meio.
 * O pintor usa a imagem parada na folha; a página gira a mesma imagem. Quem olha de cima vê as pás deitadas: achatadas
 * em `DEITADAS`, saindo da frente da torre.
 */
import { comprimento, entre, mistura, ruido } from '../contas.js'
import { suave } from '../pincel.js'

export const DEITADAS = 0.52
/** Medidas do moinho de tamanho 1, em quadrados. */
export const MOINHO = { torre: 2.7, varanda: 3.9, pas: 8.2, frente: 2.2 }
const LADO = 320
/** Cor do moinho de quem não usa o estilo branco: torre de pedra e pano cru. */
export const DE_PEDRA = { parede: [186, 178, 162], tinta: [196, 178, 146] }
const MADEIRA = [146, 118, 88]

const prontas = new Map()
/** `{ lado, pixels }` em RGBA. */
export function imagemDoRotor(tinta) {
  const chave = String(tinta)
  if (prontas.has(chave)) return prontas.get(chave)
  const pixels = new Uint8ClampedArray(LADO * LADO * 4)
  const aa = 2.4 / LADO
  for (let j = 0, q = 0; j < LADO; j += 1) {
    for (let i = 0; i < LADO; i += 1, q += 4) {
      const [x, y] = [((i + 0.5) / LADO) * 2 - 1, ((j + 0.5) / LADO) * 2 - 1]
      const r = comprimento(x, y)
      if (r > 1) continue
      const quarto = Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * 4 + 0.5) % 4
      const a = (quarto / 4) * Math.PI * 2
      const [s, v] = [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)]
      let [cor, cobre] = [null, 0]
      // O pano fica só de um lado da vara, e alarga para a ponta.
      const larga = mistura(0.19, 0.27, s)
      const noPano = Math.min(s - 0.2, 0.965 - s, v + 0.02, larga - v)
      if (noPano > -aa) {
        const ripa = Math.min(Math.abs((s * 11) % 1 - 0.5) / 11, Math.abs(v - larga * 0.52), Math.abs(noPano - 0.008))
        const dobra = 1 + ruido(s * 9, v * 26) * 0.18 - (v / larga) * 0.16
        const madeira = 1 - suave(0.006, 0.006 + aa, ripa)
        cor = tinta.map((c, k) => mistura(mistura(c, 236, 0.1) * dobra, MADEIRA[k] * 1.12, madeira * 0.85))
        cobre = suave(-aa, aa * 0.4, noPano)
      }
      const vara = Math.max(Math.abs(v) - mistura(0.024, 0.013, s), s - 0.985)
      if (vara < aa) {
        const f = 1 - suave(0, aa, vara)
        const daVara = MADEIRA.map((c) => c * (v < 0 ? 1.18 : 0.86))
        cor = cor ? cor.map((c, k) => mistura(c, daVara[k], f)) : daVara
        cobre = Math.max(cobre, f)
      }
      const cubo = r - 0.075
      if (cubo < aa) {
        const f = 1 - suave(0, aa, cubo)
        const doCubo = [206, 172, 96].map((c) => c * entre(1.12 - r * 5 + (x + y) * -2, 0.7, 1.25))
        cor = cor ? cor.map((c, k) => mistura(c, doCubo[k], f)) : doCubo
        cobre = Math.max(cobre, f)
      }
      if (!cor) continue
      for (let k = 0; k < 3; k += 1) pixels[q + k] = cor[k]
      pixels[q + 3] = cobre * 255
    }
  }
  const feita = { lado: LADO, pixels }
  prontas.set(chave, feita)
  return feita
}
