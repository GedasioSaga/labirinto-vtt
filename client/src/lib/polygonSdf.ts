/**
 * Distância assinada a polígono simples (negativa dentro), rápida para
 * polígono de muitos vértices — o caso de peça vetorizada de imagem, com
 * centenas de arestas. Força bruta custa O(arestas) por amostra; aqui as
 * arestas ficam num índice de células:
 * - sinal: regra par-ímpar só com as arestas da faixa horizontal do ponto;
 * - distância: busca em anéis de células a partir da célula do ponto, parando
 *   quando nenhuma aresta mais distante pode ser a mais próxima.
 * Longe da borda (além de `MAX_RINGS` células) devolve um LIMITE INFERIOR do
 * módulo, com o sinal certo — suficiente para o motor (floorSdf.ts), que só
 * precisa de valor exato perto da borda.
 */

export interface PolygonDistance {
  /**
   * `alcance`: quem pergunta precisa do número certo até esta distância da
   * borda (a grade grossa de `floorAmostras.ts`, que pula o miolo da sala
   * grande). Sem ele, o limite inferior vem com os `MAX_RINGS` de sempre.
   */
  (x: number, y: number, alcance?: number): number
  /** Daqui para cima, sem `alcance`, o módulo é só limite inferior. `Infinity`: sempre exato. */
  readonly limite: number
}

interface Vertex {
  x: number
  y: number
}

/** Até aqui a força bruta ganha do índice. */
const BRUTE_FORCE_MAX_VERTICES = 24
/** Anéis de células examinados antes de desistir e devolver o limite inferior. */
const MAX_RINGS = 4
/**
 * A partir deste anel a aresta mais perto está a uma célula inteira do ponto:
 * o lado (dentro ou fora) é o mesmo na célula toda, sem arredondamento que o
 * mude, e fica guardado.
 */
const ANEL_DO_LADO_GUARDADO = 2
/** Folga do quadrado na poda: muito acima do erro de arredondamento dele (~1e-15) e abaixo de qualquer diferença real. */
const FOLGA_DO_QUADRADO = 1 + 1e-9

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const ex = bx - ax
  const ey = by - ay
  const wx = px - ax
  const wy = py - ay
  const lengthSq = ex * ex + ey * ey
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * ex + wy * ey) / lengthSq))
  return Math.hypot(wx - ex * t, wy - ey * t)
}

/** A mesma distância ao quadrado, só para pular a aresta que não ganha da melhor: a raiz (`Math.hypot`) é o que pesa. */
function segmentDistanceSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const ex = bx - ax
  const ey = by - ay
  const wx = px - ax
  const wy = py - ay
  const lengthSq = ex * ex + ey * ey
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * ex + wy * ey) / lengthSq))
  const dx = wx - ex * t
  const dy = wy - ey * t
  return dx * dx + dy * dy
}

function crosses(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
  return (ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax
}

export function polygonDistanceBrute(px: number, py: number, vertices: Vertex[]): number {
  let best = Infinity
  let bestSq = Infinity
  let inside = false
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[j]
    const b = vertices[i]
    const sq = segmentDistanceSq(px, py, a.x, a.y, b.x, b.y)
    if (!(sq > bestSq * FOLGA_DO_QUADRADO)) {
      best = Math.min(best, segmentDistance(px, py, a.x, a.y, b.x, b.y))
      bestSq = Math.min(bestSq, sq)
    }
    if (crosses(px, py, a.x, a.y, b.x, b.y)) inside = !inside
  }
  return inside ? -best : best
}

/**
 * De cada célula, em quantos anéis está a célula com aresta mais perto (0 = ela
 * mesma). Duas varridas, o vizinho de cima e o de baixo: é a distância de rei
 * do xadrez, a mesma contagem dos anéis da busca.
 */
function aneisAteAAresta(cells: readonly (readonly number[])[], cols: number, rows: number): Uint16Array {
  const LONGE = 0xffff
  const aneis = new Uint16Array(cols * rows)
  const perto = (c: number, r: number): number => (c < 0 || r < 0 || c >= cols || r >= rows ? LONGE : aneis[r * cols + c])
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = r * cols + c
      aneis[k] = cells[k].length > 0 ? 0 : Math.min(LONGE, 1 + Math.min(perto(c - 1, r), perto(c - 1, r - 1), perto(c, r - 1), perto(c + 1, r - 1)))
    }
  }
  for (let r = rows - 1; r >= 0; r -= 1) {
    for (let c = cols - 1; c >= 0; c -= 1) {
      const k = r * cols + c
      aneis[k] = Math.min(aneis[k], 1 + Math.min(perto(c + 1, r), perto(c + 1, r + 1), perto(c, r + 1), perto(c - 1, r + 1)))
    }
  }
  return aneis
}

