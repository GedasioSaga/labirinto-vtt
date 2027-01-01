/**
 * OS CAMINHOS: estrada que contorna a serra e aproveita a que já existe, e rota de navio que se afasta das pedras. A mesma
 * busca serve ao grupo que viaja e à régua que mede dias.
 */
import type { EscolhasDoMundo, GestoDoMundo, ModoDeViagem, PontoDoMundo } from '../../types/mapa/mundo'
import type { Caminhos, Chao, Estrada, Lugar, Rota, Trajeto } from './tipos'
import { Fila, GROSSA, celula, comprimento, cortarCantos, criarRuido } from './base'

const VX = [1, -1, 0, 0, 1, 1, -1, -1], VY = [0, 0, 1, -1, 1, -1, 1, -1]
type Custo = (k: number) => number

/** `dia`: quilômetros por dia, de fábrica. O mestre pode trocar em cada mundo. */
export const MODOS: Record<ModoDeViagem, { nome: string; dia: number; chao: 'terra' | 'mar' | 'ar' }> = {
  pe: { nome: 'A pé', dia: 32, chao: 'terra' }, cavalo: { nome: 'A cavalo', dia: 62, chao: 'terra' }, carroca: { nome: 'De carroça', dia: 40, chao: 'terra' }, navio: { nome: 'De navio', dia: 170, chao: 'mar' }, dirigivel: { nome: 'De dirigível', dia: 420, chao: 'ar' },
}

/** As malhas da busca, feitas uma vez: cada caminho novo só troca o número da vez. */
let mesa: { gasto: Float64Array; veio: Int32Array; marca: Uint32Array; fila: Fila; vez: number } | null = null

/** Caminho mais barato entre duas células, ou nulo. `custo(k)` devolve 0 onde não se passa. */
function buscar(de: number, para: number, custo: Custo, minimo: number, limite = 60000): number[] | null {
  const { w, h } = GROSSA
  mesa ??= { gasto: new Float64Array(w * h), veio: new Int32Array(w * h), marca: new Uint32Array(w * h), fila: new Fila(4096), vez: 0 }
  mesa.vez += 1
  const { gasto, veio, marca, fila, vez } = mesa, px = para % w, py = Math.floor(para / w)
  fila.n = 0
  const palpite = (k: number) => Math.hypot(k % w - px, Math.floor(k / w) - py) * minimo
  gasto[de] = 0; veio[de] = -1; marca[de] = vez; fila.por(de, palpite(de))
  let voltas = 0
  while (fila.n > 0) {
    const k = fila.tirar()
    if (k === para) { const c: number[] = []; for (let i = k; i >= 0; i = veio[i]) c.push(i); return c.reverse() }
    voltas += 1
    if (voltas > limite) return null
    if (fila.valor > gasto[k] + palpite(k) + 1e-3) continue
    const x = k % w, y = (k - x) / w
    for (let v = 0; v < 8; v += 1) {
      const nx = x + VX[v], ny = y + VY[v]
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const n = ny * w + nx, c = custo(n)
      if (!c) continue
      // Na diagonal os dois lados têm de deixar passar: o caminho não corta a ponta do mar nem da terra.
      if (v > 3 && (!custo(y * w + nx) || !custo(ny * w + x))) continue
      const g = gasto[k] + c * (v > 3 ? 1.414 : 1)
      if (marca[n] !== vez || g < gasto[n] - 1e-4) { marca[n] = vez; gasto[n] = g; veio[n] = k; fila.por(n, g + palpite(n)) }
    }
  }
  return null
}

