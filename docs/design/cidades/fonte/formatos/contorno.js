/**
 * CONTORNO: de uma conta que diz "quanto este ponto está dentro" saem as linhas fechadas onde ela dá zero. É com ela que a
 * muralha e a rua de ronda seguem a curva da margem e a volta da cidade com a mesma folga, e que o bairro se recorta no rio.
 */
import { amostrar, caixaDosPontos, comprimento, dentroDoContorno, enxugar, medirLinha, pontoMaisPerto } from '../contas.js'

/** A conta `f(x, y)` medida a cada `passo` quadrados dentro da caixa. */
export function malhaDe([x0, y0, x1, y1], passo, f) {
  const [L, A] = [Math.max(2, Math.ceil((x1 - x0) / passo) + 1), Math.max(2, Math.ceil((y1 - y0) / passo) + 1)]
  const v = new Float32Array(L * A)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) v[q] = f(x0 + i * passo, y0 + j * passo)
  return { x0, y0, passo, L, A, v }
}

/**
 * As voltas fechadas em que a malha passa por zero, com o lado de dentro (positivo) sempre à mesma mão. Fora da malha não
 * há nada: a volta que sairia dela corre pela borda.
 */
export function voltasDaMalha({ x0, y0, passo, L, A, v }) {
  const em = (i, j) => (i < 0 || j < 0 || i >= L || j >= A ? -passo * 0.02 : v[j * L + i])
  const largo = L + 3
  /** Cada aresta da grade tem um número; `deitada` é a que vai para a direita. */
  const aresta = (i, j, deitada) => ((j + 1) * largo + i + 1) * 2 + (deitada ? 1 : 0)
  const segue = new Map()
  const pontos = new Map()
  const cruzar = (i0, j0, i1, j1) => {
    const chave = aresta(Math.min(i0, i1), Math.min(j0, j1), j0 === j1)
    if (!pontos.has(chave)) {
      const [a, b] = [em(i0, j0), em(i1, j1)]
      const t = a / (a - b)
      pontos.set(chave, [x0 + (i0 + (i1 - i0) * t) * passo, y0 + (j0 + (j1 - j0) * t) * passo])
    }
    return chave
  }
  for (let j = -1; j < A; j += 1) {
    for (let i = -1; i < L; i += 1) {
      const cantos = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
      const dentro = cantos.map(([u, w]) => em(u, w) > 0)
      if (dentro[0] === dentro[1] && dentro[1] === dentro[2] && dentro[2] === dentro[3]) continue
      for (let k = 0; k < 4; k += 1) {
        if (!dentro[k] || dentro[(k + 1) % 4]) continue
        let n = (k + 1) % 4
        while (dentro[n] || !dentro[(n + 1) % 4]) n = (n + 1) % 4
        segue.set(cruzar(...cantos[k], ...cantos[(k + 1) % 4]), cruzar(...cantos[n], ...cantos[(n + 1) % 4]))
      }
    }
  }
  const voltas = []
  const feita = new Set()
  for (const comeco of segue.keys()) {
    if (feita.has(comeco)) continue
    const p = []
    for (let k = comeco; k !== undefined && !feita.has(k); k = segue.get(k)) {
      feita.add(k)
      p.push(pontos.get(k))
    }
    if (p.length > 3) voltas.push(p)
  }
  return voltas
}

/** A área de uma volta: positiva na de fora, negativa no buraco (o lago no meio do bairro). */
export function areaDaVolta(p) {
  let soma = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) soma += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return soma / 2
}

/** Tira o tremido da grade: cada ponto vai para a média dos vizinhos, sem encolher a volta. */
export function amaciar(p, vezes = 2) {
  let o = p
  for (let v = 0; v < vezes; v += 1) {
    for (const peso of [0.5, -0.52]) {
      const antes = o
      const n = antes.length
      o = antes.map(([x, y], i) => {
        const [a, b] = [antes[(i + n - 1) % n], antes[(i + 1) % n]]
        return [x + ((a[0] + b[0]) / 2 - x) * peso, y + ((a[1] + b[1]) / 2 - y) * peso]
      })
    }
  }
  return o
}

/** A linha partida onde a conta fica negativa: cada pedaço acaba exatamente no zero dela. */
export function cortarLinha(linha, f, passo = 2) {
  const pontos = amostrar(linha, passo)
  const valores = pontos.map((p) => f(...p))
  const pedacos = []
  let atual = null
  const noZero = (i) => {
    const t = valores[i - 1] / (valores[i - 1] - valores[i])
    return [0, 1].map((k) => pontos[i - 1][k] + (pontos[i][k] - pontos[i - 1][k]) * t)
  }
  pontos.forEach((p, i) => {
    if (valores[i] > 0) {
      if (!atual) pedacos.push((atual = i && valores[i - 1] <= 0 ? { p: [noZero(i)], abre: true } : { p: [], abre: false }))
      atual.p.push(p)
    } else if (atual) {
      atual.p.push(noZero(i))
      atual.fecha = true
      atual = null
    }
  })
  return pedacos.filter(({ p }) => p.length > 1 && medirLinha(p).total > 3)
}

/** Distância até a volta: positiva dentro dela. */
export function dentroDaVolta(p, x, y) {
  const { d } = pontoMaisPerto([...p, p[0]], x, y)
  return dentroDoContorno(p, x, y) ? d : -d
}

/** O contorno `p` recortado pela conta `f`: as voltas que sobram, da maior para a menor. */
export function recortar(p, f, passo = 2) {
  const cerca = [...p, p[0]]
  const m = malhaDe(caixaDosPontos(p, passo), passo, (x, y) => {
    const v = f(x, y)
    if (v <= 0) return v
    const { d } = pontoMaisPerto(cerca, x, y)
    return Math.min(v, dentroDoContorno(p, x, y) ? d + 0.01 : -d)
  })
  return voltasDaMalha(m).filter((v) => areaDaVolta(v) > 0).sort((a, b) => areaDaVolta(b) - areaDaVolta(a))
}

/** O rio como mancha: a linha do meio alargada, com a largura que varia ao longo dela. `meia(s)` é a metade dela a `s` quadrados do começo. */
export function manchaDoRio(eixo, meia) {
  const [esquerda, direita] = [[], []]
  let s = 0
  eixo.forEach((p, i) => {
    const [a, b] = [eixo[Math.max(0, i - 1)], eixo[Math.min(eixo.length - 1, i + 1)]]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    if (i) s += comprimento(p[0] - eixo[i - 1][0], p[1] - eixo[i - 1][1])
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    const w = meia(s)
    esquerda.push([p[0] + nx * w, p[1] + ny * w])
    direita.push([p[0] - nx * w, p[1] - ny * w])
  })
  return enxugar([...esquerda, ...direita.reverse()], 0.25)
}
