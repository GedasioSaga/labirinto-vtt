import type { RegionPoint } from '../../types/map'
import { retanguloNoQuadro, type AjusteNaParede, type Colocada } from './colocacao'
import type { GradeDaSala, Lado } from './gradeDaSala'

/*
 * A PAREDE TORTA (interiores prontos, problema 4 da revisão de 18/12): na sala redonda (e na de lado quebrado, que não
 * cabe em casas inteiras) a casa da borda fica inteira dentro do contorno, e a peça "na parede" encostava as costas na
 * beira da casa, longe da parede de verdade e reta contra a curva. Aqui a peça gira para acompanhar a aresta da parede
 * (até 45°) e anda até ela. Ela só pode entrar na sobra da borda (a casa cortada pela parede): nunca numa casa da sala
 * fora do bloco dela, nunca numa sub-sala nem perto da frente de uma porta. Se nada disso dá, ela fica como estava.
 * Só mexe no desenho: as casas que a peça bloqueia no arranjo não mudam.
 */

/** Para fora, pelas costas. */
const NORMAL: Readonly<Record<Lado, RegionPoint>> = { norte: { x: 0, y: -1 }, leste: { x: 1, y: 0 }, sul: { x: 0, y: 1 }, oeste: { x: -1, y: 0 } }
/** Quanto a peça pode andar até a parede, em casas (a sobra da casa da borda é menor que 1). */
const ALCANCE = 1.2
const PASSO = 0.05
/** Aresta mais torta que isto, em graus, é mais de lado do que de frente: a peça não gira. */
const GIRO_MAXIMO = 45
/** Aresta a menos que isto do eixo, em graus, é reta: a peça só anda. */
const RETO = 1
/** Folga em volta da casa colada a cada porta, em casas, onde a peça não pode entrar. */
const FOLGA_DA_PORTA = 0.9
/** Encostar não é invadir. */
const EPS = 0.02

interface Aresta {
  readonly a: RegionPoint
  readonly b: RegionPoint
  readonly t: number
}

/** A aresta do contorno que o raio de `p` na direção `n` atinge primeiro, até o alcance. */
function arestaAFrente(contorno: readonly RegionPoint[], p: RegionPoint, n: RegionPoint): Aresta | null {
  let melhor: Aresta | null = null
  for (let k = 0; k < contorno.length; k += 1) {
    const a = contorno[k]
    const b = contorno[(k + 1) % contorno.length]
    const ex = b.x - a.x
    const ey = b.y - a.y
    const det = n.x * -ey - n.y * -ex
    if (Math.abs(det) < 1e-9) continue
    const qx = a.x - p.x
    const qy = a.y - p.y
    const t = (qx * -ey - qy * -ex) / det
    const u = (n.x * qy - n.y * qx) / det
    if (u < -1e-6 || u > 1 + 1e-6 || t < -EPS || t > ALCANCE + 0.5) continue
    if (melhor === null || t < melhor.t) melhor = { a, b, t }
  }
  return melhor
}

/** O giro que deita as costas da peça na aresta: 0 se a aresta é reta ou de lado demais. */
function giroDaAresta(aresta: Aresta, costas: Lado): number {
  const eixo = costas === 'norte' || costas === 'sul' ? { x: 1, y: 0 } : { x: 0, y: 1 }
  const dx = aresta.b.x - aresta.a.x
  const dy = aresta.b.y - aresta.a.y
  let graus = (Math.atan2(eixo.x * dy - eixo.y * dx, eixo.x * dx + eixo.y * dy) * 180) / Math.PI
  if (graus > 90) graus -= 180
  if (graus <= -90) graus += 180
  return Math.abs(graus) < RETO || Math.abs(graus) > GIRO_MAXIMO ? 0 : graus
}

function dentroDoContorno(p: RegionPoint, contorno: readonly RegionPoint[]): boolean {
  let d = false
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i, i += 1) {
    const a = contorno[i]
    const b = contorno[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) d = !d
  }
  return d
}

