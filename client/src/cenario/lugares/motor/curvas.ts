// CURVAS E SORTEIO, sem tela. As três curvas são as do programa: sair (tudo o que chega), andar (o que atravessa a tela) e gaveta.
export const prende = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x))
export const mistura = (a: number, b: number, u: number): number => a + (b - a) * u
/** Quanto de [a, b] já passou no instante `u`. */
export const trecho = (u: number, a: number, b: number): number => prende((u - a) / (b - a))
export const suave = (x: number): number => { const t = prende(x); return t * t * (3 - 2 * t) }

function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const [cx, cy] = [3 * x1, 3 * y1]
  const [bx, by] = [3 * (x2 - x1) - cx, 3 * (y2 - y1) - cy]
  const [ax, ay] = [1 - cx - bx, 1 - cy - by]
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let [baixo, alto, t] = [0, 1, x]
    for (let i = 0; i < 26; i++) { if (((ax * t + bx) * t + cx) * t < x) baixo = t; else alto = t; t = (baixo + alto) / 2 }
    return ((ay * t + by) * t + cy) * t
  }
}
export const sair = bezier(0.23, 1, 0.32, 1)
export const andar = bezier(0.77, 0, 0.175, 1)
export const gaveta = bezier(0.32, 0.72, 0, 1)
/** Coisa que cai: acelera até bater. Só para peso de verdade (pedra, placa), nunca para a tela. */
export const cair = (x: number): number => prende(x) ** 2.2
/** Mola que passa um pouco do ponto e assenta: 0 em 0, 1 no fim. `voltas` = quantas vezes balança. */
export const mola = (x: number, voltas = 2, freio = 5): number => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-freio * x) * Math.cos(voltas * Math.PI * 2 * x) * (1 - x))
/** Sobe depressa e desce devagar: o pico em `pico`. */
export const estouro = (u: number, inicio: number, pico: number, fim: number): number => (u <= inicio || u >= fim ? 0 : u < pico ? sair((u - inicio) / (pico - inicio)) : 1 - suave((u - pico) / (fim - pico)))

/** Sorteio com semente: a mesma animação é sempre igual. */
export const sorteio = (n: number) => (): number => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export const corDe = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
