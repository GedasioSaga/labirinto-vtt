/**
 * CONTAS da cidade: sorte com semente, distâncias, retângulo girado, curva e malha.
 * Puro e sem estado. Medida em quadrados do mapa. Nasceu separado de `cidade.js` só pelo
 * tamanho; os dois viram `client/src/regras/cidade/` na próxima fatia.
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

export function distanciaAoTrecho(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const l = dx * dx + dy * dy
  const t = l ? entre(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0
  return comprimento(px - ax - dx * t, py - ay - dy * t)
}

const lado = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)

/** Onde dois trechos se cruzam (`[x, y]`), ou `null`. */
export function cruzamentoDosTrechos(a, b, c, d) {
  const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0])
  if (Math.abs(den) < 1e-9) return null
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/** Distância exata de um retângulo (4 cantos) a um trecho; 0 quando se tocam. */
export function distanciaDoRetangulo(P, a, b) {
  let menor = Infinity
  let dentro = true
  for (let i = 0; i < 4; i += 1) {
    const p = P[i]
    const q = P[(i + 1) % 4]
    if (lado(p[0], p[1], q[0], q[1], a[0], a[1]) < 0) dentro = false
    if (cruzamentoDosTrechos(p, q, a, b)) return 0
    menor = Math.min(menor, distanciaAoTrecho(p[0], p[1], a[0], a[1], b[0], b[1]), distanciaAoTrecho(a[0], a[1], p[0], p[1], q[0], q[1]), distanciaAoTrecho(b[0], b[1], p[0], p[1], q[0], q[1]))
  }
  return dentro ? 0 : menor
}

export function dentroDoContorno(p, x, y) {
  let d = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    if (p[i][1] > y !== p[j][1] > y && x < p[j][0] + ((y - p[j][1]) * (p[i][0] - p[j][0])) / (p[i][1] - p[j][1])) d = !d
  }
  return d
}

/** Os 4 cantos de um retângulo girado: trás-esquerda, trás-direita, frente-direita, frente-esquerda. */
export function cantosDoRetangulo(x, y, giro, frente, fundo, folga = 0) {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  const w = frente / 2 + folga
  const d = fundo / 2 + folga
  return [
    [x - w * co + d * si, y - w * si - d * co],
    [x + w * co + d * si, y + w * si - d * co],
    [x + w * co - d * si, y + w * si + d * co],
    [x - w * co - d * si, y - w * si + d * co],
  ]
}

function separados(P, Q, folga) {
  for (let i = 0; i < 2; i += 1) {
    const nx = P[i + 1][0] - P[i][0]
    const ny = P[i + 1][1] - P[i][1]
    const l = comprimento(nx, ny)
    let a0 = Infinity
    let a1 = -Infinity
    let b0 = Infinity
    let b1 = -Infinity
    for (const p of P) {
      const t = (p[0] * nx + p[1] * ny) / l
      if (t < a0) a0 = t
      if (t > a1) a1 = t
    }
    for (const p of Q) {
      const t = (p[0] * nx + p[1] * ny) / l
      if (t < b0) b0 = t
      if (t > b1) b1 = t
    }
    if (a1 + folga <= b0 || b1 + folga <= a0) return true
  }
  return false
}

/** Dois retângulos girados se tocam (ou ficam a menos de `folga` nos eixos deles)? */
export const retangulosSeTocam = (P, Q, folga = 0) => !separados(P, Q, folga) && !separados(Q, P, folga)

export function caixaDosPontos(pontos, folga = 0) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of pontos) {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  return [x0 - folga, y0 - folga, x1 + folga, y1 + folga]
}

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
 * Curva suave que passa por todos os pontos. A tangente leva em conta o tamanho de cada trecho:
 * com pontos desiguais (traço à mão) a curva comum dá laço.
 */