const PASSEIO = criarRuido(4077)
/** Ninguém anda reto: cada ponto sai um pouco do lugar, sempre igual naquele lugar, então estradas que se juntam casam. */
function torto(x: number, y: number, passa: Custo, quanto: number): [number, number] {
  for (const f of [1, 0.4]) { const a = x + PASSEIO.n(x / 38, y / 38) * quanto * f, b = y + PASSEIO.n(x / 38 + 70, y / 38) * quanto * f; if (passa(celula(GROSSA, a, b))) return [a, b] }
  return [x, y]
}
/** Alisa o caminho. Se a curva cortar uma ponta de água, tenta de novo mais presa às células; a última tentativa passa sempre. */
export const emTraco = (celulas: readonly number[], a: PontoDoMundo, b: PontoDoMundo, passa: Custo, presas = true): Float32Array => {
  const { w, passo } = GROSSA, n = celulas.length
  let p: Float32Array = new Float32Array(0)
  for (const [solta, pulo, cortes] of [[12, n > 7 ? 2 : 1, 2], [5, 1, 2], [0, 1, 1]]) {
    const pts = presas ? [a.x, a.y] : [...torto(a.x, a.y, passa, solta)]
    for (let i = 1; i < n - 1; i += pulo) pts.push(...torto((celulas[i] % w + 0.5) * passo, (Math.floor(celulas[i] / w) + 0.5) * passo, passa, presas ? solta * Math.min(1, i / 6, (n - 1 - i) / 6) : solta))
    pts.push(...(presas ? [b.x, b.y] : torto(b.x, b.y, passa, solta)))
    p = cortarCantos(new Float32Array(pts), cortes, false)
    let firme = true
    for (let i = 2; i < p.length && firme; i += 2) firme = passa(celula(GROSSA, p[i], p[i + 1])) > 0 && passa(celula(GROSSA, (p[i] + p[i - 2]) / 2, (p[i + 1] + p[i - 1]) / 2)) > 0
    if (firme) break
  }
  return p
}
const daCelula = (l: PontoDoMundo): number => Math.floor(l.y / GROSSA.passo) * GROSSA.w + Math.floor(l.x / GROSSA.passo)
/** A célula de terra (ou de mar) mais perto do lugar. */
function perto(k0: number, serve: (k: number) => number | boolean, raio = 5): number {
  const { w, h } = GROSSA, x = k0 % w, y = Math.floor(k0 / w)
  let melhor = -1, d = Infinity
  for (let j = -raio; j <= raio; j += 1) for (let i = -raio; i <= raio; i += 1) {
    const a = x + i, b = y + j
    if (a < 0 || b < 0 || a >= w || b >= h || !serve(b * w + a)) continue
    if (i * i + j * j < d) { d = i * i + j * j; melhor = b * w + a }
  }
  return melhor
}

/** Quanto a serra pesa no caminho. De rodas se dá a volta nela, e a estrada vale mais. */
const SERRA_A_PE = 16, SERRA_DE_RODAS = 44
const custoDeTerra = (m: Chao, estrada: Uint8Array, serra = SERRA_A_PE): Custo => (k: number) => {
  if (!m.terra[k] || m.lago[k]) return 0
  const base = 1 + m.serra[k] ** 1.5 * serra + (m.vazao[k] > m.corte ? 1.6 : 0) + (m.terra[k] < 9 ? 2 : 0) + (m.bioma[k] === 9 ? 1.5 : 0)
  return estrada[k] ? Math.max(0.4, base * 0.3) : base
}

type EstradaDele = Extract<GestoDoMundo, { tipo: 'estrada' }>
/** O par de lugares, em qualquer ordem. */
export const parDaEstrada = (a: string, b: string): string => [a, b].sort().join(' ')
/** Até onde se procura chão firme em volta do ponto que ele puxou, em células. */
const FIRME_PERTO = 9
/** O caminho que passa pelos pontos dele. Um trecho sem passagem e ele volta a ser o da conta: a estrada nunca some por um ponto ruim. */
function passarPor(de: number, para: number, a: Lugar, dele: EstradaDele | undefined, custo: Custo): number[] | null {
  const vias: number[] = [], pts = dele?.pts ?? []
  for (let i = 0; i < pts.length; i += 2) { const k = perto(celula(GROSSA, pts[i], pts[i + 1]), custo, FIRME_PERTO); if (k >= 0) vias.push(k) }
  if (dele && dele.a !== a.id) vias.reverse()
  const c = [de]
  for (const k of vias.length ? [...vias, para] : []) { const t = buscar(c[c.length - 1], k, custo, 0.4, 26000); if (!t) return buscar(de, para, custo, 0.4, 26000); c.push(...t.slice(1)) }
  return vias.length ? c : buscar(de, para, custo, 0.4, 26000)
}