/** Os cantos do retângulo de meia largura `ml` e meia altura `ma` em volta de `c`, girado `graus` (como `girar`). */
export function cantosGirados(c: RegionPoint, ml: number, ma: number, graus: number): RegionPoint[] {
  const r = (graus * Math.PI) / 180
  const cos = Math.cos(r)
  const sen = Math.sin(r)
  return [
    [-ml, -ma],
    [ml, -ma],
    [ml, ma],
    [-ml, ma],
  ].map(([dx, dy]) => ({ x: c.x + dx * cos - dy * sen, y: c.y + dx * sen + dy * cos }))
}

function projetar(pontos: readonly RegionPoint[], eixo: RegionPoint): [number, number] {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const p of pontos) {
    const v = p.x * eixo.x + p.y * eixo.y
    min = Math.min(min, v)
    max = Math.max(max, v)
  }
  return [min, max]
}

/** O lado de `p` a `q` corre ao longo da grade (a folga é a do arredondamento do giro). */
const noEsquadro = (p: RegionPoint, q: RegionPoint): boolean => Math.abs(p.x - q.x) < 1e-9 || Math.abs(p.y - q.y) < 1e-9

/** O retângulo girado (4 cantos) e a caixa reta se sobrepõem de verdade (encostar não conta): separação por eixos. */
export function tocaACaixa(cantos: readonly RegionPoint[], x1: number, y1: number, x2: number, y2: number): boolean {
  // Os dois eixos da caixa primeiro, sem montar nada: é a conta inteira da peça no esquadro, e um clique a faz centenas de milhares de vezes.
  const [a, b, c, d] = cantos
  if (Math.max(a.x, b.x, c.x, d.x) <= x1 + EPS || x2 <= Math.min(a.x, b.x, c.x, d.x) + EPS || Math.max(a.y, b.y, c.y, d.y) <= y1 + EPS || y2 <= Math.min(a.y, b.y, c.y, d.y) + EPS) return false
  if (noEsquadro(a, b) && noEsquadro(a, d)) return true
  const caixa = [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ]
  const eixos = [{ x: b.x - a.x, y: b.y - a.y }, { x: d.x - a.x, y: d.y - a.y }]
  for (const eixo of eixos) {
    const tam = Math.hypot(eixo.x, eixo.y)
    if (tam < 1e-9) continue
    const e = { x: eixo.x / tam, y: eixo.y / tam }
    const [a1, a2] = projetar(cantos, e)
    const [b1, b2] = projetar(caixa, e)
    if (a2 <= b1 + EPS || b2 <= a1 + EPS) return false
  }
  return true
}

/** Dois quadriláteros convexos se sobrepõem (encostar não conta): separação por eixos. */
export function quadrosSeSobrepoem(a: readonly RegionPoint[], b: readonly RegionPoint[]): boolean {
  for (const q of [a, b]) {
    for (let k = 0; k < 4; k += 1) {
      const tam = Math.hypot(q[(k + 1) % 4].x - q[k].x, q[(k + 1) % 4].y - q[k].y)
      if (tam < 1e-9) continue
      const e = { x: -(q[(k + 1) % 4].y - q[k].y) / tam, y: (q[(k + 1) % 4].x - q[k].x) / tam }
      const [a1, a2] = projetar(a, e)
      const [b1, b2] = projetar(b, e)
      if (a2 <= b1 + EPS || b2 <= a1 + EPS) return false
    }
  }
  return true
}

/**
 * A peça girada e andada cabe: dentro do contorno, só na sobra da borda fora do bloco dela, longe das portas e sem
 * cair por cima de outra peça (`outras`, os cantos de cada uma, em casas).
 */
