import { gradiente } from '../../texturas/ruido'

/**
 * OS GOMOS DE NUVEM: o que recorta a beira de uma nuvem (e do rasgo nela por onde se vê o que está embaixo) em
 * couve-flor, sem nenhum círculo desenhado. É o mesmo feitio dos mares de fumaça (`texturas/chaos/rolosDeFumaca.ts`),
 * numa tabela pequena que dá a volta: quem usa soma os gomos à distância até a beira e lê a tabela cada vez de um
 * lugar, e nenhum recorte sai igual ao outro.
 *
 * Não é peça: não tem carimbo e não entra em tabela nenhuma.
 */

/** Pontos da tabela, de lado. Ela vale 8 casas de nuvem: são 16 pontos por casa. */
export const LADO_DOS_GOMOS = 128
const SEMENTE = 4100

/** Gomo cheio com uma dobra fina em volta, de 0 a 1: o ruído de `vezes` voltas na tabela, dobrado no valor absoluto. */
function dobrado(u: number, v: number, vezes: number, semente: number): number {
  const t = 1 - Math.min(1, Math.abs(gradiente(u * vezes, v * vezes, vezes, SEMENTE + semente)) * 1.8)
  return 1 - t * t
}

let tabela: Float32Array | null = null

/** Os gomos em três tamanhos (perto de uma casa, meia e um quarto), em torno de zero: de -0,37 a 0,3. */
export function gomosDeNuvem(): Float32Array {
  if (tabela !== null) return tabela
  const n = LADO_DOS_GOMOS
  const valores = new Float32Array(n * n)
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const [u, v] = [i / n, j / n]
      const x = u + gradiente(u * 4, v * 4, 4, SEMENTE + 1) * 0.05 + gradiente(u * 11, v * 11, 11, SEMENTE + 2) * 0.012
      const y = v + gradiente(u * 4, v * 4, 4, SEMENTE + 3) * 0.05 + gradiente(u * 11, v * 11, 11, SEMENTE + 4) * 0.012
      valores[j * n + i] = (dobrado(x, y, 7, 5) - 0.55) * 0.42 + (dobrado(x, y, 15, 6) - 0.55) * 0.2 + (dobrado(x, y, 34, 7) - 0.55) * 0.05
    }
  }
  tabela = valores
  return valores
}