export function fazerCaminhos(e: EscolhasDoMundo, m: Chao, lugares: readonly Lugar[], km: number, gestos: readonly GestoDoMundo[] = []): Caminhos {
  const estrada = new Uint8Array(m.terra.length), estradas: Estrada[] = [], rotas: Rota[] = [], trajetos: Trajeto[] = []
  if (e.estradas) {
    const custo = custoDeTerra(m, estrada), dele = new Map<string, EstradaDele>()
    for (const g of gestos) if (g.tipo === 'estrada') dele.set(parDaEstrada(g.a, g.b), g)
    const grandes = lugares.filter((l) => ['capital', 'cidade', 'porto', 'fortaleza'].includes(l.tipo)), pequenos = lugares.filter((l) => ['vila', 'mina', 'templo'].includes(l.tipo))
    const abrir = (a: Lugar, b: Lugar, tipo: Estrada['tipo']) => {
      const minha = dele.get(parDaEstrada(a.id, b.id))
      // A que ele tirou conta como feita: se não contasse, outra nasceria ao lado para ligar os mesmos dois.
      if (minha?.fora) return true
      const de = perto(daCelula(a), custo), para = perto(daCelula(b), custo)
      if (de < 0 || para < 0) return false
      const c = passarPor(de, para, a, minha, custo)
      if (!c) return false
      // O trecho que já era estrada não é desenhado de novo: a nova começa onde se separa da velha.
      let trecho: number[] = []
      const fechar = () => { if (trecho.length > 2) { const p = emTraco(trecho, centro(trecho[0]), centro(trecho[trecho.length - 1]), custo, false); estradas.push({ a: a.id, b: b.id, tipo, pts: p, km: comprimento(p) * km }) } trecho = [] }
      const centro = (k: number) => ({ x: (k % GROSSA.w + 0.5) * GROSSA.passo, y: (Math.floor(k / GROSSA.w) + 0.5) * GROSSA.passo })
      for (let i = 0; i < c.length; i += 1) { trecho.push(c[i]); if (estrada[c[i]] && i > 0 && estrada[c[i - 1]]) { if (trecho.length > 2) { trecho.pop(); fechar() } trecho = [c[i]] } }
      if (!(estrada[c[c.length - 1]] && estrada[c[c.length - 2]])) fechar()
      for (const k of c) estrada[k] = 1
      trajetos.push({ a: a.id, b: b.id, tipo, cel: Int32Array.from(c) })
      return true
    }
    // Árvore de menor distância entre os grandes de cada terra firme, e um atalho para quem ficou com um caminho só.
    const ligados = new Set<string>()
    const pares: [number, number, number][] = []
    for (let i = 0; i < grandes.length; i += 1) for (let j = i + 1; j < grandes.length; j += 1) {
      const a = grandes[i], b = grandes[j], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d < 620 && m.ilha[perto(daCelula(a), (k) => m.ilha[k] >= 0)] === m.ilha[perto(daCelula(b), (k) => m.ilha[k] >= 0)]) pares.push([d * (a.reino === b.reino ? 0.8 : 1.15), i, j])
    }
    pares.sort((a, b) => a[0] - b[0])
    const raiz = grandes.map((_, i) => i), achar = (i: number) => { while (raiz[i] !== i) { raiz[i] = raiz[raiz[i]]; i = raiz[i] } return i }
    const grau = new Int32Array(grandes.length)
    for (const [d, i, j] of pares) {
      const novo = achar(i) !== achar(j)
      if (!novo && !(d < 190 && grau[i] < 2 && grau[j] < 2)) continue
      if (abrir(grandes[i], grandes[j], 'real')) { raiz[achar(i)] = achar(j); grau[i] += 1; grau[j] += 1; ligados.add(grandes[i].id); ligados.add(grandes[j].id) }
    }
    for (const p of pequenos) {
      const alvo = lugares.filter((l) => l !== p && (ligados.has(l.id) || l.tipo === 'vila')).map((l): [number, Lugar] => [Math.hypot(l.x - p.x, l.y - p.y), l]).sort((a, b) => a[0] - b[0]).slice(0, 2).find(([d, l]) => d < 170 && m.ilha[daCelula(l)] === m.ilha[daCelula(p)])
      if (alvo && abrir(p, alvo[1], 'trilha')) ligados.add(p.id)
    }
    // As que ele abriu e a conta não faria.
    const feitas = new Set(trajetos.map((t) => parDaEstrada(t.a, t.b)))
    for (const [par, g] of dele) { const a = lugares.find((l) => l.id === g.a), b = lugares.find((l) => l.id === g.b); if (a && b && !g.fora && !feitas.has(par)) abrir(a, b, 'real') }
  }
  if (e.rotas) {
    const custo = custoDeMar(m), portos = lugares.filter((l) => l.tipo === 'porto' || (l.tipo === 'capital' && l.costa)), feitos = new Set<string>()
    for (const p of portos) {
      const perto2 = portos.filter((q) => q !== p).map((q): [number, Lugar] => [Math.hypot(q.x - p.x, q.y - p.y), q]).filter(([d]) => d > 120).sort((a, b) => a[0] - b[0]).slice(0, 2)
      for (const [, q] of perto2) {
        const chave = [p.id, q.id].sort().join()
        if (feitos.has(chave)) continue
        feitos.add(chave)
        const r = navegar(custo, p, q)
        if (r && r.length > 24 && comprimento(r) < Math.hypot(p.x - q.x, p.y - q.y) * 2.6) { const d = comprimento(r) * km; rotas.push({ a: p.id, b: q.id, pts: r, km: d, dias: Math.max(1, Math.round(d / MODOS.navio.dia)) }) }
      }
    }
  }
  return { estradas, rotas, estrada, trajetos }
}

