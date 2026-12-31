/** OS CANAIS DAS RUAS: água reta que segue as ruas maiores, em grade; e a arborização, o mangue e as vilas da estrada. */
import { aguaEm, campoDoEstado, rumoDoMar } from '../agua.js'
import { comprimento, curto, curva, dentroDoContorno, medirLinha, pontoMaisPerto, sorte } from '../contas.js'
import { linhaDaRua } from '../ruas.js'
import { deFabrica, faixa, intocaveis, liga, medida, meioDasCasas, ruasPerto } from './controles.js'
import { anelDaCidade } from './muros.js'
import { pondoEm } from './pecasDeGuerra.js'

export const ESCOLHAS_DOS_CANAIS = [
  medida('quantos', 'Quantos canais', [1, 10, 1], 5, { aVista: true }),
  faixa('larga', 'Largura', ['Estreitos', 'Largos'], 0.5, { aVista: true }),
  liga('arvores', 'Ruas arborizadas', 'Uma fila de árvores na beira de cada um', true, { aVista: true }),
]
export const ESCOLHAS_DO_MANGUE = [
  medida('quantos', 'Quantos canais tortos', [2, 14, 1], 7, { aVista: true }),
  faixa('mata', 'Árvores', ['Ralas', 'Fechadas'], 0.6, { aVista: true }),
]
export const ESCOLHAS_DAS_VILAS = [
  medida('quantas', 'Quantas vilas', [1, 12, 1], 5, { aVista: true }),
  faixa('casas', 'Casas em cada uma', ['Poucas', 'Muitas'], 0.45, { aVista: true }),
  liga('cerca', 'Cerca em volta', 'De madeira, com a boca na estrada', true),
]
const FABRICA = { canais: deFabrica(ESCOLHAS_DOS_CANAIS), mangue: deFabrica(ESCOLHAS_DO_MANGUE), vilas: deFabrica(ESCOLHAS_DAS_VILAS) }
const FOLGA_DA_RUA = 0.9

/** Escolhe as ruas mais compridas, metade em cada rumo: é o cruzamento delas que faz a grade. */
export function assentarCanais(estado, escolhas) {
  const e = { ...FABRICA.canais, ...escolhas }
  const raio = curto(0.95 + e.larga * 1.3)
  const anel = anelDaCidade(estado)
  const campo = campoDoEstado(estado, false)
  const proibido = intocaveis(estado)
  // Onde há cais a margem tem dono: o canal para antes dela.
  const temCais = estado.ruas.some((r) => r.feitio === 'cais')
  const candidatas = estado.ruas.filter((r) => !r.beco && !r.avenida && !r.feitio && !r.praca).flatMap((r) => {
    const linha = linhaDaRua(r)
    const m = medirLinha(linha)
    if (m.total < 24) return []
    const n = Math.ceil(m.total / 4)
    const fora = r.largura / 2 + raio + FOLGA_DA_RUA
    const p = []
    for (let k = 0; k <= n; k += 1) {
      const s = (m.total * k) / n
      const [a, b] = [m.em(Math.max(0, s - 1)), m.em(Math.min(m.total, s + 1))]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const [x, y] = m.em(s)
      const q = [x - ((b[1] - a[1]) / l) * fora, y + ((b[0] - a[0]) / l) * fora].map(curto)
      const barrado = (anel && !dentroDoContorno(anel.p, ...q)) || proibido.some(([cx, cy, raioDele]) => comprimento(cx - q[0], cy - q[1]) < raioDele + raio + 3.5) || (campo && aguaEm(campo, ...q) > (temCais ? -raio - 7 : 1.5))
      if (!barrado) p.push(q)
      else if (p.length > 5) break
      else p.length = 0
    }
    if (p.length < 6) return []
    const [a, b] = [p[0], p.at(-1)]
    return [{ p, total: medirLinha(p).total, rumo: ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI }]
  }).sort((a, b) => b.total - a.total)
  if (!candidatas.length) return null
  const base = candidatas[0].rumo
  const cruza = (c) => Math.abs(Math.sin(c.rumo - base)) > 0.6
  const [umas, outras] = [candidatas.filter((c) => !cruza(c)), candidatas.filter(cruza)]
  const canais = Array.from({ length: e.quantos }, (_, k) => (k % 2 ? outras.shift() || umas.shift() : umas.shift() || outras.shift())).filter(Boolean).map((c) => c.p)
  return { posta: { x: canais[0][0][0], y: canais[0][0][1], r: 0, canais, raio }, formas: canais.map((p) => ({ faz: 'agua', p, raio, beira: 'cais' })), linhas: canais.map((p) => [p, raio + 0.8]) }
}
export const pecasDosCanais = () => []
export function enfeitesDosCanais({ posta, ...escolhas }, _virada, copa) {
  if (!{ ...FABRICA.canais, ...escolhas }.arvores) return []
  return posta.canais.flatMap((p, k) => {
    const m = medirLinha(p)
    const o = []
    for (let s = 3; s < m.total - 2; s += 3.7) {
      const [a, b] = [m.em(s - 0.5), m.em(s + 0.5)]
      const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
      const fora = posta.raio + 1.15
      o.push(copa(a[0] - ((b[1] - a[1]) / l) * fora, a[1] + ((b[0] - a[0]) / l) * fora, 1.2, sorte(171, k, Math.round(s))))
    }
    return o
  })
}

