/**
 * Sorteio determinístico por semente (mulberry32). Mesma semente, mesma sequência,
 * em qualquer máquina: é o que deixa o host e os testes reproduzirem uma partida.
 */

export type Sorteio = () => number

/** Devolve uma função que gera números em [0, 1) a partir da semente. */
export function criarSorteio(semente: number): Sorteio {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** O gerador do sistema, sem semente que alguém possa adivinhar: o do cassino. */
export const sorteioDoSistema: Sorteio = () => {
  const palavra = new Uint32Array(1)
  crypto.getRandomValues(palavra)
  return palavra[0] / 4294967296
}

/** Inteiro em [0, n). */
export function sortearInteiro(sorteio: Sorteio, n: number): number {
  return Math.floor(sorteio() * n)
}

/** Cópia embaralhada (Fisher-Yates); não mexe na lista original. */
export function embaralhar<T>(itens: readonly T[], sorteio: Sorteio): T[] {
  const copia = itens.slice()
  for (let i = copia.length - 1; i > 0; i--) {
    const j = sortearInteiro(sorteio, i + 1)
    const tmp = copia[i] as T
    copia[i] = copia[j] as T
    copia[j] = tmp
  }
  return copia
}
