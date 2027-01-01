/**
 * BASE DA CONTA: sorteio com semente, ruído, contorno, distância e traço. Tudo puro: sem tela, sem relógio e sem Math.random.
 * O mundo é medido em `u` (unidades do papel): a folha tem LARG por ALT, e cada malha diz quantos `u` tem a sua célula.
 */
export const LARG = 2052
export const ALT = 1440
/** Malha fina (costa e altura) e malha grossa (água, clima, reinos e caminhos). Uma célula grossa são 3 finas. */
export const FINA = { passo: 2, w: LARG / 2, h: ALT / 2 }
export const GROSSA = { passo: 6, w: LARG / 6, h: ALT / 6 }

export type Traco = Float32Array
export interface Malha { passo: number; w: number; h: number }
export interface Ruido {
  n: (x: number, y: number) => number
  fbm: (x: number, y: number, oitavas: number, ganho?: number) => number
  crista: (x: number, y: number, oitavas: number, ganho?: number) => number
}
export interface Sorte {
  (): number
  entre: (a: number, b: number) => number
  inteiro: (a: number, b: number) => number
  um: <T>(lista: readonly T[]) => T
}

/** De quantas vezes menor a quantas vezes maior fica o que ele pega do sorteio. */
export const ESCALA_MINIMA = 0.05, ESCALA_MAXIMA = 20
export const entre = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)
export const misto = (a: number, b: number, t: number): number => a + (b - a) * t
export const suave = (a: number, b: number, v: number): number => { const t = entre((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Mistura inteiros num número de 32 bits: a mesma entrada dá sempre a mesma saída, em qualquer ordem de chamada. */
export function embaralhar(a: number, b = 0, c = 0): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x2545f491); h ^= h >>> 15
  h = Math.imul(h ^ (b | 0), 0x85ebca6b); h ^= h >>> 13
  h = Math.imul(h ^ (c | 0), 0xc2b2ae35); h ^= h >>> 16
  h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 15
  return h >>> 0
}
/** Um número de 0 a 1 que só depende da semente e do lugar: mexer num canto do mundo não muda o sorteio do outro. */
export const acaso = (semente: number, x: number, y = 0): number => embaralhar(semente, x, y) / 4294967296

export function sorte(semente: number): Sorte {
  let s = embaralhar(semente, 77) || 1
  const f = () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  f.entre = (a: number, b: number) => a + (b - a) * f()
  f.inteiro = (a: number, b: number) => a + Math.floor(f() * (b - a + 1))
  f.um = <T>(lista: readonly T[]): T => lista[Math.floor(f() * lista.length)]
  return f
}

const GX = new Float32Array(16)
const GY = new Float32Array(16)
for (let i = 0; i < 16; i += 1) { GX[i] = Math.cos(i * Math.PI / 8 + 0.2) * 1.45; GY[i] = Math.sin(i * Math.PI / 8 + 0.2) * 1.45 }

/** Ruído de gradiente, de -1 a 1, com as somas de oitavas que a conta e o pintor usam. */
export function criarRuido(semente: number): Ruido {
  const p = new Uint8Array(512)
  const s = sorte(semente)
  for (let i = 0; i < 256; i += 1) p[i] = i
  for (let i = 255; i > 0; i -= 1) { const j = Math.floor(s() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t }
  for (let i = 0; i < 256; i += 1) p[256 + i] = p[i]
  const n = (x: number, y: number) => {
    const fx = Math.floor(x), fy = Math.floor(y)
    const X = fx & 255, Y = fy & 255
    const dx = x - fx, dy = y - fy
    const u = dx * dx * dx * (dx * (dx * 6 - 15) + 10), v = dy * dy * dy * (dy * (dy * 6 - 15) + 10)
    const a = p[X] + Y, b = p[X + 1] + Y
    const aa = p[a] & 15, ba = p[b] & 15, ab = p[a + 1] & 15, bb = p[b + 1] & 15
    const n00 = GX[aa] * dx + GY[aa] * dy, n10 = GX[ba] * (dx - 1) + GY[ba] * dy
    const n01 = GX[ab] * dx + GY[ab] * (dy - 1), n11 = GX[bb] * (dx - 1) + GY[bb] * (dy - 1)
    const e = n00 + (n10 - n00) * u, f = n01 + (n11 - n01) * u
    return e + (f - e) * v
  }
  const fbm = (x: number, y: number, oitavas: number, ganho = 0.5) => {
    let soma = 0, amp = 1, total = 0
    for (let o = 0; o < oitavas; o += 1) { soma += n(x, y) * amp; total += amp; amp *= ganho; x = x * 2.03 + 17.3; y = y * 2.03 - 9.1 }
    return soma / total
  }
  /** Cristas: 1 no fio da serra, 0 no vale. Cada oitava só pesa onde a anterior já é alta, e o vale fica limpo. */
  const crista = (x: number, y: number, oitavas: number, ganho = 0.5) => {
    let soma = 0, amp = 1, total = 0, peso = 1
    for (let o = 0; o < oitavas; o += 1) {
      let v = 1 - Math.abs(n(x, y)) * 1.35
      v = v < 0 ? 0 : v * v
      soma += v * amp * peso; total += amp
      peso = entre(v * 1.6, 0, 1); amp *= ganho; x = x * 2.07 + 31.7; y = y * 2.07 + 11.9
    }
    return soma / total
  }
  return { n, fbm, crista }
}

/** Fila de prioridade sobre vetores: devolve sempre o índice de menor valor. Com `vez`, o empate é de quem tem a menor. */
export class Fila {
  v: Float64Array
  i: Int32Array
  n: number
  /** O valor do último que saiu. */
  valor = 0
  vez?: ArrayLike<number>
  constructor(tamanho: number, vez?: ArrayLike<number>) { this.v = new Float64Array(tamanho); this.i = new Int32Array(tamanho); this.n = 0; this.vez = vez }
  passaNaFrente(v: number, i: number, k: number): boolean { return v < this.v[k] || (this.vez !== undefined && v === this.v[k] && this.vez[i] < this.vez[this.i[k]]) }
  por(indice: number, valor: number): void {
    if (this.n >= this.v.length) { const v = new Float64Array(this.n * 2 + 16); v.set(this.v); this.v = v; const i = new Int32Array(this.n * 2 + 16); i.set(this.i); this.i = i }
    let k = this.n; this.n += 1
    while (k > 0) { const pai = (k - 1) >> 1; if (!this.passaNaFrente(valor, indice, pai)) break; this.v[k] = this.v[pai]; this.i[k] = this.i[pai]; k = pai }
    this.v[k] = valor; this.i[k] = indice
  }
  tirar(): number {
    const saida = this.i[0]
    this.valor = this.v[0]
    this.n -= 1
    const v = this.v[this.n], i = this.i[this.n]
    let k = 0
    for (;;) {
      let f = 2 * k + 1
      if (f >= this.n) break
      if (f + 1 < this.n && this.passaNaFrente(this.v[f + 1], this.i[f + 1], f)) f += 1
      if (v === this.v[f] ? !this.vez || this.vez[i] <= this.vez[this.i[f]] : v < this.v[f]) break
      this.v[k] = this.v[f]; this.i[k] = this.i[f]; k = f
    }
    this.v[k] = v; this.i[k] = i
    return saida
  }
}

/** Distância (em células) até a célula marcada mais próxima, exata, nas duas passadas de Felzenszwalb e Huttenlocher. */
export function distancias(marcada: ArrayLike<number>, w: number, h: number): Float32Array {
  const LONGE = 1e12
  const d = new Float64Array(w * h)
  for (let i = 0; i < d.length; i += 1) d[i] = marcada[i] ? 0 : LONGE
  const n = Math.max(w, h)
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
  const linha = (inicio: number, passo: number, tam: number) => {
    for (let q = 0; q < tam; q += 1) f[q] = d[inicio + q * passo]
    let k = 0
    v[0] = 0; z[0] = -LONGE; z[1] = LONGE
    for (let q = 1; q < tam; q += 1) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
      while (k > 0 && s <= z[k]) { k -= 1; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]) }
      if (s <= z[k]) k = -1
      k += 1; v[k] = q; z[k] = k === 0 ? -LONGE : s; z[k + 1] = LONGE
    }
    k = 0
    for (let q = 0; q < tam; q += 1) { while (z[k + 1] < q) k += 1; const o = q - v[k]; d[inicio + q * passo] = o * o + f[v[k]] }
  }
  for (let x = 0; x < w; x += 1) linha(x, w, h)
  for (let y = 0; y < h; y += 1) linha(y * w, 1, w)
  const r = new Float32Array(w * h)
  for (let i = 0; i < r.length; i += 1) r[i] = Math.sqrt(d[i])
  return r
}