export function curva(p, passo = 1.5) {
  if (p.length < 3) return amostrar(p, passo)
  const n = p.length
  const fecha = p[0][0] === p[n - 1][0] && p[0][1] === p[n - 1][1]
  const d = []
  for (let i = 1; i < n; i += 1) d.push(comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6)
  const tangente = (i) => {
    const antes = i > 0 ? i - 1 : fecha ? n - 2 : -1
    const depois = i < n - 1 ? i : fecha ? 0 : -1
    if (antes < 0) return [(p[1][0] - p[0][0]) / d[0], (p[1][1] - p[0][1]) / d[0]]
    if (depois < 0) return [(p[n - 1][0] - p[n - 2][0]) / d[n - 2], (p[n - 1][1] - p[n - 2][1]) / d[n - 2]]
    const da = d[antes]
    const dd = d[depois]
    return [0, 1].map((k) => (((p[antes + 1][k] - p[antes][k]) / da) * dd + ((p[depois + 1][k] - p[depois][k]) / dd) * da) / (da + dd))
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

/** Índice em blocos de `lado` quadrados: "quem está perto daqui" sem percorrer a cidade. */
export class Blocos {
  constructor(tamanho = 12) {
    this.tamanho = tamanho
    this.blocos = new Map()
    this.lidos = new Map()
  }

  por([x0, y0, x1, y1], coisa) {
    if (this.lidos.size) this.lidos.clear()
    const l = this.tamanho
    for (let i = Math.floor(x0 / l); i <= Math.floor(x1 / l); i += 1) {
      for (let j = Math.floor(y0 / l); j <= Math.floor(y1 / l); j += 1) {
        const k = i * 4096 + j
        const lista = this.blocos.get(k)
        if (lista) lista.push(coisa)
        else this.blocos.set(k, [coisa])
      }
    }
  }

  perto([x0, y0, x1, y1]) {
    const l = this.tamanho
    const i0 = Math.floor(x0 / l)
    const i1 = Math.floor(x1 / l)
    const j0 = Math.floor(y0 / l)
    const j1 = Math.floor(y1 / l)
    if (i0 === i1 && j0 === j1) return this.blocos.get(i0 * 4096 + j0) || []
    // Quem procura lugar pergunta mil vezes pelos mesmos blocos: a lista junta fica guardada até entrar coisa nova.
    const chave = i1 - i0 < 64 && j1 - j0 < 64 ? ((i0 * 4096 + j0) * 64 + i1 - i0) * 64 + j1 - j0 : null
    const pronta = chave !== null && this.lidos.get(chave)
    if (pronta) return pronta
    const o = new Set()
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) for (const c of this.blocos.get(i * 4096 + j) || []) o.add(c)
    const lista = [...o]
    if (chave !== null) this.lidos.set(chave, lista)
    return lista
  }
}

/** O que cada meio quadrado da malha tem. */
export const LIVRE = 0
export const FORA = 1
export const RUA = 2
export const CASA = 3
export const MURO = 4
export const RESERVADO = 5

/** Malha de meio quadrado: recusa barata antes da conta exata. Nasce toda `FORA`. */
export function novaMalha([x0, y0, x1, y1]) {
  const m = { x0: Math.floor(x0), y0: Math.floor(y0), L: 0, A: 0, m: null }
  m.L = (Math.ceil(x1) - m.x0) * 2
  m.A = (Math.ceil(y1) - m.y0) * 2
  m.m = new Uint8Array(m.L * m.A).fill(FORA)
  return m
}

export function naMalha(M, x, y) {
  const i = Math.floor((x - M.x0) * 2)
  const j = Math.floor((y - M.y0) * 2)
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? FORA : M.m[j * M.L + i]
}

/** Chama `f(índice)` em cada meio quadrado com o centro dentro do contorno. */
export function varrerContorno(M, p, f) {
  const cx = caixaDosPontos(p)
  const j0 = Math.max(0, Math.floor((cx[1] - M.y0) * 2))
  const j1 = Math.min(M.A - 1, Math.ceil((cx[3] - M.y0) * 2))
  for (let j = j0; j <= j1; j += 1) {
    const y = M.y0 + (j + 0.5) / 2
    const xs = []
    for (let i = 0, k = p.length - 1; i < p.length; k = i, i += 1) {
      if (p[i][1] > y !== p[k][1] > y) xs.push(p[k][0] + ((y - p[k][1]) * (p[i][0] - p[k][0])) / (p[i][1] - p[k][1]))
    }
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) {
      const ate = Math.min(M.L - 1, Math.ceil((xs[t + 1] - M.x0) * 2 - 0.5) - 1)
      for (let i = Math.max(0, Math.ceil((xs[t] - M.x0) * 2 - 0.5)); i <= ate; i += 1) f(j * M.L + i)
    }
  }
}

