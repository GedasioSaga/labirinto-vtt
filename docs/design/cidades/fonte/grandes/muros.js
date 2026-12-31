/** O ANEL da cidade: a volta da muralha dela, e as linhas que correm a uma distância certa dele, para fora ou para dentro. */
import { comprimento, curto, dentroDoContorno, entre, enxugar, medirLinha, pontoMaisPerto } from '../contas.js'

/** Nada de obra grande encosta na moldura do mapa. */
const MARGEM = 5

/** A maior muralha fechada que ele (ou o tipo da cidade) pôs; `null` numa cidade aberta. */
export function anelDaCidade(estado) {
  const voltas = estado.muralhas.filter((m) => m.fechada && !m.obra)
  return voltas.map((m) => ({ m, total: medirLinha([...m.p, m.p[0]]).total })).sort((a, b) => b.total - a.total)[0]?.m || null
}

/** A volta que cerca a cidade inteira: a da muralha dela ou, quando são várias lado a lado, uma só em torno de todas. */
export function voltaDaCidade(estado) {
  const voltas = estado.muralhas.filter((m) => m.fechada && !m.obra)
  const deFora = voltas.filter((m) => !voltas.some((o) => o !== m && dentroDoContorno(o.p, ...m.p[0]) && dentroDoContorno(o.p, ...m.p[Math.floor(m.p.length / 2)])))
  if (deFora.length < 2) return anelDaCidade(estado)
  return { p: casco(deFora.flatMap((m) => m.p)), largura: deFora[0].largura, varias: true }
}
/** O contorno convexo dos pontos. */
function casco(pontos) {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista) => {
    const o = []
    for (const c of lista) {
      while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (c[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (c[0] - o.at(-2)[0]) <= 0) o.pop()
      o.push(c)
    }
    return o.slice(0, -1)
  }
  return [...metade(p), ...metade(p.reverse())]
}

/** Anda pelo contorno `p`: `em(s, fora)` é o ponto a `s` do começo e a `fora` quadrados dele, sem sair do mapa. */
export function aoRedor(p, largura, altura) {
  const linha = [...p, p[0]]
  const medida = medirLinha(linha)
  const { total } = medida
  const no = (s) => medida.em(((s % total) + total) % total)
  const [a, b] = [no(0.5), no(1.5)]
  const l0 = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const lado = dentroDoContorno(p, (a[0] + b[0]) / 2 + ((b[1] - a[1]) / l0) * 0.2, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / l0) * 0.2) ? -1 : 1
  /** Para onde é fora, neste ponto do contorno. */
  const rumo = (s, solto = 3) => {
    const [q, r] = [no(s - solto), no(s + solto)]
    const l = comprimento(r[0] - q[0], r[1] - q[1]) || 1
    return [((r[1] - q[1]) / l) * lado, (-(r[0] - q[0]) / l) * lado]
  }
  const em = (s, fora = 0) => {
    const [x, y] = no(s)
    const [nx, ny] = rumo(s)
    return [entre(x + nx * fora, MARGEM, largura - MARGEM), entre(y + ny * fora, MARGEM, altura - MARGEM)].map(curto)
  }
  return { linha, total, em, rumo }
}

/** O contorno a `fora` quadrados do anel (negativo é para dentro), sem os nós que as quinas fariam. */
export function afastar(p, fora, largura, altura) {
  const volta = aoRedor(p, largura, altura)
  const n = Math.max(12, Math.ceil(volta.total / 3))
  const soltos = Array.from({ length: n }, (_, k) => volta.em((volta.total * k) / n, fora))
  const bons = soltos.filter((q) => pontoMaisPerto(volta.linha, ...q).d > Math.abs(fora) * 0.92 - 0.6)
  return bons.length < 8 ? null : enxugar(bons, 0.35)
}
