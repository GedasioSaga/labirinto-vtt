/**
 * O COMPASSO DAS LUZES: o relógio comum em que as luzes que batem junto escurecem, e o sorteio que dá a cada luz o passo
 * dela. Puro. Quem lê o ritmo do mapa é `lib/ritmoDaLuz.ts`, que reexporta o que mora aqui.
 */

/** Nenhuma luz passa disto: o limite usual para quem tem epilepsia fotossensível é 3 claros por segundo. */
export const BATIDAS_POR_SEGUNDO_MAX = 2

/** O relógio comum das luzes que batem junto: a queda de cada uma cai numa destas batidas. */
export const BATIDA_COMUM_MS = 1000 / BATIDAS_POR_SEGUNDO_MAX

/** A menor distância entre dois claros de quem não segue o relógio comum (a música tem o compasso dela). */
export const MARGEM_DA_BATIDA_MS = BATIDA_COMUM_MS

/** FNV-1a do id, em [0, 1): cada luz no seu passo, igual nas duas telas. */
export function faseDoId(id: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193)
  return (hash >>> 0) / 2 ** 32
}

export function fracao(valor: number): number {
  return valor - Math.floor(valor)
}

/** De 0 a 1 sem quina nas pontas; fora da faixa, preso nela. */
export function suave(valor: number): number {
  const p = Math.min(1, Math.max(0, valor))
  return p * p * (3 - 2 * p)
}