/** O mangue: braços de água tortos que entram na terra ao lado da cidade, se repartem e se encontram, com mata fechada entre eles. */
export function assentarMangue(estado, escolhas) {
  const e = { ...FABRICA.mangue, ...escolhas }
  const campo = campoDoEstado(estado, false)
  if (!campo) return null
  const muros = estado.muralhas.filter((m) => m.fechada)
  const [cx, cy] = meioDasCasas(estado, anelDaCidade(estado))
  const q = (...k) => sorte(estado.semente, 9300, ...k)
  const { largura: L, altura: A } = estado
  const solto = (x, y, r) => x > r + 3 && y > r + 3 && x < L - r - 3 && y < A - r - 3 && !muros.some((m) => dentroDoContorno(m.p, x, y)) && !estado.muralhas.some((m) => pontoMaisPerto(m.p, x, y).d < r + 3)
    && !estado.casas.some((c) => Math.abs(c[1] - x) < r + 7 && Math.abs(c[2] - y) < r + 7) && !ruasPerto(estado, x, y, r)
  // A beira com mais terra solta atrás dela, sem ir para muito longe da cidade.
  const bocas = []
  for (let y = 10; y < A - 10; y += 6) for (let x = 10; x < L - 10; x += 6) {
    const d = aguaEm(campo, x, y)
    if (d < 0 || d > 5 || !solto(x, y, 2)) continue
    const rumo = rumoDoMar(campo, x, y)
    if (!rumo) continue
    const cabem = [9, 18, 27, 36].findIndex((l) => [-9, 0, 9].some((v) => !solto(x - rumo[0] * l - rumo[1] * v, y - rumo[1] * l + rumo[0] * v, 1)))
    const fundo = cabem < 0 ? 4 : cabem
    if (fundo) bocas.push({ x, y, giro: Math.atan2(-rumo[1], -rumo[0]), nota: comprimento(x - cx, y - cy) * 0.35 - fundo * 22 + q(x, y) * 8 })
  }
  if (!bocas.length) return null
  const centro = bocas.sort((a, b) => a.nota - b.nota)[0]
  const perto = bocas.filter((b) => comprimento(b.x - centro.x, b.y - centro.y) < 44)
  const daBeira = Math.min(perto.length, Math.ceil(e.quantos * 0.6))
  const saidas = Array.from({ length: daBeira }, (_, k) => ({ ...perto[Math.floor((k * perto.length) / daBeira)], raio: 1.7 + q(k, 9) * 1.5 }))
  const bracos = []
  for (let k = 0; k < e.quantos && saidas.length; k += 1) {
    let { x, y, giro, raio } = saidas.shift()
    const p = [[x, y]]
    for (let n = 0; n < 10; n += 1) {
      giro += (q(k, n) - 0.5) * 1.7
      const passo = 4.5 + q(k, n, 1) * 3.5
      const [nx, ny] = [x + Math.cos(giro) * passo, y + Math.sin(giro) * passo]
      if (!solto(nx, ny, raio + 1)) break
      p.push([nx, ny])
      ;[x, y] = [nx, ny]
      // Dos braços grandes saem outros, mais finos, para um lado e para o outro.
      if (n === 2 || n === 5) saidas.push({ x, y, giro: giro + (q(k, n, 5) < 0.5 ? 1.25 : -1.25), raio: Math.max(0.9, raio * 0.62) })
    }
    if (p.length > 2) bracos.push({ p: curva(p, 2.5).map((v) => v.map(curto)), raio: curto(raio) })
  }
  if (!bracos.length) return null
  const copas = []
  bracos.forEach((b, k) => b.p.forEach(([x, y], n) => {
    for (let c = 0; c < 1 + e.mata * 3; c += 1) {
      const [a, longe, r] = [q(k, n, c, 2) * Math.PI * 2, b.raio + 1 + q(k, n, c, 3) * 9, 1 + q(k, n, c, 4) * 1.1]
      copas.push([x + Math.cos(a) * longe, y + Math.sin(a) * longe, r].map(curto))
    }
  }))
  const juntas = new Set()
  const cabe = ([x, y, r]) => {
    const casa = `${Math.round(x / 2.2)}|${Math.round(y / 2.2)}`
    if (juntas.has(casa) || aguaEm(campo, x, y) > -r * 0.6 || !solto(x, y, r) || bracos.some((b) => pontoMaisPerto(b.p, x, y).d < b.raio + r * 0.5)) return false
    juntas.add(casa)
    return true
  }
  return { posta: { x: centro.x, y: centro.y, r: 0, copas: copas.filter(cabe) }, formas: bracos.map((b) => ({ faz: 'agua', ...b, beira: 'praia' })), linhas: bracos.map((b) => [b.p, b.raio + 2]) }
}
export const pecasDoMangue = () => []
export const enfeitesDoMangue = ({ posta }, _virada, copa) => posta.copas.map(([x, y, r]) => copa(x, y, r, sorte(173, Math.round(x * 3), Math.round(y * 3))))

