/**
 * OS NOMES NO LUGAR: cada nome mede as próprias letras, procura onde cabe e só entra se não cobrir outro. Os grandes
 * escolhem primeiro. Reino, mar e serra vão espaçados, em curva, ao longo do que eles nomeiam.
 */
import type { TipoDeLugar } from '../../types/mapa/mundo'
import type { Mundo, Reino } from './tipos'
import { ALT, FINA, GROSSA, LARG, amostra, celula, comprimento, entre, repartir } from './base'
import { LARGURAS } from './larguras'
import { TIPOS_DE_LUGAR } from './lugares'

/** As letras da folha, pelo nome com que entram no navegador. */
export type Letra = 'titulo' | 'antiga' | 'antigaItalica' | 'atlas' | 'atlasItalica' | 'reta'
export type Caixa = [number, number, number, number]
export interface LetraPosta { c: string; l: number; x: number; y: number; a: number }
export interface Rotulo {
  id: string
  tipo: string
  texto: string
  fonte: Letra
  tam: number
  x: number
  y: number
  w: number
  espaco: number
  caixas: Caixa[]
  /** Nome em curva: letra por letra. */
  letras?: LetraPosta[]
  reino?: number
  lugar?: string
  /** Tamanho do ícone do tema, no estilo temático, e onde ele fica. */
  icone: number
  ix: number
  iy: number
}
/** Como o estilo escreve: a letra de cada tipo de nome e o que está ligado. */
export interface Jeito {
  nomes: Record<'reino' | 'lugar' | 'mar' | 'terra' | 'rio', boolean>
  letra: Record<'reino' | 'capital' | 'lugar' | 'mar' | 'serra' | 'regiao' | 'rio', Letra> & Partial<Record<TipoDeLugar, Letra>>
  maiusculas: Partial<Record<string, boolean>>
  tamanho: Partial<Record<TipoDeLugar, number>>
  icones: boolean
  pontos: boolean
  brasoes: boolean
}

/** Pixels por `u` em cada nível de aproximação. */
export const NIVEIS = [0.75, 1.1, 1.6, 2.4, 3.6, 5.4]
/** O quanto cada nível mostra: 0 é a folha de longe, 1 já traz vilas, minas e nomes menores. */
export const DETALHE = [0, 0.3, 1, 1.6, 2.3, 3]
export const nivelPara = (escala: number): number => { const n = NIVEIS.findIndex((v) => v * 1.04 >= escala); return n < 0 ? NIVEIS.length - 1 : n }
const TABELAS = Object.fromEntries(Object.entries(LARGURAS).map(([f, [cs, vs]]): [string, Map<string, number>] => [f, new Map([...cs].map((c, i): [string, number] => [c, vs[i] / 1000]))]))
export const larguraDaLetra = (fonte: Letra, c: string): number => TABELAS[fonte].get(c) ?? 0.5
export function medir(fonte: Letra, texto: string, tam: number, espaco = 0): number { let s = 0; for (const c of texto) s += larguraDaLetra(fonte, c) + espaco; return (s - espaco) * tam }

class Ocupado {
  readonly m = new Map<number, Caixa[]>()
  readonly L = 32
  passar(c: Caixa, f: (chave: number) => boolean): boolean { for (let j = Math.floor(c[1] / this.L); j <= Math.floor(c[3] / this.L); j += 1) for (let i = Math.floor(c[0] / this.L); i <= Math.floor(c[2] / this.L); i += 1) if (f(j * 512 + i)) return true; return false }
  bate(c: Caixa): boolean { return this.passar(c, (k) => (this.m.get(k) || []).some((o) => o[0] < c[2] && o[2] > c[0] && o[1] < c[3] && o[3] > c[1])) }
  por(c: Caixa): void { this.passar(c, (k) => { if (!this.m.has(k)) this.m.set(k, []); this.m.get(k)?.push(c); return false }) }
}