/**
 * Linhas fechadas onde o campo cruza o nível, em `u`, com o lado alto dentro. O campo vale no centro da célula, e fora da
 * malha conta como baixo: toda linha se fecha.
 */
export function contornos(campo: ArrayLike<number>, w: number, h: number, nivel: number, passo: number): Float32Array[] {
  const W = w + 1
  const val = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? nivel - 1e-3 - Math.abs(nivel) * 1e-6 : campo[y * w + x])
  // Aresta horizontal em (x,y)-(x+1,y) = par; vertical em (x,y)-(x,y+1) = ímpar. O vizinho de cada aresta fica guardado.
  const prox = new Int32Array((w + 2) * (h + 2) * 2).fill(-1)
  const chave = (x: number, y: number, vert: number) => ((y + 1) * (W + 1) + (x + 1)) * 2 + vert
  const ligar = (a: number, b: number) => { prox[a] = b }
  for (let y = -1; y < h; y += 1) {
    for (let x = -1; x < w; x += 1) {
      const a = val(x, y) > nivel, b = val(x + 1, y) > nivel, c = val(x + 1, y + 1) > nivel, d = val(x, y + 1) > nivel
      const k = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0)
      if (k === 0 || k === 15) continue
      const N = chave(x, y, 0), S = chave(x, y + 1, 0), O = chave(x, y, 1), L = chave(x + 1, y, 1)
      if (k === 1) ligar(O, N); else if (k === 2) ligar(N, L); else if (k === 3) ligar(O, L); else if (k === 4) ligar(L, S)
      else if (k === 6) ligar(N, S); else if (k === 7) ligar(O, S); else if (k === 8) ligar(S, O); else if (k === 9) ligar(S, N)
      else if (k === 11) ligar(S, L); else if (k === 12) ligar(L, O); else if (k === 13) ligar(L, N); else if (k === 14) ligar(N, O)
      else if (k === 5) { ligar(O, N); ligar(L, S) } else { ligar(N, L); ligar(S, O) }
    }
  }
  const aneis: Float32Array[] = []
  const ponto = (e: number): [number, number] => {
    const vert = e & 1, m = e >> 1, y = Math.floor(m / (W + 1)) - 1, x = (m % (W + 1)) - 1
    const p = val(x, y), q = vert ? val(x, y + 1) : val(x + 1, y)
    const t = entre((nivel - p) / (q - p || 1e-9), 0.02, 0.98)
    return vert ? [(x + 0.5) * passo, (y + 0.5 + t) * passo] : [(x + 0.5 + t) * passo, (y + 0.5) * passo]
  }
  for (let e = 0; e < prox.length; e += 1) {
    if (prox[e] < 0) continue
    const pts: number[] = []
    let k = e
    while (prox[k] >= 0) { const [px, py] = ponto(k); pts.push(px, py); const n = prox[k]; prox[k] = -1; k = n }
    if (pts.length >= 8) aneis.push(new Float32Array(pts))
  }
  return aneis
}

