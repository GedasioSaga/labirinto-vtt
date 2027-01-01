/**
 * O ÍNDICE: "quem está perto daqui", com a saída de quem mudou. O `Blocos` das cidades só cresce; aqui um gesto tira uma casa
 * e põe outra, mil vezes, e refazer o índice inteiro a cada vez seria o gesto todo.
 */
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, distanciaDoRetangulo, dentroDoContorno, enxugar, varrerContorno, varrerLinha } from '../../cidades/fonte/contas.js'

export class Indice {
  constructor(lado = 12) {
    this.lado = lado
    this.blocos = new Map()
    this.donos = new Map()
    /** O número da pergunta: quem já entrou na resposta desta vez não entra de novo. */
    this.vez = 0
  }

  /** `dono` pode pôr várias coisas; `tirar(dono)` leva todas. */
  por(dono, caixa, coisa) {
    const l = this.lado
    const minhas = this.donos.get(dono) || []
    const ficha = { coisa, vez: 0 }
    for (let i = Math.floor(caixa[0] / l); i <= Math.floor(caixa[2] / l); i += 1) {
      for (let j = Math.floor(caixa[1] / l); j <= Math.floor(caixa[3] / l); j += 1) {
        const k = i * 4096 + j
        const lista = this.blocos.get(k)
        if (lista) lista.push(ficha)
        else this.blocos.set(k, [ficha])
        minhas.push([k, ficha])
      }
    }
    this.donos.set(dono, minhas)
  }

  tirar(dono) {
    const minhas = this.donos.get(dono)
    if (!minhas) return
    this.donos.delete(dono)
    for (const [k, ficha] of minhas) {
      const lista = this.blocos.get(k)
      const q = lista ? lista.indexOf(ficha) : -1
      if (q < 0) continue
      lista[q] = lista[lista.length - 1]
      lista.pop()
      if (!lista.length) this.blocos.delete(k)
    }
  }

  tem(dono) {
    return this.donos.has(dono)
  }

  limpar() {
    this.blocos.clear()
    this.donos.clear()
  }

  perto(caixa) {
    const l = this.lado
    this.vez += 1
    const o = []
    for (let i = Math.floor(caixa[0] / l); i <= Math.floor(caixa[2] / l); i += 1) {
      for (let j = Math.floor(caixa[1] / l); j <= Math.floor(caixa[3] / l); j += 1) {
        const lista = this.blocos.get(i * 4096 + j)
        if (!lista) continue
        for (const ficha of lista) {
          if (ficha.vez === this.vez) continue
          ficha.vez = this.vez
          o.push(ficha.coisa)
        }
      }
    }
    return o
  }
}

export const alargar = ([a, b, c, d], f) => [a - f, b - f, c + f, d + f]
export const juntarCaixas = (caixas) => caixas.reduce((m, c) => [Math.min(m[0], c[0]), Math.min(m[1], c[1]), Math.max(m[2], c[2]), Math.max(m[3], c[3])], [Infinity, Infinity, -Infinity, -Infinity])

/** O retângulo encosta no contorno fechado? */
export function retanguloNoContorno(P, contorno, folga = 0.2) {
  if (dentroDoContorno(contorno, (P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2)) return true
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) if (distanciaDoRetangulo(P, contorno[j], contorno[i]) < folga) return true
  return false
}

export function distanciaAoContorno(p, x, y) {
  let d = Infinity
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) d = Math.min(d, distanciaAoTrecho(x, y, p[j][0], p[j][1], p[i][0], p[i][1]))
  return dentroDoContorno(p, x, y) ? -d : d
}

export const area = (p) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2)

