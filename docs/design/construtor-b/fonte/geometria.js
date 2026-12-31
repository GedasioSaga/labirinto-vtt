/** Formas e índices da mesa: o que está perto de um ponto, o contorno de um rabisco do pincel, medidas de polígono. */
import { caixaDosPontos, cantosDoRetangulo, comprimento, curto, dentroDoContorno, distanciaAoTrecho, enxugar, entre } from '../../cidades/fonte/contas.js'

export const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
export const alargar = ([a, b, c, d], f) => [a - f, b - f, c + f, d + f]
export const juntarCaixas = (lista) => lista.reduce((s, c) => (s ? [Math.min(s[0], c[0]), Math.min(s[1], c[1]), Math.max(s[2], c[2]), Math.max(s[3], c[3])] : c), null)
export const roda = (x, y, r, n = 20) => Array.from({ length: n }, (_, k) => [curto(x + Math.cos((k / n) * Math.PI * 2) * r), curto(y + Math.sin((k / n) * Math.PI * 2) * r)])

/** Índice em casas de `lado` quadrados. `perto` chama `f` uma vez por coisa e para quando ela devolve `true`. */
export class Grade {
  constructor(lado = 10) {
    this.lado = lado
    this.casas = new Map()
    this.vez = 0
  }

  por(caixa, coisa) {
    const l = this.lado
    const no = { coisa, vez: 0 }
    for (let i = Math.floor(caixa[0] / l); i <= Math.floor(caixa[2] / l); i += 1) for (let j = Math.floor(caixa[1] / l); j <= Math.floor(caixa[3] / l); j += 1) {
      const k = i * 4096 + j
      const lista = this.casas.get(k)
      if (lista) lista.push(no)
      else this.casas.set(k, [no])
    }
  }

  perto(x0, y0, x1, y1, f) {
    this.vez += 1
    const { lado: l, vez } = this
    for (let i = Math.floor(x0 / l); i <= Math.floor(x1 / l); i += 1) for (let j = Math.floor(y0 / l); j <= Math.floor(y1 / l); j += 1) {
      const lista = this.casas.get(i * 4096 + j)
      if (!lista) continue
      for (const no of lista) {
        if (no.vez === vez) continue
        no.vez = vez
        if (f(no.coisa)) return true
      }
    }
    return false
  }
}

export function areaDoPoligono(p) {
  let s = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return Math.abs(s) / 2
}
export function centroDoPoligono(p) {
  let [x, y, s] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const c = p[j][0] * p[i][1] - p[i][0] * p[j][1]
    x += (p[j][0] + p[i][0]) * c
    y += (p[j][1] + p[i][1]) * c
    s += c
  }
  if (Math.abs(s) < 1e-6) return [p[0][0], p[0][1]]
  return [x / (3 * s), y / (3 * s)]
}
/** Para onde o polígono é comprido, em radianos. */
export function eixoDoPoligono(p) {
  const [cx, cy] = centroDoPoligono(p)
  let [xx, yy, xy] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const l = comprimento(p[i][0] - p[j][0], p[i][1] - p[j][1])
    const [dx, dy] = [(p[i][0] + p[j][0]) / 2 - cx, (p[i][1] + p[j][1]) / 2 - cy]
    xx += dx * dx * l
    yy += dy * dy * l
    xy += dx * dy * l
  }
  return 0.5 * Math.atan2(2 * xy, xx - yy)
}

