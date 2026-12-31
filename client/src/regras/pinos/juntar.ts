/**
 * JUNTAR EM MONTE: pinos que se atropelam na tela viram um monte com número. A conta é em casas do mapa, e não em pixels: arrastar o mapa nunca
 * muda um monte, só o zoom muda. A ordem da lista também não importa. A mesma conta no mestre e na jogadora.
 */
export interface PinoNoLugar {
  id: string
  x: number
  y: number
}
/** Um monte (ou um pino sozinho), no meio dos seus. */
export interface MonteDePinos {
  ids: string[]
  x: number
  y: number
}

/** Quantos pixels cada pino precisa em volta para não atropelar o vizinho. */
const ESPACO = 50
/** Com mais pinos que isto, o raio cresce: melhor sessenta montes que se leem do que cento e tantos de dois em dois. */
const MESA_CHEIA = 110
/** Acima disto o leque não cabe na tela: o toque aproxima o mapa. */
export const TETO_DO_LEQUE = 14

/** Os degraus do zoom: a conta só se refaz ao passar de um para outro. `escala` = pixels por casa. */
export const degrauDoZoom = (escala: number): number => 2 ** (Math.floor(Math.log2(escala) * 3) / 3)
/** O raio de um monte, em casas. */
export const raioDoMonte = (escala: number, quantos: number): number => (ESPACO / escala) * Math.min(1.7, Math.max(1, Math.sqrt(quantos / MESA_CHEIA)))

/** `pinos` e `raio` em casas. Quem está em `soltos` (aberto, escolhido, arrastado) nunca entra em monte. */
export function juntar(pinos: readonly PinoNoLugar[], raio: number, soltos: ReadonlySet<string> = new Set()): MonteDePinos[] {
  const lista = [...pinos].sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1))
  const grade = new Map<string, PinoNoLugar[]>()
  for (const p of lista) {
    if (soltos.has(p.id)) continue
    const casa = `${Math.floor(p.x / raio)},${Math.floor(p.y / raio)}`
    const vizinhos = grade.get(casa)
    if (vizinhos === undefined) grade.set(casa, [p])
    else vizinhos.push(p)
  }
  const levado = new Set<string>()
  const montes: MonteDePinos[] = []
  for (const p of lista) {
    if (levado.has(p.id)) continue
    levado.add(p.id)
    if (soltos.has(p.id)) {
      montes.push({ ids: [p.id], x: p.x, y: p.y })
      continue
    }
    const membros = [p]
    const [i, j] = [Math.floor(p.x / raio), Math.floor(p.y / raio)]
    for (let v = j - 1; v <= j + 1; v += 1) {
      for (let u = i - 1; u <= i + 1; u += 1) {
        for (const q of grade.get(`${u},${v}`) ?? []) {
          if (levado.has(q.id) || Math.hypot(q.x - p.x, q.y - p.y) >= raio) continue
          levado.add(q.id)
          membros.push(q)
        }
      }
    }
    const soma = membros.reduce((s, m) => ({ x: s.x + m.x, y: s.y + m.y }), { x: 0, y: 0 })
    montes.push({ ids: membros.map((m) => m.id), x: soma.x / membros.length, y: soma.y / membros.length })
  }
  return montes
}

/** O leque: onde fica cada pino do monte aberto, em pixels a partir do meio. Até 9 num arco por cima; mais que isso, em caracol. */
export function leque(n: number): [number, number][] {
  if (n <= 9) {
    const r = Math.max(78, n * 19)
    const vao = Math.min(Math.PI * 1.1, n * 0.62)
    return Array.from({ length: n }, (_, i): [number, number] => {
      const a = -Math.PI / 2 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * vao)
      return [Math.cos(a) * r, Math.sin(a) * r]
    })
  }
  const pontos: [number, number][] = []
  let a = -Math.PI / 2
  for (let i = 0; i < n; i += 1) {
    const r = 74 + i * 7.5
    pontos.push([Math.cos(a) * r, Math.sin(a) * r])
    a += 58 / r
  }
  return pontos
}
