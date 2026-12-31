import type { Wall } from '../types/map'

/**
 * A CADEIA SUAVE (31/12/2026): os pedaços de uma parede curva, juntos de novo para o desenho. Quem junta é a GEOMETRIA (uma parede acaba onde a
 * outra começa, com uma dobra pequena), e não a marca `Wall.curva`: a jogadora não recebe a marca, e desenha a mesma linha contínua com os
 * pedaços que já viu.
 */

type Segmento = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** Até esta dobra duas paredes são a mesma linha suave. A conta da curva não passa de 14° por pedaço (`regras/paredeCurva/conta.ts`). */
const DOBRA_MAXIMA = (16 * Math.PI) / 180

/** Abaixo disto são duas paredes na mesma reta, que já se desenham como hoje, cada uma por si. */
const DOBRA_MINIMA = 1e-4

const PERTO = 1e-6

/** A dobra entre duas direções é a de uma linha suave? Recebe as duas direções no MESMO sentido de quem anda. */
export function dobraSuave(adx: number, ady: number, bdx: number, bdy: number): boolean {
  const dobra = Math.abs(Math.atan2(adx * bdy - ady * bdx, adx * bdx + ady * bdy))
  return dobra > DOBRA_MINIMA && dobra <= DOBRA_MAXIMA
}

/** `b` continua `a` numa linha suave. */
export function juntaSuave(a: Segmento, b: Segmento): boolean {
  return Math.abs(a.x2 - b.x1) < PERTO && Math.abs(a.y2 - b.y1) < PERTO && dobraSuave(a.x2 - a.x1, a.y2 - a.y1, b.x2 - b.x1, b.y2 - b.y1)
}

/** O ponto como chave, na mesma precisão dos encontros: pontas gravadas do mesmo lugar são iguais. */
function chaveDoPonto(x: number, y: number): number {
  return Math.round(x * 64) * 0x4000000 + Math.round(y * 64)
}

/**
 * Junta as paredes em cadeias suaves, na ordem em que elas vieram. A que não continua em ninguém fica sozinha, como sempre. `quebra`: estilos
 * diferentes não se juntam.
 */
export function cadeiasSuaves<T extends Segmento>(walls: readonly T[], quebra: (a: T, b: T) => boolean): T[][] {
  if (walls.length < 2) return walls.map((w) => [w])
  const porComeco = new Map<number, T[]>()
  for (const w of walls) {
    const chave = chaveDoPonto(w.x1, w.y1)
    const lista = porComeco.get(chave)
    if (lista === undefined) porComeco.set(chave, [w])
    else lista.push(w)
  }
  const seguinte = new Map<T, T>()
  const temAnterior = new Set<T>()
  for (const w of walls) {
    const segue = porComeco.get(chaveDoPonto(w.x2, w.y2))?.find((outra) => outra !== w && !temAnterior.has(outra) && juntaSuave(w, outra) && !quebra(w, outra))
    if (segue === undefined) continue
    seguinte.set(w, segue)
    temAnterior.add(segue)
  }
  if (seguinte.size === 0) return walls.map((w) => [w])
  const feitas = new Set<T>()
  const cadeias: T[][] = []
  const percorrer = (inicio: T): void => {
    const cadeia: T[] = []
    for (let w: T | undefined = inicio; w !== undefined && !feitas.has(w); w = seguinte.get(w)) {
      feitas.add(w)
      cadeia.push(w)
    }
    if (cadeia.length > 0) cadeias.push(cadeia)
  }
  for (const w of walls) if (!temAnterior.has(w)) percorrer(w)
  // Sobrou quem tem anterior e seguinte: a volta fechada, que começa na primeira da lista.
  for (const w of walls) percorrer(w)
  return cadeias
}

/** A linha da cadeia, vértice a vértice. */
export function pontosDaCadeia(cadeia: readonly Segmento[]): { readonly x: number; readonly y: number }[] {
  return [{ x: cadeia[0].x1, y: cadeia[0].y1 }, ...cadeia.map((w) => ({ x: w.x2, y: w.y2 }))]
}

/** A linha paralela a `lado` px: os cantos de dentro ficam na bissetriz, e a paralela não abre nem cruza na dobra. */
export function paralelaDaCadeia(pontos: readonly { readonly x: number; readonly y: number }[], lado: number): { x: number; y: number }[] {
  const normais = pontos.slice(1).map((p, i) => {
    const comp = Math.hypot(p.x - pontos[i].x, p.y - pontos[i].y) || 1
    return { x: -(p.y - pontos[i].y) / comp, y: (p.x - pontos[i].x) / comp }
  })
  return pontos.map((p, i) => {
    const antes = normais[Math.max(0, i - 1)]
    const depois = normais[Math.min(normais.length - 1, i)]
    const escala = lado / Math.max(0.5, 1 + antes.x * depois.x + antes.y * depois.y)
    return { x: p.x + (antes.x + depois.x) * escala, y: p.y + (antes.y + depois.y) * escala }
  })
}
