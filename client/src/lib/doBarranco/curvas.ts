/**
 * As contas de curva do barranco (porte de `prototipo/index.html`; pontos como
 * [x, y] ou [x, y, t]): Chaikin, reamostrar e o ponto mais perto num trecho.
 * Saiu de `lib/barranco.ts` na Fase 3 do plano, sem mudar comportamento.
 */

export type Pt = number[]

export function limitar(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v
}

export function suave(t: number): number {
  const x = limitar(t, 0, 1)
  return x * x * (3 - 2 * x)
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

export function lerpP(a: Pt, b: Pt, u: number): Pt {
  const o: Pt = new Array<number>(a.length)
  for (let i = 0; i < a.length; i += 1) o[i] = a[i] + (b[i] - a[i]) * u
  return o
}

/** Corta os cantos (Chaikin): a forma fica calma sem perder o desenho. Leva junto o 3º valor. */
export function chaikin(pts: Pt[], vezes: number, fechado: boolean): Pt[] {
  let p = pts
  for (let k = 0; k < vezes; k += 1) {
    const n = p.length
    if (n < 3) return p
    const q: Pt[] = []
    if (!fechado) q.push(p[0])
    const lim = fechado ? n : n - 1
    for (let i = 0; i < lim; i += 1) {
      const a = p[i]
      const b = p[(i + 1) % n]
      q.push(lerpP(a, b, 0.25), lerpP(a, b, 0.75))
    }
    if (!fechado) q.push(p[n - 1])
    p = q
  }
  return p
}

/** Pontos a cada `passo` px ao longo do traço aberto. */
export function reamostrar(pts: Pt[], passo: number): Pt[] {
  const n = pts.length
  if (n < 2) return pts.map((p) => p.slice())
  const out: Pt[] = [pts[0].slice()]
  let resto = passo
  for (let i = 0; i < n - 1; i += 1) {
    const a = pts[i]
    const b = pts[i + 1]
    const l = dist(a, b)
    let pos = 0
    while (l - pos >= resto) {
      pos += resto
      out.push(lerpP(a, b, pos / l))
      resto = passo
    }
    resto -= l - pos
  }
  const ult = pts[n - 1]
  if (dist(out[out.length - 1], ult) > passo * 0.35) out.push(ult.slice())
  else out[out.length - 1] = ult.slice()
  return out
}

export interface MaisPerto {
  u: number
  x: number
  y: number
  d: number
}

export function maisPerto(px: number, py: number, ax: number, ay: number, bx: number, by: number): MaisPerto {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy || 1
  const u = limitar(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1)
  const x = ax + dx * u
  const y = ay + dy * u
  return { u, x, y, d: Math.hypot(px - x, py - y) }
}