/** As vilas: casas em volta de um largo, na beira das estradas que saem da cidade. */
export function assentarVilas(estado, escolhas) {
  const e = { ...FABRICA.vilas, ...escolhas }
  const campo = campoDoEstado(estado, false)
  const anel = anelDaCidade(estado)
  const proibido = intocaveis(estado)
  const vilas = []
  const candidatas = estado.ruas.filter((r) => !r.beco).flatMap((r) => {
    const m = medirLinha(linhaDaRua(r))
    return Array.from({ length: Math.floor(m.total / 9) }, (_, k) => ({ r, s: 5 + k * 9, m }))
  }).map(({ r, s, m }) => {
    const [a, b] = [m.em(Math.max(0, s - 1)), m.em(Math.min(m.total, s + 1))]
    const g = Math.atan2(b[1] - a[1], b[0] - a[0])
    const h = sorte(estado.semente, r.id, Math.round(s))
    const lado = h < 0.5 ? 1 : -1
    const fora = r.largura / 2 + 10
    const [x, y] = m.em(s)
    return { x: x - Math.sin(g) * fora * lado, y: y + Math.cos(g) * fora * lado, g: g + (lado > 0 ? -Math.PI / 2 : Math.PI / 2), h }
  }).filter((v) => v.x > 14 && v.y > 14 && v.x < estado.largura - 14 && v.y < estado.altura - 14 && !(anel && dentroDoContorno(anel.p, v.x, v.y)) && !(campo && aguaEm(campo, v.x, v.y) > -12)
    && !estado.casas.some((c) => comprimento(c[1] - v.x, c[2] - v.y) < 16) && !ruasPerto(estado, v.x, v.y, 7) && !proibido.some(([a, b, r]) => comprimento(a - v.x, b - v.y) < r + 12)
    && !estado.muralhas.some((m) => m.p.some((q) => comprimento(q[0] - v.x, q[1] - v.y) < 14)))
  for (const v of candidatas.sort((a, b) => ((a.h * 97) % 1) - ((b.h * 97) % 1))) {
    if (vilas.length >= e.quantas) break
    if (vilas.every((o) => comprimento(o[0] - v.x, o[1] - v.y) > 26)) vilas.push([v.x, v.y, v.g, v.h].map((n) => Math.round(n * 1000) / 1000))
  }
  if (!vilas.length) return null
  return { posta: { x: vilas[0][0], y: vilas[0][1], r: 0, vilas }, chao: vilas.map(([x, y]) => Array.from({ length: 12 }, (_, k) => [x + Math.cos(k * 0.5236) * 9, y + Math.sin(k * 0.5236) * 9])) }
}
export function pecasDasVilas({ posta, ...escolhas }) {
  const e = { ...FABRICA.vilas, ...escolhas }
  const o = []
  for (const [x, y, g, h] of posta.vilas) {
    const por = pondoEm(o, x, y, g)
    const roda = Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * 0.3927) * (7.4 + Math.sin(k * 2 + h * 9) * 0.8), y + Math.sin(k * 0.3927) * (7.4 + Math.sin(k * 2 + h * 9) * 0.8)].map(curto))
    o.push({ f: 'mancha', p: roda, z0: 0, z1: 0, m: 'terra', c: [168, 142, 100], chao: true, semSombra: true })
    por('caixa', 6.5, 0, { a: 8, b: 2.4, z0: 0, z1: 0, m: 'terra', c: [168, 142, 100], chao: true, semSombra: true })
    if (e.cerca) for (let k = 2; k < 28; k += 1) {
      const a = (k / 30) * Math.PI * 2 + 0.1
      por('caixa', Math.cos(a) * 8.6, Math.sin(a) * 8.6, { g: a + Math.PI / 2, a: 1.7, b: 0.18, z0: 0, z1: 0.6, m: 'madeira', passa: true })
    }
    const n = Math.round(3 + e.casas * 5)
    for (let k = 0; k < n; k += 1) {
      const a = 0.65 + ((k + 0.5) / n) * (Math.PI * 2 - 1.3)
      const s = sorte(181, k, Math.round(h * 999))
      const palha = s < 0.45
      por('caixa', Math.cos(a) * 5.4, Math.sin(a) * 5.4, { g: a + Math.PI / 2, a: 3.2 + s * 0.8, b: 2.7, z0: 0, z1: 2.2, m: 'telha', aguas: 2, c: palha ? [186, 156, 96] : [134 + s * 24, 76 + s * 14, 60] })
      if (s > 0.5) por('caixa', Math.cos(a) * 5.7, Math.sin(a) * 5.7, { g: a, a: 0.55, b: 0.55, z0: 0, z1: 1.2, m: 'pedraEscura' })
    }
    por('roda', 0, 0, { a: 0.85, z0: 0, z1: 0.7, m: 'pedra' })
    por('roda', 0, 0, { a: 0.5, z0: 0, z1: 0, m: 'agua', c: [66, 96, 104] })
    for (let k = 0; k < 4; k += 1) por('caixa', 1.8 + sorte(182, k) * 1.4, (sorte(183, k, Math.round(h * 99)) - 0.5) * 5, { g: k, a: 0.7, b: 0.6, z0: 0, z1: 0.5, m: 'tabua', passa: true })
  }
  return o
}
