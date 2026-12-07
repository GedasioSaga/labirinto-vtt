/**
 * DADOS 3D, o acaso da ANIMAÇÃO (D-1 do plano tmp/dado-de-teste/plano.md). Só decide por onde o dado rola:
 * o VALOR vem sempre do host/motor e nunca sai daqui. Por isso é cosmético, repetível e fora do `crypto`
 * (o e2e lab-l3-devolve fixa o `crypto.getRandomValues`) e do `Math.random`.
 * A semente é o `seq` do efeito da batalha ou `sementeDoTexto(id)` da rolagem livre: mestre e jogador veem
 * o mesmo arremesso. Porte de docs/design/dado-de-teste/dados-3d.html:1060-1071.
 */

/** Um sorteio de 0 (incluso) a 1 (excluso). */
export type Acaso = () => number

export function mulberry32(semente: number): Acaso {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A k-ésima rolagem da semente: mesma semente e mesmo k = mesmo lance. */
export const acasoDaRolagem = (semente: number, k: number): Acaso => mulberry32(Math.imul(semente, 7919) + Math.imul(k + 1, 104729))

const FNV_INICIO = 0x811c9dc5
const FNV_PRIMO = 0x01000193

/** Uma semente estável de um texto (o `id` da rolagem livre): FNV-1a de 32 bits. */
export function sementeDoTexto(texto: string): number {
  let h = FNV_INICIO
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, FNV_PRIMO)
  }
  return h >>> 0
}