/** Uma malha de 1 quadrado em volta de uma caixa; nasce com `valor`. */
export function novaMalha1([x0, y0, x1, y1], valor = 0) {
  const M = { x0: Math.floor(x0), y0: Math.floor(y0), L: 0, A: 0, m: null }
  M.L = Math.ceil(x1) - M.x0 + 1
  M.A = Math.ceil(y1) - M.y0 + 1
  M.m = new Uint8Array(M.L * M.A).fill(valor)
  return M
}
export function pintarPoligono(M, p, f) {
  const cx = caixaDosPontos(p)
  for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) {
    const y = M.y0 + j + 0.5
    const xs = []
    for (let i = 0, k = p.length - 1; i < p.length; k = i, i += 1) if (p[i][1] > y !== p[k][1] > y) xs.push(p[k][0] + ((y - p[k][1]) * (p[i][0] - p[k][0])) / (p[i][1] - p[k][1]))
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) for (let i = Math.max(0, Math.ceil(xs[t] - M.x0 - 0.5)); i <= Math.min(M.L - 1, Math.floor(xs[t + 1] - M.x0 - 0.5)); i += 1) f(j * M.L + i)
  }
}
export function pintarTraco(M, linha, raio, f) {
  for (let k = linha.length > 1 ? 1 : 0; k < linha.length; k += 1) {
    const [a, b] = [linha[Math.max(0, k - 1)], linha[k]]
    const cx = caixaDosPontos([a, b], raio)
    for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) for (let i = Math.max(0, Math.floor(cx[0] - M.x0)); i <= Math.min(M.L - 1, Math.ceil(cx[2] - M.x0)); i += 1) {
      const d = distanciaAoTrecho(M.x0 + i + 0.5, M.y0 + j + 0.5, a[0], a[1], b[0], b[1])
      if (d <= raio) f(j * M.L + i, d)
    }
  }
}
export const casaDaMalha = (M, x, y) => {
  const [i, j] = [Math.floor(x - M.x0), Math.floor(y - M.y0)]
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}

/** O maior contorno do que está marcado (1) na malha, já enxuto. Buraco no meio não conta. */
export function contornoDaMalha(M, tolerancia = 0.75) {
  const { L, A, m } = M
  const sai = new Map()
  const aresta = (ax, ay, bx, by) => {
    const k = ay * (L + 1) + ax
    const lista = sai.get(k)
    if (lista) lista.push(by * (L + 1) + bx)
    else sai.set(k, [by * (L + 1) + bx])
  }
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) {
    if (m[j * L + i] !== 1) continue
    if (j === 0 || m[(j - 1) * L + i] !== 1) aresta(i, j, i + 1, j)
    if (i === L - 1 || m[j * L + i + 1] !== 1) aresta(i + 1, j, i + 1, j + 1)
    if (j === A - 1 || m[(j + 1) * L + i] !== 1) aresta(i + 1, j + 1, i, j + 1)
    if (i === 0 || m[j * L + i - 1] !== 1) aresta(i, j + 1, i, j)
  }
  let melhor = null
  for (const [inicio, lista] of sai) while (lista.length) {
    const volta = []
    let aqui = inicio
    do {
      volta.push([M.x0 + (aqui % (L + 1)), M.y0 + Math.floor(aqui / (L + 1))])
      const saidas = sai.get(aqui)
      if (!saidas || !saidas.length) break
      aqui = saidas.pop()
    } while (aqui !== inicio)
    const area = areaDoPoligono(volta)
    if (!melhor || area > melhor.area) melhor = { area, volta }
  }
  if (!melhor || melhor.area < 3) return null
  // O meio de cada degrau tira a cara de escada antes de enxugar.
  const v = melhor.volta
  const macio = v.map((a, i) => { const b = v[(i + 1) % v.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] })
  return enxugarVolta(macio, tolerancia)
}

/** Enxuga um contorno fechado sem repetir o primeiro ponto no fim. */
export function enxugarVolta(p, tolerancia) {
  if (p.length < 5) return p.map(([x, y]) => [curto(x), curto(y)])
  let longe = 0
  for (let i = 1; i < p.length; i += 1) if (comprimento(p[i][0] - p[0][0], p[i][1] - p[0][1]) > comprimento(p[longe][0] - p[0][0], p[longe][1] - p[0][1])) longe = i
  const a = enxugar(p.slice(0, longe + 1), tolerancia)
  const b = enxugar([...p.slice(longe), p[0]], tolerancia)
  return [...a.slice(0, -1), ...b.slice(0, -1)].map(([x, y]) => [curto(x), curto(y)])
}

/** O rabisco à mão vira um contorno que se puxa: poucos pontos, sem perder a forma. */
export function formaAMao(traco) {
  let t = 0.9
  let p = enxugarVolta(traco, t)
  while (p.length > 22 && t < 6) p = enxugarVolta(traco, (t *= 1.35))
  return p
}

