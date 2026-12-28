/** A TINTA DO BONECO: os tons e a bola que a roupa de sempre (`desenhoDoBoneco.ts`) e a de hoje (`trajeDeHoje.ts`) dividem. */

/** A cor `hex` puxada para o preto (k < 0) ou para o branco (k > 0), de -1 a 1. */
export function tom(hex: string, k: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  const alvo = k < 0 ? 0 : 255
  const f = Math.min(1, Math.abs(k))
  const canal = (c: number): number => Math.round(c + (alvo - c) * f)
  return `rgb(${canal(n >> 16)},${canal((n >> 8) & 255)},${canal(n & 255)})`
}
/** O contorno do estilo: o tom escuro da própria cor. */
export const contorno = (hex: string): string => tom(hex, -0.66)
export const VOLTA = Math.PI * 2

export function bola(q: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  q.beginPath()
  q.arc(x, y, r, 0, VOLTA)
}