/** Letras ao longo de um traço, centradas em `meio` (0 a 1). Devolve nulo se não couber. */
export function aoLongo(pts: ArrayLike<number>, texto: string, fonte: Letra, tam: number, espaco: number, meio = 0.5, sobe = 0): LetraPosta[] | null {
  const total = comprimento(pts), larg = medir(fonte, texto, tam, espaco)
  if (larg > total) return null
  const letras: LetraPosta[] = []
  let d = total * meio - larg / 2
  if (d < 0) d = 0
  if (d + larg > total) d = total - larg
  let i = 2, andado = 0, passo = Math.hypot(pts[2] - pts[0], pts[3] - pts[1])
  for (const c of texto) {
    const l = larguraDaLetra(fonte, c) * tam, alvo = d + l / 2
    while (andado + passo < alvo && i + 2 < pts.length) { andado += passo; i += 2; passo = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]) }
    const t = passo ? (alvo - andado) / passo : 0, a = Math.atan2(pts[i + 1] - pts[i - 1], pts[i] - pts[i - 2])
    letras.push({ c, l, x: pts[i - 2] + (pts[i] - pts[i - 2]) * t + Math.sin(a) * sobe, y: pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t - Math.cos(a) * sobe, a })
    d += l + espaco * tam
  }
  // A letra não vira de repente: o ângulo de cada uma é o da média com as vizinhas.
  return letras.map((q, k) => ({ ...q, a: (q.a * 2 + (letras[k - 1] || q).a + (letras[k + 1] || q).a) / 4 }))
}
const caixaDaLetra = (q: LetraPosta, tam: number): Caixa => { const w = q.l / 2, h = tam * 0.4, c = Math.abs(Math.cos(q.a)), s = Math.abs(Math.sin(q.a)); return [q.x - w * c - h * s, q.y - w * s - h * c, q.x + w * c + h * s, q.y + w * s + h * c] }

/** Um arco que passa por (x,y), com ângulo e curvatura dados. */
function arco(x: number, y: number, ang: number, L: number, curva: number): Float32Array {
  const pts: number[] = []
  for (let i = 0; i <= 24; i += 1) { const t = (i / 24 - 0.5) * L, a = ang + curva * (t / L); const dx = t, dy = -curva * L * 0.5 * (0.25 - (t / L) ** 2); pts.push(x + Math.cos(ang) * dx - Math.sin(ang) * dy, y + Math.sin(ang) * dx + Math.cos(ang) * dy); if (Number.isNaN(a)) break }
  return new Float32Array(pts)
}

/**
 * Todos os nomes de um nível. `jeito` diz a letra de cada tipo de nome e o que está ligado; `reservado` são as caixas do
 * título, da legenda, da rosa e da escala.
 */