/** O maior contorno de uma mancha marcada em meios quadrados (`M`: { x0, y0, L, A, m }), já sem os dentes da malha. */
export function contornoDaMancha(M, tolerancia = 0.45) {
  const em = (i, j) => (i < 0 || j < 0 || i >= M.L || j >= M.A ? 0 : M.m[j * M.L + i])
  // Anda pela divisa com a mancha sempre à direita: cada aresta sai de um vértice e entra no seguinte.
  const saidas = new Map()
  const por = (a, b) => {
    const k = `${a}`
    if (!saidas.has(k)) saidas.set(k, [])
    saidas.get(k).push(b)
  }
  for (let j = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1) {
      if (!M.m[j * M.L + i]) continue
      if (!em(i, j - 1)) por([i, j], [i + 1, j])
      if (!em(i + 1, j)) por([i + 1, j], [i + 1, j + 1])
      if (!em(i, j + 1)) por([i + 1, j + 1], [i, j + 1])
      if (!em(i - 1, j)) por([i, j + 1], [i, j])
    }
  }
  let melhor = null
  let maior = 0
  while (saidas.size) {
    const comeco = saidas.keys().next().value
    const p = []
    let agora = comeco
    while (saidas.has(agora)) {
      const lista = saidas.get(agora)
      const b = lista.pop()
      if (!lista.length) saidas.delete(agora)
      p.push(b)
      agora = `${b}`
      if (agora === comeco) break
    }
    if (p.length > 3 && area(p) > maior) {
      maior = area(p)
      melhor = p
    }
  }
  if (!melhor) return null
  // A média dos vizinhos come os degraus de meio quadrado antes de a linha ser enxugada.
  const n = melhor.length
  const liso = melhor.map((_, i) => [0, 1].map((e) => (melhor[(i + n - 2) % n][e] + melhor[(i + n - 1) % n][e] + melhor[i][e] + melhor[(i + 1) % n][e] + melhor[(i + 2) % n][e]) / 5))
  return enxugar([...liso, liso[0]], tolerancia * 2).slice(0, -1).map(([x, y]) => [M.x0 + x / 2, M.y0 + y / 2])
}

/** A união (ou o que sobra, com `tira`) de contornos e pinceladas, num contorno só. Pincelada: `{ linha, raio }`. */
export function juntarManchas(contornos, pinceladas, tiradas = []) {
  const pontos = [...contornos.flat(), ...pinceladas.flatMap((t) => t.linha)]
  if (!pontos.length) return null
  const folga = Math.max(1, ...pinceladas.map((t) => t.raio)) + 1
  const c = caixaDosPontos(pontos, folga)
  const M = { x0: Math.floor(c[0]), y0: Math.floor(c[1]) }
  M.L = (Math.ceil(c[2]) - M.x0) * 2
  M.A = (Math.ceil(c[3]) - M.y0) * 2
  M.m = new Uint8Array(M.L * M.A)
  for (const p of contornos) varrerContorno(M, p, (q) => { M.m[q] = 1 })
  const passar = (t, v) => varrerLinha(M, t.linha.length > 1 ? t.linha : [t.linha[0], t.linha[0]], t.raio, (q) => { M.m[q] = v })
  for (const t of pinceladas) passar({ ...t, linha: enxugar(t.linha, 0.3) }, 1)
  for (const t of tiradas) passar({ ...t, linha: enxugar(t.linha, 0.3) }, 0)
  return contornoDaMancha(M)
}

/** O que sobra de um contorno sem o que os outros cobrem. */
export function tirarContornos(contorno, outros) {
  const c = caixaDosPontos(contorno, 1)
  const M = { x0: Math.floor(c[0]), y0: Math.floor(c[1]) }
  M.L = (Math.ceil(c[2]) - M.x0) * 2
  M.A = (Math.ceil(c[3]) - M.y0) * 2
  M.m = new Uint8Array(M.L * M.A)
  varrerContorno(M, contorno, (q) => { M.m[q] = 1 })
  for (const p of outros) varrerContorno(M, p, (q) => { M.m[q] = 0 })
  return contornoDaMancha(M)
}

/** Enxuga uma volta fechada sem repetir o primeiro ponto no fim. */
function enxugarVolta(p, tolerancia) {
  if (p.length < 5) return p
  let k = 0
  for (let i = 1; i < p.length; i += 1) if (longe(p[i], p[0]) > longe(p[k], p[0])) k = i
  return [...enxugar(p.slice(0, k + 1), tolerancia).slice(0, -1), ...enxugar([...p.slice(k), p[0]], tolerancia).slice(0, -1)]
}
/** O contorno com poucos pontos, para se puxar um a um sem perder a forma. */
export function contornoEnxuto(p, pontos = 22) {
  let tolerancia = 0.7
  let fica = enxugarVolta(p, tolerancia)
  while (fica.length > pontos && tolerancia < 9) fica = enxugarVolta(p, (tolerancia *= 1.3))
  return fica.map((v) => v.map(curto))
}

export const circulo = (x, y, r, lados = 28) => Array.from({ length: lados }, (_, k) => [x + Math.cos((k / lados) * Math.PI * 2) * r, y + Math.sin((k / lados) * Math.PI * 2) * r])
export const giraEmVolta = ([x, y], [cx, cy], giro) => {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  return [cx + (x - cx) * co - (y - cy) * si, cy + (x - cx) * si + (y - cy) * co]
}
export const longe = (a, b) => comprimento(a[0] - b[0], a[1] - b[1])
