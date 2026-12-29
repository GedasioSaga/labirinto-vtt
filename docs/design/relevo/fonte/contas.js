/**
 * CONTAS do relevo: sorte com semente, distâncias, curva e ruído. Puro e sem estado. Medida em quadrados do mapa.
 * Vira `client/src/regras/relevo/` na próxima fatia, junto com `relevo.js`.
 */

/** Sorteio de 0 a 1 que depende só dos números de entrada: nunca uma fila, para mexer num canto não mudar o outro. */
export function sorte(...numeros) {
  let h = 2166136261
  for (const v of numeros) {
    h = Math.imul(h ^ (v | 0), 16777619)
    h ^= h >>> 13
  }
  h = Math.imul(h ^ (h >>> 15), 0x5bd1e995)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

export const comprimento = (x, y) => Math.sqrt(x * x + y * y)
export const entre = (v, min, max) => (v < min ? min : v > max ? max : v)
export const mistura = (a, b, t) => a + (b - a) * t
/** Duas casas decimais bastam (1/100 de quadrado) e deixam o arquivo do mapa pequeno. */
export const curto = (v) => Math.round(v * 100) / 100
/** Degrau macio de 0 a 1 entre `a` e `b`. */
export function suave(a, b, t) {
  const v = entre((t - a) / (b - a), 0, 1)
  return v * v * (3 - 2 * v)
}

export function distanciaAoTrecho(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const l = dx * dx + dy * dy
  const t = l ? entre(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0
  return comprimento(px - ax - dx * t, py - ay - dy * t)
}

export function dentroDoContorno(p, x, y) {
  let d = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    if (p[i][1] > y !== p[j][1] > y && x < p[j][0] + ((y - p[j][1]) * (p[i][0] - p[j][0])) / (p[i][1] - p[j][1])) d = !d
  }
  return d
}

export function caixaDosPontos(pontos, folga = 0) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [x, y] of pontos) {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
}
export const caixasSeTocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Tira os pontos que não mudam o traço em mais de `tolerancia` (Douglas-Peucker). */
export function enxugar(p, tolerancia) {
  if (p.length < 3) return p.slice()
  const fica = new Uint8Array(p.length)
  fica[0] = 1
  fica[p.length - 1] = 1
  const pilha = [[0, p.length - 1]]
  while (pilha.length) {
    const [a, b] = pilha.pop()
    let pior = tolerancia
    let qual = -1
    for (let i = a + 1; i < b; i += 1) {
      const d = distanciaAoTrecho(p[i][0], p[i][1], p[a][0], p[a][1], p[b][0], p[b][1])
      if (d > pior) {
        pior = d
        qual = i
      }
    }
    if (qual > 0) {
      fica[qual] = 1
      pilha.push([a, qual], [qual, b])
    }
  }
  return p.filter((_, i) => fica[i])
}

/** Linha amostrada a cada ~`passo`, reta entre os pontos. */
export function amostrar(p, passo = 1) {
  const o = [p[0]]
  for (let i = 1; i < p.length; i += 1) {
    const [ax, ay] = p[i - 1]
    const [bx, by] = p[i]
    const n = Math.max(1, Math.round(comprimento(bx - ax, by - ay) / passo))
    for (let k = 1; k <= n; k += 1) o.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
  }
  return o
}

/**
 * Curva suave que passa por todos os pontos. A tangente leva em conta o tamanho de cada trecho: com pontos desiguais
 * (traço à mão) a curva comum dá laço.
 */
export function curva(p, passo = 1) {
  if (p.length < 3) return amostrar(p, passo)
  const n = p.length
  const d = []
  for (let i = 1; i < n; i += 1) d.push(comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6)
  const tangente = (i) => {
    if (i === 0) return [(p[1][0] - p[0][0]) / d[0], (p[1][1] - p[0][1]) / d[0]]
    if (i === n - 1) return [(p[i][0] - p[i - 1][0]) / d[i - 1], (p[i][1] - p[i - 1][1]) / d[i - 1]]
    const [da, dd] = [d[i - 1], d[i]]
    return [0, 1].map((k) => (((p[i][k] - p[i - 1][k]) / da) * dd + ((p[i + 1][k] - p[i][k]) / dd) * da) / (da + dd))
  }
  const t = p.map((_, i) => tangente(i))
  const o = []
  for (let i = 0; i < n - 1; i += 1) {
    const quantos = Math.max(1, Math.round(d[i] / passo))
    for (let k = 0; k < quantos; k += 1) {
      const u = k / quantos
      const u2 = u * u
      const u3 = u2 * u
      const h = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * d[i], -2 * u3 + 3 * u2, (u3 - u2) * d[i]]
      o.push([0, 1].map((e) => h[0] * p[i][e] + h[1] * t[i][e] + h[2] * p[i + 1][e] + h[3] * t[i + 1][e]))
    }
  }
  o.push(p[n - 1])
  return o
}

// Ruído de valor em tabela, com período de 256: basta para sujar borda e variar tom.
const TABELA = new Float32Array(65536)
for (let i = 0; i < 65536; i += 1) TABELA[i] = sorte(11, i) - 0.5
/** De -0,5 a 0,5. */
export function ruido(x, y) {
  const xf = Math.floor(x)
  const yf = Math.floor(y)
  let fx = x - xf
  let fy = y - yf
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const x0 = xf & 255
  const x1 = (xf + 1) & 255
  const y0 = (yf & 255) << 8
  const y1 = ((yf + 1) & 255) << 8
  const a = TABELA[y0 + x0] + (TABELA[y0 + x1] - TABELA[y0 + x0]) * fx
  const c = TABELA[y1 + x0] + (TABELA[y1 + x1] - TABELA[y1 + x0]) * fx
  return a + (c - a) * fy
}

/** Ponto dentro de uma faixa reta de `a` a `b`: `[ao longo, de través]` em quadrados. */
export function naFaixa(a, b, x, y) {
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
  const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
  return [(x - a[0]) * ux + (y - a[1]) * uy, (y - a[1]) * ux - (x - a[0]) * uy, l]
}
