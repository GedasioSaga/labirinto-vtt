/** O acaso com semente: a mesma semente dá a mesma conversa. */

/** Junta números e textos num número só, para semear cada passo sem guardar o estado do sorteio. */
export function misturar(...partes: readonly (string | number)[]): number {
  let h = 0x811c9dc5
  for (const parte of partes) {
    for (const letra of String(parte)) h = Math.imul(h ^ letra.charCodeAt(0), 0x01000193)
    h = Math.imul(h ^ 0x9e37, 0x01000193)
  }
  h ^= h >>> 15
  return Math.imul(h, 0x2c1b3c6d) >>> 0
}

export type Sorte = () => number

export function sorteio(semente: number): Sorte {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const entre = (r: Sorte, a: number, b: number): number => a + (b - a) * r()
export const inteiro = (r: Sorte, a: number, b: number): number => Math.floor(entre(r, a, b + 1))
export const escolher = <T,>(r: Sorte, lista: readonly T[]): T => lista[Math.floor(r() * lista.length)]
export const chance = (r: Sorte, p: number): boolean => r() < p
export const limitar = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