const custoDeMar = (m: Chao): Custo => (k: number) => { if (m.terra[k]) return 0; const d = m.mar[k]; return d < 9 ? 5 : d < 20 ? 2.2 : 1 }
function navegar(custo: Custo, a: PontoDoMundo, b: PontoDoMundo): Float32Array | null {
  const de = perto(daCelula(a), custo, AGUA_PERTO), para = perto(daCelula(b), custo, AGUA_PERTO)
  if (de < 0 || para < 0) return null
  const c = buscar(de, para, custo, 1, 60000)
  return c && emTraco(c, a, b, custo)
}

/** O caminho do grupo, ou o da régua: por terra ele usa as estradas, por mar sai do porto, e o dirigível vai reto. */
export function acharCaminho(m: Chao, caminhos: Pick<Caminhos, 'estrada'>, a: PontoDoMundo, b: PontoDoMundo, modo: ModoDeViagem): Float32Array | null {
  if (MODOS[modo].chao === 'ar') return new Float32Array([a.x, a.y, b.x, b.y])
  if (MODOS[modo].chao === 'mar') return navegar(custoDeMar(m), a, b)
  const custo = custoDeTerra(m, caminhos.estrada, modo === 'carroca' ? SERRA_DE_RODAS : SERRA_A_PE), de = perto(daCelula(a), custo), para = perto(daCelula(b), custo)
  if (de < 0 || para < 0) return null
  const c = buscar(de, para, custo, 0.4, 82000)
  return c && emTraco(c, a, b, custo)
}

/** Até onde se procura água em volta do lugar, em células: é o que o navio precisa para sair e para chegar. */
const AGUA_PERTO = 7
/** A frase de por que não há caminho deste jeito. Só se pergunta quando ele não foi achado. */
export function porQueNaoVai(m: Chao, a: PontoDoMundo, b: PontoDoMundo, modo: ModoDeViagem): string {
  const noMar = MODOS[modo].chao === 'mar', serve = noMar ? (k: number) => !m.terra[k] : (k: number) => m.terra[k] > 0 && !m.lago[k], longe = (p: PontoDoMundo): boolean => perto(daCelula(p), serve, noMar ? AGUA_PERTO : undefined) < 0
  if (longe(a)) return noMar ? 'O navio precisa de água: o grupo está longe do mar.' : 'Por terra não há caminho: o grupo está no meio da água.'
  if (longe(b)) return noMar ? 'Esse destino fica longe do mar.' : 'Por terra não há caminho: esse destino fica no meio da água.'
  return noMar ? 'Nenhum mar liga os dois lugares.' : 'Por terra não há caminho: tem água no meio.'
}