/** Corta os cantos de um traço (Chaikin). A linha nova nunca sai do lado de dentro da antiga. */
export function cortarCantos(pts: Float32Array, vezes: number, fechado: boolean): Float32Array {
  let a: Float32Array = pts
  for (let v = 0; v < vezes; v += 1) {
    const n = a.length / 2
    if (n < 3) return a
    const b: number[] = []
    if (!fechado) b.push(a[0], a[1])
    for (let i = 0; i < (fechado ? n : n - 1); i += 1) {
      const j = (i + 1) % n
      const x0 = a[2 * i], y0 = a[2 * i + 1], x1 = a[2 * j], y1 = a[2 * j + 1]
      b.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25, x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75)
    }
    if (!fechado) b.push(a[2 * n - 2], a[2 * n - 1])
    a = new Float32Array(b)
  }
  return a
}

/** Reparte um traço em passos iguais. */
export function repartir(pts: ArrayLike<number>, passo: number): Float32Array {
  const saida: number[] = [pts[0], pts[1]]
  let falta = passo
  for (let i = 2; i < pts.length; i += 2) {
    let x0 = pts[i - 2], y0 = pts[i - 1]
    const x1 = pts[i], y1 = pts[i + 1]
    let d = Math.hypot(x1 - x0, y1 - y0)
    while (d >= falta) { const t = falta / d; x0 += (x1 - x0) * t; y0 += (y1 - y0) * t; saida.push(x0, y0); d -= falta; falta = passo }
    falta -= d
  }
  const n = saida.length
  if (Math.hypot(saida[n - 2] - pts[pts.length - 2], saida[n - 1] - pts[pts.length - 1]) > passo * 0.3) saida.push(pts[pts.length - 2], pts[pts.length - 1])
  return new Float32Array(saida)
}

export function comprimento(pts: ArrayLike<number>): number {
  let s = 0
  for (let i = 2; i < pts.length; i += 2) s += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])
  return s
}