export function createPolygonDistance(vertices: Vertex[]): PolygonDistance {
  const n = vertices.length
  if (n < 3) return Object.assign(() => Infinity, { limite: Infinity })
  if (n <= BRUTE_FORCE_MAX_VERTICES) return Object.assign((x: number, y: number) => polygonDistanceBrute(x, y, vertices), { limite: Infinity })

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const v of vertices) {
    minX = Math.min(minX, v.x)
    minY = Math.min(minY, v.y)
    maxX = Math.max(maxX, v.x)
    maxY = Math.max(maxY, v.y)
  }
  // ~2 arestas por célula em média, com piso para polígono minúsculo.
  const cell = Math.max(4, Math.sqrt(((maxX - minX + 1) * (maxY - minY + 1)) / n) * 2)
  const margin = cell * (MAX_RINGS + 1)
  const originX = minX - margin
  const originY = minY - margin
  const cols = Math.ceil((maxX - minX + 2 * margin) / cell) + 1
  const rows = Math.ceil((maxY - minY + 2 * margin) / cell) + 1

  const ax = new Float64Array(n)
  const ay = new Float64Array(n)
  const bx = new Float64Array(n)
  const by = new Float64Array(n)
  const cells: number[][] = Array.from({ length: cols * rows }, () => [])
  const rowEdges: number[][] = Array.from({ length: rows }, () => [])
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    ax[i] = vertices[j].x
    ay[i] = vertices[j].y
    bx[i] = vertices[i].x
    by[i] = vertices[i].y
    const c0 = Math.floor((Math.min(ax[i], bx[i]) - originX) / cell)
    const c1 = Math.floor((Math.max(ax[i], bx[i]) - originX) / cell)
    const r0 = Math.floor((Math.min(ay[i], by[i]) - originY) / cell)
    const r1 = Math.floor((Math.max(ay[i], by[i]) - originY) / cell)
    for (let r = r0; r <= r1; r += 1) {
      rowEdges[r].push(i)
      for (let c = c0; c <= c1; c += 1) cells[r * cols + c].push(i)
    }
  }

  const aneis = aneisAteAAresta(cells, cols, rows)
  /** O lado da célula sem aresta por perto: 0 = ainda não perguntado, -1 dentro, 1 fora. */
  const lados = new Int8Array(cols * rows)

  const distancia = (x: number, y: number, alcance = 0): number => {
    const ci = Math.floor((x - originX) / cell)
    const cj = Math.floor((y - originY) / cell)
    // Fora do índice (só acontece com folga de ruído muito grande): força bruta, sempre correta.
    if (ci < 0 || cj < 0 || ci >= cols || cj >= rows) return polygonDistanceBrute(x, y, vertices)

    const k = cj * cols + ci
    const primeiro = aneis[k]
    let inside = lados[k] < 0
    if (lados[k] === 0) {
      for (const e of rowEdges[cj]) {
        if (crosses(x, y, ax[e], ay[e], bx[e], by[e])) inside = !inside
      }
      if (primeiro >= ANEL_DO_LADO_GUARDADO) lados[k] = inside ? -1 : 1
    }

    const maxRings = Math.max(MAX_RINGS, Math.ceil(alcance / cell))
    let best = Infinity
    let bestSq = Infinity
    // Os anéis antes do primeiro estão vazios: a busca começa nele.
    for (let ring = primeiro; ring <= maxRings; ring += 1) {
      for (let r = cj - ring; r <= cj + ring; r += 1) {
        if (r < 0 || r >= rows) continue
        const edgeOfRing = r === cj - ring || r === cj + ring
        for (let c = ci - ring; c <= ci + ring; c += edgeOfRing ? 1 : 2 * ring) {
          if (c >= 0 && c < cols) {
            for (const e of cells[r * cols + c]) {
              const sq = segmentDistanceSq(x, y, ax[e], ay[e], bx[e], by[e])
              if (sq > bestSq * FOLGA_DO_QUADRADO) continue
              best = Math.min(best, segmentDistance(x, y, ax[e], ay[e], bx[e], by[e]))
              bestSq = Math.min(bestSq, sq)
            }
          }
          if (ring === 0) break
        }
      }
      // Toda aresta ainda não vista está a pelo menos `ring * cell` do ponto.
      if (best <= ring * cell) break
    }
    const magnitude = Math.min(best, maxRings * cell)
    return inside ? -magnitude : magnitude
  }
  return Object.assign(distancia, { limite: MAX_RINGS * cell })
}
