// O acaso com semente: a mesma semente dá a mesma loja, a mesma conversa e o mesmo leilão.

/** Junta números e textos num número só, para semear cada passo sem guardar o estado do sorteio. */
export function misturar(...partes) {
  let h = 0x811c9dc5
  for (const parte of partes) {
    for (const letra of String(parte)) h = Math.imul(h ^ letra.charCodeAt(0), 0x01000193)
    h = Math.imul(h ^ 0x9e37, 0x01000193)
  }
  h ^= h >>> 15
  return Math.imul(h, 0x2c1b3c6d) >>> 0
}

export function sorteio(semente) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const entre = (r, a, b) => a + (b - a) * r()
export const inteiro = (r, a, b) => Math.floor(entre(r, a, b + 1))
export const escolher = (r, lista) => lista[Math.floor(r() * lista.length)]
export const chance = (r, p) => r() < p
export const limitar = (v, a, b) => Math.min(b, Math.max(a, v))

export function embaralhar(r, lista) {
  const nova = [...lista]
  for (let i = nova.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [nova[i], nova[j]] = [nova[j], nova[i]]
  }
  return nova
}