/** Distância de um ponto ao traço, e quanto do traço já passou (0 a 1) no lugar mais perto. */
export function aoTraco(pts: ArrayLike<number>, x: number, y: number): [number, number] {
  let melhor = Infinity, onde = 0
  const n = pts.length / 2
  if (n === 1) return [Math.hypot(x - pts[0], y - pts[1]), 0]
  for (let i = 0; i < n - 1; i += 1) {
    const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2] - ax, by = pts[2 * i + 3] - ay
    const t = entre(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1)
    const d = Math.hypot(x - ax - bx * t, y - ay - by * t)
    if (d < melhor) { melhor = d; onde = (i + t) / (n - 1) }
  }
  return [melhor, onde]
}

/**
 * Chama `f(indice, distancia, quanto)` em cada célula da malha a menos de `raio` do traço. Vai trecho por trecho e só no
 * pedaço de cada um: uma serra comprida na diagonal não varre a folha inteira.
 */
export function noTraco(pts: ArrayLike<number>, raio: number, malha: Malha, f: (indice: number, distancia: number, quanto: number) => void): void {
  const { passo, w, h } = malha
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]) }
  const col = (v: number) => entre(Math.floor(v / passo), 0, w - 1), lin = (v: number) => entre(Math.floor(v / passo), 0, h - 1)
  const A = col(x0 - raio), B = col(x1 + raio), C = lin(y0 - raio), D = lin(y1 + raio), L = B - A + 1
  const dist = new Float32Array(L * (D - C + 1)).fill(Infinity), onde = new Float32Array(dist.length)
  const n = pts.length / 2, r2 = raio * raio
  for (let i = 0; i < Math.max(1, n - 1); i += 1) {
    const ax = pts[2 * i], ay = pts[2 * i + 1], k = Math.min(n - 1, i + 1), bx = pts[2 * k] - ax, by = pts[2 * k + 1] - ay, q = bx * bx + by * by || 1
    const a = col(Math.min(ax, ax + bx) - raio), b = col(Math.max(ax, ax + bx) + raio), c = lin(Math.min(ay, ay + by) - raio), d = lin(Math.max(ay, ay + by) + raio)
    for (let y = c; y <= d; y += 1) for (let x = a; x <= b; x += 1) {
      const px = (x + 0.5) * passo - ax, py = (y + 0.5) * passo - ay
      let t = (px * bx + py * by) / q
      t = t < 0 ? 0 : t > 1 ? 1 : t
      const dx = px - bx * t, dy = py - by * t, e = dx * dx + dy * dy, m = (y - C) * L + x - A
      if (e < r2 && e < dist[m]) { dist[m] = e; onde[m] = (i + t) / Math.max(1, n - 1) }
    }
  }
  for (let m = 0; m < dist.length; m += 1) if (dist[m] < r2) f((C + Math.floor(m / L)) * w + A + (m % L), Math.sqrt(dist[m]), onde[m])
}

/** Valor do campo num ponto em `u`, entre as quatro células vizinhas. */
export function amostra(campo: ArrayLike<number>, malha: Malha, x: number, y: number): number {
  const { passo, w, h } = malha
  const fx = entre(x / passo - 0.5, 0, w - 1.001), fy = entre(y / passo - 0.5, 0, h - 1.001)
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * w + i
  return (campo[k] * (1 - u) + campo[k + 1] * u) * (1 - v) + (campo[k + w] * (1 - u) + campo[k + w + 1] * u) * v
}
export const celula = (malha: Malha, x: number, y: number): number => entre(Math.floor(y / malha.passo), 0, malha.h - 1) * malha.w + entre(Math.floor(x / malha.passo), 0, malha.w - 1)

/** Borrão de caixa em duas passadas, para campos da malha. */
export function borrar(campo: Float32Array, w: number, h: number, r: number, vezes = 1): Float32Array {
  let a: Float32Array = campo
  for (let v = 0; v < vezes; v += 1) {
    const b = new Float32Array(w * h), c = new Float32Array(w * h), n = 2 * r + 1
    for (let y = 0; y < h; y += 1) {
      let s = 0
      for (let x = -r; x <= r; x += 1) s += a[y * w + entre(x, 0, w - 1)]
      for (let x = 0; x < w; x += 1) { b[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)] }
    }
    for (let x = 0; x < w; x += 1) {
      let s = 0
      for (let y = -r; y <= r; y += 1) s += b[entre(y, 0, h - 1) * w + x]
      for (let y = 0; y < h; y += 1) { c[y * w + x] = s / n; s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x] }
    }
    a = c
  }
  return a
}
