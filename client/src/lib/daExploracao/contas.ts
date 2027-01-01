/**
 * Contas entre dois conjuntos de casas da MESMA grade. Nenhuma muda o que recebe, e a que não muda nada devolve o próprio objeto:
 * comparar por referência diz se algo mudou.
 */
import { blocoVazio } from './casas'
import { BYTES_DO_BLOCO, type Casas } from './formaDaMemoria'

function mesmosBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a === b) return true
  for (let i = 0; i < BYTES_DO_BLOCO; i += 1) if (a[i] !== b[i]) return false
  return true
}

export function mesmasCasas(a: Casas, b: Casas): boolean {
  if (a === b) return true
  if (a.size !== b.size) return false
  for (const [chave, bloco] of a) {
    const outro = b.get(chave)
    if (outro === undefined || !mesmosBytes(bloco, outro)) return false
  }
  return true
}

/** As casas de `a`, cada bloco passado por `conta`; o bloco que sai vazio some. */
function porBloco(a: Casas, conta: (chave: number, bloco: Uint8Array) => Uint8Array | null): Casas {
  let mudou = false
  const saida = new Map<number, Uint8Array>()
  for (const [chave, bloco] of a) {
    const novo = conta(chave, bloco)
    if (novo !== bloco) mudou = true
    if (novo !== null) saida.set(chave, novo)
  }
  return mudou ? saida : a
}

function juntarBytes(a: Uint8Array, b: Uint8Array, conta: (a: number, b: number) => number): Uint8Array | null {
  const novo = a.map((byte, i) => conta(byte, b[i]))
  if (mesmosBytes(novo, a)) return a
  return blocoVazio(novo) ? null : novo
}

/** As casas de `a` que `b` não tem. */
export function casasMenos(a: Casas, b: Casas): Casas {
  return porBloco(a, (chave, bloco) => {
    const outro = b.get(chave)
    return outro === undefined ? bloco : juntarBytes(bloco, outro, (x, y) => x & ~y)
  })
}

/** As casas que estão nos dois. */
export function casasEmComum(a: Casas, b: Casas): Casas {
  return porBloco(a, (chave, bloco) => {
    const outro = b.get(chave)
    return outro === undefined ? null : juntarBytes(bloco, outro, (x, y) => x & y)
  })
}

/** As casas de um ou do outro. */
export function casasJuntas(a: Casas, b: Casas): Casas {
  const faltam = casasMenos(b, a)
  if (faltam.size === 0) return a
  const saida = new Map(a)
  for (const [chave, bloco] of faltam) {
    const meu = a.get(chave)
    saida.set(chave, meu === undefined ? bloco : meu.map((byte, i) => byte | bloco[i]))
  }
  return saida
}
