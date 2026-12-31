/** OS RIOS da cidade: a linha do meio de cada um, achada nas formas da água. É por ela que a barragem sabe onde cabe. */
import { aguaEm, campoDoEstado } from '../agua.js'
import { comprimento, curva, dentroDoContorno, entre, medirLinha, mistura, pontoMaisPerto } from '../contas.js'

/** Mais curto que tantas vezes a largura dele, é um lago. */
const COMPRIDO = 4
const [MENOR_RIO, MAIOR_MEIA] = [60, 26]
const BEIRA_DO_MAPA = 14

function comprimentoDe(p) {
  let s = 0
  for (let i = 1; i < p.length; i += 1) s += comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
  return s
}
function areaDe(p) {
  let a = 0
  for (let i = 0; i < p.length; i += 1) {
    const [q, r] = [p[i], p[(i + 1) % p.length]]
    a += q[0] * r[1] - r[0] * q[1]
  }
  return Math.abs(a / 2)
}

/** O contorno de um rio vai por uma margem e volta pela outra: o meio dele é o meio entre as duas. */
function meioDoContorno(p) {
  const volta = comprimentoDe([...p, p[0]])
  const larga = areaDe(p) / (volta / 2)
  if (volta / 2 < larga * COMPRIDO || larga > MAIOR_MEIA * 2) return null
  let [melhor, onde, s] = [Infinity, 1, 0]
  for (let i = 1; i < p.length; i += 1) {
    const l = comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
    const nota = Math.abs(s + l / 2 - volta / 2) + Math.abs(l - larga) * 1.5
    if (nota < melhor) [melhor, onde] = [nota, i]
    s += l
  }
  const [a, b] = [medirLinha(p.slice(0, onde)), medirLinha(p.slice(onde).reverse())]
  if (a.total < 10 || b.total < 10) return null
  const quantos = Math.ceil(volta / 12)
  return Array.from({ length: quantos + 1 }, (_, k) => {
    const [q, r] = [a.em((a.total * k) / quantos), b.em((b.total * k) / quantos)]
    return [mistura(q[0], r[0], 0.5), mistura(q[1], r[1], 0.5)]
  })
}

/** A meia largura da água neste ponto, medida de través; `null` se ali não é rio (seco, ou aberto demais). */
export function meiaNoPonto(campo, x, y, nx, ny) {
  if (aguaEm(campo, x, y) <= 0.3) return null
  const ate = (lado) => {
    let k = 0
    while (k < MAIOR_MEIA * 2 && aguaEm(campo, x + nx * k * lado, y + ny * k * lado) > 0) k += 0.5
    return k
  }
  const [a, b] = [ate(1), ate(-1)]
  return a + b > MAIOR_MEIA * 2 ? null : { meia: (a + b) / 2, desvio: (a - b) / 2 }
}

/** `[{ p, total, em }]`: os rios que atravessam o mapa, do mais comprido ao mais curto. */
export function riosDaCidade(estado) {
  if (!estado.agua) return []
  const campo = campoDoEstado(estado)
  const dentro = ([x, y]) => x > 1 && y > 1 && x < estado.largura - 1 && y < estado.altura - 1
  return estado.agua.formas.flatMap((f) => {
    if (f.faz !== 'agua' || f.obra) return []
    const linha = f.raio ? f.p : meioDoContorno(f.p)
    if (!linha || linha.length < 2) return []
    // Só o que se vê: a linha que segue além da moldura não tem onde pôr nada.
    const fina = curva(linha, 2)
    const pedacos = []
    for (const p of fina) {
      const u = pedacos[pedacos.length - 1]
      if (!dentro(p)) {
        if (u && u.length) pedacos.push([])
      } else if (u) u.push(p)
      else pedacos.push([p])
    }
    return pedacos.filter((p) => p.length > 5).map((p) => ({ p, ...medirLinha(p) })).filter((r) => r.total > MENOR_RIO && noMeio(campo, r))
  }).sort((a, b) => b.total - a.total)
}
/** Outra forma pode ter coberto o rio de terra: ele só vale se quase todo o meio dele está molhado. */
function noMeio(campo, r) {
  let molhados = 0
  for (let s = 0; s < r.total; s += 6) if (aguaEm(campo, ...r.em(s)) > 0) molhados += 1
  return molhados > (r.total / 6) * 0.7
}

/** O lugar a `s` do começo do rio, com o rumo da correnteza. */
export function lugarNoRio(rio, s) {
  const [a, b] = [rio.em(Math.max(0, s - 4)), rio.em(Math.min(rio.total, s + 4))]
  const [x, y] = rio.em(entre(s, 0, rio.total))
  return { x, y, g: Math.atan2(b[1] - a[1], b[0] - a[0]) }
}

/** Num mapa sem rio, o riacho do campo: passa ao largo das casas, de uma beira do mapa à outra. */
export function riachoDoCampo(estado, q) {
  const { largura: L, altura: A, casas, muralhas } = estado
  const [cx, cy] = [L / 2, A / 2]
  const muros = muralhas.map((m) => (m.fechada ? [...m.p, m.p[0]] : m.p))
  let melhor = null
  for (let k = 0; k < 16; k += 1) for (let fora = 0.5; fora < 1.35; fora += 0.07) {
    const g = (k / 16) * Math.PI * 2
    const r = Math.min(L, A) * 0.5 * fora
    const [mx, my] = [cx + Math.cos(g) * r, cy + Math.sin(g) * r]
    const linha = Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12 - 0.5) * (L + A) * 0.75
      const onda = Math.sin(t / 34 + q(1) * 6) * 5 + Math.sin(t / 15 + q(2) * 6) * 1.6 - (t * t) / (Math.min(L, A) * 5)
      return [mx - Math.sin(g) * t + Math.cos(g) * onda, my + Math.cos(g) * t + Math.sin(g) * onda]
    })
    const dentro = linha.filter(([x, y]) => x > 0 && y > 0 && x < L && y < A)
    // Rente à moldura não sobra chão para a outra margem.
    const rente = dentro.filter(([x, y]) => Math.min(x, y, L - x, A - y) < BEIRA_DO_MAPA).length
    if (dentro.length < 5) continue
    const perto = casas.filter((c) => pontoMaisPerto(linha, c[1], c[2]).d < 15).length
    const noMuro = muros.some((m) => m.some((v) => pontoMaisPerto(linha, ...v).d < 8)) || muros.some((m) => m.length > 3 && dentro.some((v) => dentroDoContorno(m, ...v)))
    const nota = perto * 4 + (noMuro ? 60 : 0) - dentro.length * 3 + rente * 5 + fora * 6
    if (!melhor || nota < melhor.nota) melhor = { nota, linha }
  }
  return melhor && melhor.linha.map((p) => p.map((v) => Math.round(v * 100) / 100))
}