export function fazerRotulos(mundo: Mundo, jeito: Jeito, nivel: number, reservado: readonly Caixa[] = []): Rotulo[] {
  const px = NIVEIS[nivel], detalhe = DETALHE[nivel], ocupado = new Ocupado(), saida: Rotulo[] = []
  for (const c of reservado) ocupado.por(c)
  const { lugares, reinos, geografia, conhecido } = mundo, donoDe = reinos.deDoNome || reinos.de
  const vivos = lugares.filter((l) => TIPOS_DE_LUGAR[l.tipo].nivel <= detalhe)
  const visto = (x: number, y: number) => !conhecido || conhecido[celula(GROSSA, x, y)] === 1
  const dentro = (c: Caixa) => visto(c[0], (c[1] + c[3]) / 2) && visto(c[2], (c[1] + c[3]) / 2) && c[0] > 44 && c[1] > 44 && c[2] < LARG - 44 && c[3] < ALT - 44
  const tentar = (r: Rotulo | null) => {
    if (!r || r.caixas.some((c) => !dentro(c) || ocupado.bate(c))) return false
    for (const c of r.caixas) ocupado.por(c)
    saida.push(r)
    return true
  }
  const curvo = (id: string, tipo: string, texto: string, pts: ArrayLike<number>, f: Letra, tam: number, espaco: number, meio?: number, sobe?: number) => { const letras = aoLongo(pts, texto, f, tam, espaco, meio, sobe); return letras && { id, tipo, texto, fonte: f, tam, x: 0, y: 0, w: 0, espaco, icone: 0, ix: 0, iy: 0, letras, caixas: letras.filter((q) => q.c !== ' ').map((q) => caixaDaLetra(q, tam)) } }
  const reto: Reto = (id, tipo, texto, x, y, f, tam, espaco = 0, extra = {}) => { const w = medir(f, texto, tam, espaco); return { id, tipo, texto, fonte: f, tam, x, y, w, espaco, icone: 0, ix: 0, iy: 0, caixas: [[x - w / 2 - tam * 0.12, y - tam * 0.62, x + w / 2 + tam * 0.12, y + tam * 0.36]], ...extra } }
  const caixa = (t: string) => (s: string) => (jeito.maiusculas[t] ? s.toUpperCase() : s)

  // 1. Reinos: o arco com mais chão do próprio reino debaixo das letras, e com menos castelo.
  if (jeito.nomes.reino) for (const r of reinos.lista.filter((q) => !q.calado).sort((a, b) => b.area - a.area)) {
    const texto = caixa('reino')(r.nome), f = jeito.letra.reino
    if (jeito.icones) { tentar(comIcone(r, texto, f, px, reto)) || tentar(comIcone(r, texto, f, px * 1.35, reto)); continue }
    const eixo = eixoDoReino(mundo, r)
    let melhor: (Rotulo & { nota: number }) | null = null
    for (const [ox, oy] of [[0, 0], [0, -34], [0, 34], [-40, 0], [40, 0], [-30, -50], [30, 50], [30, -50], [-30, 50]]) for (const ang of [eixo.ang, eixo.ang * 0.5, 0]) for (const curva of [0.55, -0.55, 0.15]) {
      const L = entre(eixo.comp * 0.74, 90, 620), n = [...texto].length
      const tam = Math.min(entre(L / (n * 1.18), 13, 40), 74 / px), espaco = entre((L / tam - medir(f, texto, 1)) / Math.max(1, n - 1), 0.12, 0.85)
      const c = curvo(`reino-${r.id}`, 'reino', texto, arco(r.x + ox, r.y + oy, ang, L * 1.06, curva), f, tam, espaco)
      // Folga em volta do nome: dois reinos vizinhos na mesma altura pareceriam uma palavra só.
      if (!c || c.caixas.some((b) => !dentro(b) || ocupado.bate([b[0] - tam * 1.7, b[1] - tam * 0.3, b[2] + tam * 1.7, b[3] + tam * 0.3]))) continue
      let nota = -Math.hypot(ox, oy) * 0.004 - Math.abs(ang) * 0.1
      for (const q of c.letras) { const k = celula(GROSSA, q.x, q.y); nota += (donoDe[k] === r.id && mundo.terra[k] ? 1 : -1.2) / c.letras.length - mundo.serra[k] * 0.3 / c.letras.length }
      for (const l of vivos) if (l.tipo === 'capital' || l.tipo === 'cidade') for (const q of c.letras) if (Math.abs(q.x - l.x) < 26 && Math.abs(q.y - l.y + 10) < 24) nota -= 0.3
      if (!melhor || nota > melhor.nota) melhor = { ...c, nota }
    }
    if (melhor && melhor.nota > 0.1) tentar(melhor)
    if (jeito.brasoes) {
      const t = entre(r.folga * 0.4, 30, 46) / Math.max(1, px * 0.62)
      for (const [ox, oy] of [[0, 1.3], [0, -1.3], [1.6, 0.9], [-1.6, 0.9], [1.6, -0.9], [-1.6, -0.9], [0, 2.4], [2.6, 0], [-2.6, 0]]) { const x = r.x + ox * t, y = r.y + oy * t, k = celula(GROSSA, x, y); if (donoDe[k] === r.id && mundo.terra[k] && vivos.every((l) => Math.hypot(l.x - x, l.y - y) > t * 0.6 + TIPOS_DE_LUGAR[l.tipo].raio * 0.8) && tentar({ id: `brasao-${r.id}`, tipo: 'brasao', texto: '', fonte: 'reta', w: 0, espaco: 0, icone: 0, ix: 0, iy: 0, reino: r.id, x, y, tam: t, caixas: [[x - t / 2, y - t / 2, x + t / 2, y + t / 2]] })) break }
    }
  }
  // Os símbolos também ocupam lugar: nenhum nome passa por cima de um castelo.
  const caixaDe = new Map<string, Caixa>()
  for (const l of vivos) { const q = TIPOS_DE_LUGAR[l.tipo].raio * (jeito.pontos ? 0.28 : 0.8), m = jeito.pontos ? Math.max(3.4 / px * 2, 3) : 0; caixaDe.set(l.id, m ? [l.x - m, l.y - m, l.x + m, l.y + m] : [l.x - q * 0.78, l.y - q * 1.4, l.x + q * 0.72, l.y + q * 0.24]) }

  const dosLugares = (tipos: readonly TipoDeLugar[]) => {
    for (const l of vivos) { const c = caixaDe.get(l.id); if (c && tipos.includes(l.tipo)) ocupado.por(c) }
    for (const l of vivos) {
      const dele = caixaDe.get(l.id)
      if (!dele || !tipos.includes(l.tipo) || !jeito.nomes.lugar) continue
      const t = jeito.tamanho[l.tipo] || 10.5, tam = Math.min(t, t * 0.86 + detalhe * 1.4) / px * (1.05 + detalhe * 0.12), f = jeito.letra[l.tipo] || jeito.letra.lugar, texto = caixa(l.tipo)(l.nome), w = medir(f, texto, tam)
      const [x0, y0, x1, y1] = dele, v = tam * 0.3, cx = l.x, folga = tam * 0.32 + 1
      const cantos = jeito.pontos ? [[x1 + folga + w / 2, l.y + v], [x0 - folga - w / 2, l.y + v], [cx, y0 - folga * 0.8], [cx, y1 + tam * 0.95]] : [[cx, y1 + tam * 0.92], [cx, y0 - folga * 0.9], [x1 + folga + w / 2, l.y - 2], [x0 - folga - w / 2, l.y - 2], [cx + w * 0.4, y1 + tam * 0.92], [cx - w * 0.4, y1 + tam * 0.92]]
      for (const [x, y] of cantos) if (tentar(reto(l.id, l.tipo, texto, x, y, f, tam, 0, { lugar: l.id }))) break
    }
  }
  dosLugares(['capital'])

  // 2. Mares e oceanos: no meio da água, em arco largo.
  if (jeito.nomes.mar) for (const g of geografia.mares) {
    const texto = caixa('mar')(g.nome), f = jeito.letra.mar, n = [...texto].length
    procura: for (const fator of [1, 0.72, 0.5]) {
      const L = entre(g.folga * 2.5 * fator, 70, g.oceano ? 620 : 330), tam = Math.min(entre(L / (n * (g.oceano ? 1.3 : 0.95)), 9, g.oceano ? 30 : 20), 58 / px), espaco = entre((L / tam - medir(f, texto, 1)) / Math.max(1, n - 1), 0.05, 0.9)
      for (const ang of [g.ang, g.ang * 0.4, 0]) for (const curva of [0.5, -0.5]) for (const [ox, oy] of [[0, 0], [0, 36], [0, -36]]) {
        const c = curvo(g.id, 'mar', texto, arco(g.x + ox, g.y + oy, ang, L * 1.08, curva), f, tam, espaco)
        if (c && c.letras.every((q) => amostra(mundo.nota, FINA, q.x, q.y) < -0.01) && tentar(c)) break procura
      }
    }
  }
  dosLugares(['cidade', 'porto'])
  // 3. Serras, no fio da crista; depois matas, desertos, lagos e ilhas.
  if (jeito.nomes.terra) for (const g of geografia.serras) {
    const texto = caixa('serra')(g.nome), f = jeito.letra.serra, n = [...texto].length, L = comprimento(g.pts), tam = Math.min(entre(L / (n * 1.35), 8.5, 15), 30 / px)
    for (const meio of [0.5, 0.35, 0.65, 0.2, 0.8]) if (tentar(curvo(g.id, 'serra', texto, g.pts, f, tam, entre((L * 0.62 / tam - medir(f, texto, 1)) / n, 0.08, 0.5), meio))) break
  }
  dosLugares(['fortaleza', 'ruina', 'misterio'])
  if (jeito.nomes.terra) for (const g of geografia.regioes) {
    if (g.nivel > detalhe) continue
    const texto = caixa('regiao')(g.nome), f = jeito.letra.regiao, tam = Math.min(entre(g.folga * 0.34, 8, 16), 26 / px)
    for (const [ox, oy] of [[0, 0], [0, tam * 1.6], [0, -tam * 1.6], [g.folga * 0.4, 0], [-g.folga * 0.4, 0], [0, tam * 3.4], [0, -tam * 3.4]]) if (tentar(reto(g.id, 'regiao', texto, g.x + ox, g.y + oy, f, tam, 0.06))) break
  }
  // 4. Rios: a letra segue a água, um pouco acima dela.
  if (jeito.nomes.rio) for (const g of geografia.rios) {
    if (g.nivel > detalhe) continue
    const texto = g.nome, f = jeito.letra.rio, tam = Math.min(8.5, 12 / px)
    for (const meio of [0.55, 0.4, 0.7, 0.28, 0.85]) if (tentar(curvo(g.id, 'rio', texto, g.pts, f, tam, 0.06, meio, tam * 0.62))) break
  }
  dosLugares(['templo', 'mina', 'torre', 'vila'])
  return saida
}