/** `faz` 1 junta a mancha do pincel ao contorno, 0 tira. Devolve o contorno novo, ou `null` se não sobrou nada. */
export function mudarComPincel(contorno, traco, raio, faz) {
  const M = novaMalha1(alargar(juntarCaixas([...(contorno ? [caixaDosPontos(contorno)] : []), caixaDosPontos(traco, raio)]), 2))
  if (contorno) pintarPoligono(M, contorno, (q) => { M.m[q] = 1 })
  pintarTraco(M, traco, raio, (q) => { M.m[q] = faz })
  return contornoDaMalha(M, 0.9)
}

export const dentroDoRetangulo = (x, y, r) => {
  const [co, si] = [Math.cos(r.giro), Math.sin(r.giro)]
  const [dx, dy] = [x - r.x, y - r.y]
  return Math.abs(dx * co + dy * si) <= r.w / 2 && Math.abs(dy * co - dx * si) <= r.d / 2
}
/** Do ponto à beira do retângulo girado; 0 dentro. */
export function longeDoRetangulo(x, y, r) {
  const [co, si] = [Math.cos(r.giro), Math.sin(r.giro)]
  const [dx, dy] = [x - r.x, y - r.y]
  return comprimento(Math.max(0, Math.abs(dx * co + dy * si) - r.w / 2), Math.max(0, Math.abs(dy * co - dx * si) - r.d / 2))
}
const cantosFeitos = new WeakMap()
/** Os quatro cantos de uma casa ou de uma peça com medida; guardados, porque a casa nunca muda no lugar. */
export function cantosDe(c) {
  let P = cantosFeitos.get(c)
  if (!P) cantosFeitos.set(c, (P = cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d)))
  return P
}
/** O meio da frente da casa: é onde fica a porta. */
export const portaDe = (c, fora = 0) => [c.x - Math.sin(c.giro) * (c.d / 2 + fora), c.y + Math.cos(c.giro) * (c.d / 2 + fora)]

export const girarPonto = ([x, y], [cx, cy], a) => {
  const [co, si] = [Math.cos(a), Math.sin(a)]
  return [curto(cx + (x - cx) * co - (y - cy) * si), curto(cy + (x - cx) * si + (y - cy) * co)]
}
export const naVolta = (a) => { const v = a % (Math.PI * 2); return Math.round((v < 0 ? v + Math.PI * 2 : v) * 1000) / 1000 }
export const poligonoTocaCaixa = (p, c) => tocam(caixaDosPontos(p), c) && (p.some(([x, y]) => x > c[0] && x < c[2] && y > c[1] && y < c[3]) || dentroDoContorno(p, (c[0] + c[2]) / 2, (c[1] + c[3]) / 2) || p.some((a, i) => { const b = p[(i + 1) % p.length]; return cruzaCaixa(a, b, c) }))
function cruzaCaixa(a, b, [x0, y0, x1, y1]) {
  let [t0, t1] = [0, 1]
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false } else {
      const r = q / p
      if (p < 0) t0 = Math.max(t0, r)
      else t1 = Math.min(t1, r)
    }
  }
  return t0 <= t1
}
/** Onde duas linhas diferem: a caixa dos pontos de uma que não estão na outra, ou `null` se são a mesma. */
export function caixaDaDiferenca(a, b) {
  const fora = [[a, b], [b, a]].flatMap(([p, q]) => p.filter((v, i) => {
    let d = Infinity
    for (let k = 1; k < q.length && d > 0.04; k += 1) d = Math.min(d, distanciaAoTrecho(v[0], v[1], q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]))
    if (d > 0.04) return true
    // O trecho reto comprido pode mudar sem que a ponta mude.
    const n = p[i + 1]
    if (!n) return false
    const [mx, my] = [(v[0] + n[0]) / 2, (v[1] + n[1]) / 2]
    let m = Infinity
    for (let k = 1; k < q.length && m > 0.04; k += 1) m = Math.min(m, distanciaAoTrecho(mx, my, q[k - 1][0], q[k - 1][1], q[k][0], q[k][1]))
    return m > 0.04
  }).flatMap((v) => { const i = p.indexOf(v); return [v, p[i + 1] || v, p[i - 1] || v] }))
  return fora.length ? caixaDosPontos(fora) : null
}
export const encostarNoMapa = (estado, x, y, folga = 0) => [entre(x, folga, estado.largura - folga), entre(y, folga, estado.altura - folga)]