/** Chama `f(índice)` em cada meio quadrado a até `raio` da linha. */
export function varrerLinha(M, linha, raio, f) {
  for (let k = 1; k < linha.length; k += 1) {
    const [ax, ay] = linha[k - 1]
    const [bx, by] = linha[k]
    const cx = caixaDosPontos([linha[k - 1], linha[k]], raio)
    const j1 = Math.min(M.A - 1, Math.ceil((cx[3] - M.y0) * 2))
    const i1 = Math.min(M.L - 1, Math.ceil((cx[2] - M.x0) * 2))
    for (let j = Math.max(0, Math.floor((cx[1] - M.y0) * 2)); j <= j1; j += 1) {
      for (let i = Math.max(0, Math.floor((cx[0] - M.x0) * 2)); i <= i1; i += 1) {
        if (distanciaAoTrecho(M.x0 + (i + 0.5) / 2, M.y0 + (j + 0.5) / 2, ax, ay, bx, by) <= raio) f(j * M.L + i)
      }
    }
  }
}

/** Ponto e direção a `s` quadrados do começo de uma linha. */
export function medirLinha(linha) {
  const acumulado = [0]
  for (let i = 1; i < linha.length; i += 1) acumulado.push(acumulado[i - 1] + comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]))
  let i = 1
  return {
    total: acumulado[acumulado.length - 1],
    em(s) {
      // Volta um trecho por vez: recomeçar do primeiro fazia a conta de uma rua comprida crescer ao quadrado.
      if (acumulado[i - 1] > s) while (i > 1 && acumulado[i - 1] >= s) i -= 1
      while (i < linha.length - 1 && acumulado[i] < s) i += 1
      const t = (s - acumulado[i - 1]) / (acumulado[i] - acumulado[i - 1] || 1)
      return [mistura(linha[i - 1][0], linha[i][0], t), mistura(linha[i - 1][1], linha[i][1], t)]
    },
  }
}

/** O ponto da linha mais perto de (x, y): `{ x, y, d }`. */
export function pontoMaisPerto(linha, x, y) {
  const melhor = { x: linha[0][0], y: linha[0][1], d: Infinity }
  for (let i = 1; i < linha.length; i += 1) {
    const [ax, ay] = linha[i - 1]
    const dx = linha[i][0] - ax
    const dy = linha[i][1] - ay
    const l = dx * dx + dy * dy
    const t = l ? entre(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0
    const d = comprimento(x - ax - dx * t, y - ay - dy * t)
    if (d < melhor.d) {
      melhor.x = ax + dx * t
      melhor.y = ay + dy * t
      melhor.d = d
    }
  }
  return melhor
}

const TABELA = new Float32Array(65536)
for (let i = 0; i < 65536; i += 1) TABELA[i] = sorte(11, i) - 0.5
/** Ruído de valor em tabela, de -0,5 a 0,5, com período de 256: basta para sujar borda e variar tom. */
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
  const a = TABELA[y0 + x0]
  const c = TABELA[y1 + x0]
  return mistura(a + (TABELA[y0 + x1] - a) * fx, c + (TABELA[y1 + x1] - c) * fx, fy)
}