function cabeAli(g: GradeDaSala, contorno: readonly RegionPoint[], col: Colocada, cantos: readonly RegionPoint[], outras: readonly (readonly RegionPoint[])[]): boolean {
  if (outras.some((q) => quadrosSeSobrepoem(q, cantos))) return false
  // O canto puxado 1% para o meio: encostar na parede vale.
  const mx = cantos.reduce((s, q) => s + q.x, 0) / 4
  const my = cantos.reduce((s, q) => s + q.y, 0) / 4
  if (!cantos.every((p) => dentroDoContorno({ x: p.x + (mx - p.x) * 0.01, y: p.y + (my - p.y) * 0.01 }, contorno))) return false
  const xs = cantos.map((p) => p.x)
  const ys = cantos.map((p) => p.y)
  const { pos } = col
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(g.linhas - 1, Math.floor(Math.max(...ys))); l += 1) {
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(g.colunas - 1, Math.floor(Math.max(...xs))); c += 1) {
      if (c >= pos.c && c < pos.c + pos.cw && l >= pos.l && l < pos.l + pos.ch) continue
      const i = l * g.colunas + c
      const daSala = g.dentro[i] === 1
      const inteiraNoContorno = [
        { x: c + EPS, y: l + EPS },
        { x: c + 1 - EPS, y: l + EPS },
        { x: c + 1 - EPS, y: l + 1 - EPS },
        { x: c + EPS, y: l + 1 - EPS },
      ].every((q) => dentroDoContorno(q, contorno))
      if ((daSala || inteiraNoContorno) && tocaACaixa(cantos, c, l, c + 1, l + 1)) return false
    }
  }
  for (const porta of g.portas) {
    for (const i of porta.frente[0] ?? []) {
      const c = i % g.colunas
      const l = Math.floor(i / g.colunas)
      if (tocaACaixa(cantos, c - FOLGA_DA_PORTA, l - FOLGA_DA_PORTA, c + 1 + FOLGA_DA_PORTA, l + 1 + FOLGA_DA_PORTA)) return false
    }
  }
  return true
}

/**
 * O ajuste da peça de costas na parede: o giro que acompanha a aresta e o quanto ela anda até a parede. `null` = fica
 * como está (parede reta e já encostada, ou nada coube).
 */
export function ajusteNaParedeTorta(g: GradeDaSala, col: Colocada, outras: readonly (readonly RegionPoint[])[] = []): AjusteNaParede | null {
  if (col.costas === undefined || g.poligono === undefined || g.poligono.length < 3) return null
  const contorno = g.poligono.map((p) => ({ x: (p.x - g.quadro.origem.x) / g.lado, y: (p.y - g.quadro.origem.y) / g.lado }))
  const r = retanguloNoQuadro(col.tipo, col.pos)
  const n = NORMAL[col.costas]
  const centro = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
  const ml = (r.x2 - r.x1) / 2
  const ma = (r.y2 - r.y1) / 2
  const fundo = Math.abs(n.x) > 0 ? ml : ma
  const aresta = arestaAFrente(contorno, { x: centro.x + n.x * fundo, y: centro.y + n.y * fundo }, n)
  if (aresta === null) return null
  const giro = giroDaAresta(aresta, col.costas)
  const giros = giro === 0 ? [0] : [giro, giro / 2, 0]
  let melhor: { graus: number; anda: number; sobra: number } | null = null
  for (const graus of giros) {
    let anda = -1
    for (let k = 0; k * PASSO <= ALCANCE; k += 1) {
      const c = { x: centro.x + n.x * k * PASSO, y: centro.y + n.y * k * PASSO }
      if (!cabeAli(g, contorno, col, cantosGirados(c, ml, ma, graus), outras)) break
      anda = k * PASSO
    }
    if (anda < 0) continue
    const meio = { x: centro.x + n.x * (anda + fundo), y: centro.y + n.y * (anda + fundo) }
    const sobra = arestaAFrente(contorno, meio, n)?.t ?? ALCANCE
    if (melhor === null || sobra < melhor.sobra - 1e-3 || (Math.abs(sobra - melhor.sobra) <= 1e-3 && Math.abs(graus) > Math.abs(melhor.graus))) melhor = { graus, anda, sobra }
  }
  if (melhor === null || (melhor.anda === 0 && melhor.graus === 0)) return null
  return { dx: n.x * melhor.anda, dy: n.y * melhor.anda, graus: melhor.graus }
}