/** No estilo temático, o nome fica embaixo do ícone grande, em uma ou duas linhas. */
type Reto = (id: string, tipo: string, texto: string, x: number, y: number, f: Letra, tam: number, espaco?: number, extra?: Partial<Rotulo>) => Rotulo
function comIcone(r: Reino, texto: string, f: Letra, px: number, reto: Reto): Rotulo {
  const tam = Math.min(entre(r.folga * 0.3, 11, 34), 84 / px), icone = entre(r.folga * 0.62, 22, 84)
  const c = reto(`reino-${r.id}`, 'reino', texto, r.x, r.y + icone * 0.62 + tam * 0.3, f, tam, 0.04, { icone, ix: r.x, iy: r.y - icone * 0.12 })
  c.caixas.push([r.x - icone * 0.55, r.y - icone * 0.72, r.x + icone * 0.55, r.y + icone * 0.44])
  return c
}

/** O eixo comprido do reino em volta do meio dele, sem deixar o nome ficar em pé. */
function eixoDoReino(mundo: Mundo, r: Reino): { ang: number; comp: number } {
  const { w, passo } = GROSSA, dono = mundo.reinos.deDoNome || mundo.reinos.de
  let xx = 0, yy = 0, xy = 0, n = 0
  for (let k = 0; k < dono.length; k += 3) {
    if (dono[k] !== r.id || !mundo.terra[k]) continue
    const dx = (k % w) * passo - r.x, dy = Math.floor(k / w) * passo - r.y
    if (dx * dx + dy * dy > 340 * 340) continue
    xx += dx * dx; yy += dy * dy; xy += dx * dy; n += 1
  }
  const a = 0.5 * Math.atan2(2 * xy, xx - yy), l = Math.sqrt((xx + yy + Math.hypot(xx - yy, 2 * xy)) / 2 / Math.max(1, n))
  return { ang: entre(a, -0.85, 0.85), comp: l * 3.3 }
}

/** O traço da serra ou do rio alisado e virado para se ler da esquerda para a direita. */
export function trilhoDeNome(pts: ArrayLike<number>, passo = 16): Float32Array {
  let p = repartir(pts, passo)
  for (let v = 0; v < 4; v += 1) { const q = p.slice(); for (let i = 2; i < p.length - 2; i += 1) q[i] = (p[i - 2] + p[i] * 2 + p[i + 2]) / 4; p = q }
  if (p[p.length - 2] < p[0]) { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { q[i] = p[p.length - 2 - i]; q[i + 1] = p[p.length - 1 - i] } p = q }
  return p
}
