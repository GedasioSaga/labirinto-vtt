/**
 * OS PEDAÇOS DO SORTEIO: a ilha, o lago e a floresta que nasceram com o mundo, recortados para andar, crescer, ser copiados ou sair. O recorte vem
 * sempre do mundo sem desenho (`Lembranca`), e por isso a ordem dos gestos não importa: mover a primeira não estraga a cópia que saiu dela.
 *
 * Mundo sem gesto de pedaço não passa por conta nenhuma daqui, e continua igual letra por letra.
 */
import type { GestoDoMundo } from '../../types/mapa/mundo'
import { ESCALA_MAXIMA, ESCALA_MINIMA, FINA, GROSSA, amostra, celula, entre } from './base'
import type { Geografia, LagoDoSorteio, Lembranca, RegiaoComNome } from './tipos'

export interface Pedaco { id: number; terra: boolean; area: number; borda: boolean; x: number; y: number }
type Levado<T extends 'pedaco' | 'mata'> = Extract<GestoDoMundo, { tipo: T }>
export type GestoDePedaco = Levado<'pedaco'>
export type QualPedaco = GestoDePedaco['qual']

/** Água fechada menor que isto é lago; maior, é mar de dentro. Em células da malha fina, como as de baixo. */
export const AREA_DO_LAGO = 9000
/** Maior que isto é continente, e continente não se pega. */
const AREA_DA_ILHA = 30_000
const AREA_MINIMA = 6
/** A altura do chão raso que fica no buraco: o bastante para a costa não hesitar. */
const RASO = 0.02
/** O porto fica na beira, e às vezes meia célula dentro da água. */
const FOLGA_DA_BEIRA = 7
const MARGEM = 2

/** Cada pedaço ligado de água ou de terra da malha fina: a área e se encosta na borda da folha. */
export function pedacos(nota: Float32Array, w: number, h: number): { de: Int32Array; lista: Pedaco[] } {
  const de = new Int32Array(w * h).fill(-1), lista: Pedaco[] = [], pilha = new Int32Array(w * h)
  for (let i = 0; i < nota.length; i += 1) {
    if (de[i] >= 0) continue
    const terra = nota[i] > 0, id = lista.length
    let n = 0, area = 0, borda = false, sx = 0, sy = 0
    pilha[n] = i; n += 1; de[i] = id
    while (n > 0) {
      n -= 1
      const k = pilha[n], x = k % w, y = (k - x) / w
      area += 1; sx += x; sy += y
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) borda = true
      if (x > 0 && de[k - 1] < 0 && nota[k - 1] > 0 === terra) { de[k - 1] = id; pilha[n] = k - 1; n += 1 }
      if (x < w - 1 && de[k + 1] < 0 && nota[k + 1] > 0 === terra) { de[k + 1] = id; pilha[n] = k + 1; n += 1 }
      if (y > 0 && de[k - w] < 0 && nota[k - w] > 0 === terra) { de[k - w] = id; pilha[n] = k - w; n += 1 }
      if (y < h - 1 && de[k + w] < 0 && nota[k + w] > 0 === terra) { de[k + w] = id; pilha[n] = k + w; n += 1 }
    }
    lista.push({ id, terra, area, borda, x: (sx / area + 0.5) * FINA.passo, y: (sy / area + 0.5) * FINA.passo })
  }
  return { de, lista }
}

/* ---- a ilha e o lago ---- */
/** Um pedaço visto de perto: a primeira célula (que o nomeia), o meio e metade do lado maior, em `u`, e a caixa dele em células. */
export interface Retrato { qual: QualPedaco; id: number; k: number; x: number; y: number; raio: number; caixa: readonly [number, number, number, number] }
interface Album { de: Int32Array; lista: Pedaco[]; prontos: Map<number, Retrato | null> }
/** Contar os pedaços da folha inteira leva uns 20 ms: uma vez por mundo basta. */
const albuns = new WeakMap<Float32Array, Album>()
function albumDe(nota: Float32Array): Album {
  const ja = albuns.get(nota)
  if (ja) return ja
  const novo: Album = { ...pedacos(nota, FINA.w, FINA.h), prontos: new Map() }
  albuns.set(nota, novo)
  return novo
}
/** A ilha ou o lago que passa por esta célula da malha fina. O continente e o mar aberto não são de ninguém. */
export function retratoEm(nota: Float32Array, celulaFina: number): Retrato | null {
  const { de, lista, prontos } = albumDe(nota), id = de[celulaFina], p = lista[id], ja = prontos.get(id)
  if (ja !== undefined) return ja
  if (!p || p.borda || p.area < AREA_MINIMA || p.area >= (p.terra ? AREA_DA_ILHA : AREA_DO_LAGO)) { prontos.set(id, null); return null }
  const k = de.indexOf(id)
  let x0 = Infinity, x1 = 0, y1 = 0
  for (let i = k; i < de.length; i += 1) if (de[i] === id) { const x = i % FINA.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.floor(i / FINA.w) }
  const y0 = Math.floor(k / FINA.w), meio = (a: number, b: number): number => Math.round((a + b + 1) / 2) * FINA.passo
  const retrato: Retrato = { qual: p.terra ? 'ilha' : 'lago', id, k, x: meio(x0, x1), y: meio(y0, y1), raio: Math.ceil(Math.max(x1 - x0 + 1, y1 - y0 + 1) * FINA.passo / 2), caixa: [x0, y0, x1, y1] }
  prontos.set(id, retrato)
  return retrato
}
const comRetrato = (limpa: Float32Array, gestos: readonly GestoDoMundo[], qual?: QualPedaco): { g: GestoDePedaco; r: Retrato }[] => gestos.flatMap((g) => {
  const r = g.tipo === 'pedaco' && (!qual || g.qual === qual) ? retratoEm(limpa, g.k) : null
  return g.tipo === 'pedaco' && r?.qual === g.qual ? [{ g, r }] : []
})

/** Este ponto do mapa de agora está na ilha (ou no lago) deste gesto? Diz qual é ele no mundo sem desenho. */
function noMundoLimpo(limpa: Float32Array, r: Retrato, { x, y, escala }: Pick<GestoDePedaco, 'x' | 'y' | 'escala'>, px: number, py: number, folga = FOLGA_DA_BEIRA): [number, number] | null {
  const { de } = albumDe(limpa), a = r.x + (px - x) / escala, b = r.y + (py - y) / escala, f = folga / escala, aqui = celula(FINA, a, b)
  if (de[aqui] === r.id) return [a, b]
  // O ponto na terra de outro pedaço é do outro, por mais perto que esteja.
  if (limpa[aqui] > 0 === (r.qual === 'ilha')) return null
  for (const [dx, dy] of [[f, 0], [-f, 0], [0, f], [0, -f]]) if (de[celula(FINA, a + dx, b + dy)] === r.id) return [a, b]
  return null
}
/** O pedaço de um gesto cobre este ponto? */
export function cobre(limpa: Float32Array, g: GestoDePedaco, x: number, y: number): boolean { const r = retratoEm(limpa, g.k); return r !== null && noMundoLimpo(limpa, r, g, x, y) !== null }

/** O desenho do pedaço e de um palmo em volta, com o resto do mapa apagado: o vizinho não vai junto. */
function janelaDe(limpa: Float32Array, { qual, id, caixa: [x0, y0, x1, y1] }: Retrato): { nota: Float32Array; w: number; h: number; ox: number; oy: number } {
  const { de } = albumDe(limpa), w = x1 - x0 + 1 + MARGEM * 2, h = y1 - y0 + 1 + MARGEM * 2, nota = new Float32Array(w * h)
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const x = Math.min(FINA.w - 1, Math.max(0, x0 - MARGEM + i)), y = Math.min(FINA.h - 1, Math.max(0, y0 - MARGEM + j)), k = y * FINA.w + x, v = limpa[k], alheio = de[k] !== id && v > 0 === (qual === 'ilha')
    nota[j * w + i] = alheio ? (qual === 'ilha' ? -RASO : RASO) : v
  }
  return { nota, w, h, ox: (x0 - MARGEM) * FINA.passo, oy: (y0 - MARGEM) * FINA.passo }
}
function colar(nota: Float32Array, limpa: Float32Array, g: GestoDePedaco, r: Retrato): void {
  const { passo, w, h } = FINA, janela = janelaDe(limpa, r), malha = { passo, w: janela.w, h: janela.h }, dentro = (v: number, teto: number): number => Math.min(teto - 1, Math.max(0, Math.floor(v / passo)))
  const ax = g.x + (janela.ox - r.x) * g.escala, ay = g.y + (janela.oy - r.y) * g.escala, bx = ax + janela.w * passo * g.escala, by = ay + janela.h * passo * g.escala
  for (let j = dentro(ay, h); j <= dentro(by, h); j += 1) for (let i = dentro(ax, w); i <= dentro(bx, w); i += 1) {
    const x = (i + 0.5) * passo, y = (j + 0.5) * passo
    if (x < ax || y < ay || x > bx || y > by) continue
    const k = j * w + i, v = amostra(janela.nota, malha, r.x + (x - g.x) / g.escala - janela.ox, r.y + (y - g.y) / g.escala - janela.oy)
    nota[k] = g.qual === 'ilha' ? Math.max(nota[k], v) : Math.min(nota[k], v)
  }
}
/** O lago que ele já juntou ao mar com o pincel é mar: não se enche de terra. */
function fechado(nota: Float32Array, de: Int32Array, { id, caixa: [x0, y0, x1, y1] }: Retrato): boolean {
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) { const k = y * FINA.w + x; if (de[k] === id) for (const v of [k - 1, k + 1, k - FINA.w, k + FINA.w]) if (de[v] !== id && nota[v] <= 0) return false }
  return true
}
/** Tira e cola as ilhas (ou os lagos). Todos saem antes de qualquer um entrar: quem vai para o lugar do outro não some com ele. */
export function mudarPedacos(nota: Float32Array, limpa: Float32Array | undefined, gestos: readonly GestoDoMundo[], qual: QualPedaco): void {
  if (!limpa) return
  const deles = comRetrato(limpa, gestos, qual)
  if (!deles.length) return
  const { de } = albumDe(limpa)
  for (const { g, r } of deles) if (!g.copia && (qual === 'ilha' || fechado(nota, de, r))) {
    const [x0, y0, x1, y1] = r.caixa
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) { const k = y * FINA.w + x; if (de[k] === r.id) nota[k] = (qual === 'ilha' ? -1 : 1) * (Math.abs(nota[k]) + RASO) }
  }
  for (const { g, r } of deles) if (!g.fora) colar(nota, limpa, g, r)
}

interface Recorte { g: GestoDePedaco; r: Retrato }
/** As ilhas que saíram do lugar em que nasceram. A cópia não tira a primeira de lá. */
const ilhasLevadas = (limpa: Float32Array, gestos: readonly GestoDoMundo[]): Recorte[] => comRetrato(limpa, gestos, 'ilha').filter(({ g }) => !g.copia)
const emCasa = (r: Retrato): Pick<GestoDePedaco, 'x' | 'y' | 'escala'> => ({ x: r.x, y: r.y, escala: 1 })
const noLugarNovo = ({ g, r }: Recorte, x: number, y: number): [number, number] => [g.x + (x - r.x) * g.escala, g.y + (y - r.y) * g.escala]
/** Cada casa da malha grossa em volta do recorte, com o ponto do mundo sem desenho de que ela veio. */
function casasDa(limpa: Float32Array, r: Retrato, onde: Pick<GestoDePedaco, 'x' | 'y' | 'escala'>, folga: number, f: (k: number, a: number, b: number) => void): void {
  const { w, h, passo } = GROSSA, R = r.raio * onde.escala + passo, de = (v: number, teto: number): number => Math.min(teto - 1, Math.max(0, Math.floor(v / passo)))
  for (let y = de(onde.y - R, h); y <= de(onde.y + R, h); y += 1) for (let x = de(onde.x - R, w); x <= de(onde.x + R, w); x += 1) { const p = noMundoLimpo(limpa, r, onde, (x + 0.5) * passo, (y + 0.5) * passo, folga); if (p) f(y * w + x, ...p) }
}
/**
 * O que existia antes do desenho, já com as ilhas no lugar novo: a cidade, o vulcão, a sede, a mata e os nomes andam com a ilha em que estavam, e
 * saem com a que saiu. A terra dela conta como antiga: nenhum lugar nasce sozinho por causa da mudança.
 */
export function comAsIlhas(antes: Lembranca, gestos: readonly GestoDoMundo[]): Lembranca {
  const { nota: limpa } = antes, deles = comRetrato(limpa, gestos, 'ilha')
  if (!deles.length) return antes
  const { w, passo } = GROSSA, terra = antes.terra.slice(), bioma = antes.bioma.slice(), regiaoDe = antes.geografia.regiaoDe.slice(), levadas = ilhasLevadas(limpa, gestos)
  const aQueLeva = (x: number, y: number): Recorte | undefined => levadas.find(({ r }) => noMundoLimpo(limpa, r, emCasa(r), x, y) !== null)
  const anda = (x: number, y: number): [number, number] | null => { const q = aQueLeva(x, y); return !q ? [x, y] : q.g.fora ? null : noLugarNovo(q, x, y) }
  for (const { r } of levadas) casasDa(limpa, r, emCasa(r), 0, (k) => { regiaoDe[k] = -1; bioma[k] = 0 })
  for (const { g, r } of deles) if (!g.fora) {
    casasDa(limpa, r, g, FOLGA_DA_BEIRA, (k) => { terra[k] ||= 1 })
    if (!g.copia) casasDa(limpa, r, g, 0, (k, a, b) => { const era = celula(GROSSA, a, b); regiaoDe[k] = antes.geografia.regiaoDe[era]; bioma[k] = antes.bioma[era] })
  }
  /** Nenhuma região sai da lista nem troca de posição: é pela posição que `regiaoDe` diz de quem é cada casa. */
  const comAIlha = (q: RegiaoComNome): RegiaoComNome => { const l = aQueLeva(q.x, q.y); if (!l) return q; if (l.g.fora) return { ...q, saiu: true }; const [x, y] = noLugarNovo(l, q.x, q.y); return { ...q, x, y, escala: l.g.escala } }
  const comPonto = <T extends { x: number; y: number }>(lista: readonly T[]): T[] => lista.flatMap((q) => { const p = anda(q.x, q.y); return p ? [{ ...q, x: p[0], y: p[1] }] : [] })
  const comTraco = <T extends { pts: Float32Array }>(lista: readonly T[]): T[] => lista.flatMap((q) => { const m = Math.floor(q.pts.length / 4) * 2, x = q.pts[m], y = q.pts[m + 1], p = anda(x, y); return !p ? [] : p[0] === x && p[1] === y ? [q] : [{ ...q, pts: q.pts.map((v, i) => v + (i % 2 ? p[1] - y : p[0] - x)) }] })
  const sedes = antes.reinos.sedes.map((s) => { const p = anda((s.k % w + 0.5) * passo, (Math.floor(s.k / w) + 0.5) * passo); return p ? { ...s, k: celula(GROSSA, ...p) } : s }), { geografia } = antes
  return { ...antes, terra, bioma, lugares: comPonto(antes.lugares), vulcoes: comPonto(antes.vulcoes), reinos: { ...antes.reinos, sedes }, geografia: { ...geografia, regiaoDe, regioes: geografia.regioes.map(comAIlha), serras: comTraco(geografia.serras), rios: comTraco(geografia.rios) } }
}
/**
 * De que casa vem o clima e o reino de cada uma (`ChaoPreso`): a ilha leva os dela, e o nome da mata vai junto. Onde ela cai em cima de outra terra, vale o da
 * terra. `seca`: era terra com cada pedaço no lugar de origem.
 */
export function deOndeVemOClima(limpa: Float32Array, gestos: readonly GestoDoMundo[], seca: (k: number) => boolean): Int32Array {
  const de = Int32Array.from({ length: GROSSA.w * GROSSA.h }, (_, k) => k), deles = comRetrato(limpa, gestos, 'ilha')
  for (const { g, r } of deles) if (!g.copia) casasDa(limpa, r, emCasa(r), FOLGA_DA_BEIRA, (k) => { de[k] = -1 })
  for (const { g, r } of deles) if (!g.fora) casasDa(limpa, r, g, FOLGA_DA_BEIRA, (k, a, b) => { if (de[k] !== k || !seca(k)) de[k] = celula(GROSSA, a, b) })
  return de
}
/** O lago no meio da ilha que andou já vai no recorte dela; o que só existe por causa do desenho dele anda aqui. */
export function lagosComAsIlhas(lagos: readonly LagoDoSorteio[], gestos: readonly GestoDoMundo[], limpa: Float32Array | undefined): readonly LagoDoSorteio[] {
  const levadas = limpa ? ilhasLevadas(limpa, gestos) : []
  if (!limpa || !levadas.length) return lagos
  const { de } = albumDe(limpa)
  return lagos.flatMap((l) => {
    const meio = celula(FINA, l.x, l.y)
    let margem = meio
    while (limpa[margem] <= 0) margem += 1
    const q = levadas.find(({ r }) => r.id === de[margem])
    if (!q) return [l]
    if (q.g.fora || margem !== meio) return []
    const [x, y] = noLugarNovo(q, l.x, l.y)
    return [{ ...l, x, y }]
  })
}
/** O desenho dele sem os recortes, com o que está em cima de cada ilha de volta ao lugar de onde ela saiu. */
export function semOsPedacos(gestos: readonly GestoDoMundo[], limpa: Float32Array): GestoDoMundo[] {
  const ilhas = ilhasLevadas(limpa, gestos).filter(({ g }) => !g.fora)
  return gestos.filter((q) => q.tipo !== 'pedaco' && q.tipo !== 'mata').map((q) => {
    for (const { g, r } of ilhas) { const [antes] = comOQueEstaEmCima([q], limpa, g, { ...g, ...emCasa(r) }); if (antes !== q) return antes }
    return q
  })
}

/**
 * O que ele pôs ou riscou inteiro em cima da ilha anda com ela; quando ela sai, sai junto. A floresta que ele trouxe de fora fica anotada como
 * tirada: sem a linha, ela voltaria ao lugar de onde veio.
 */
export function comOQueEstaEmCima(gestos: readonly GestoDoMundo[], limpa: Float32Array, era: GestoDePedaco, agora: GestoDePedaco): GestoDoMundo[] {
  const r = era.qual === 'ilha' ? retratoEm(limpa, era.k) : null
  if (!r) return [...gestos]
  const emCima = (x: number, y: number): boolean => noMundoLimpo(limpa, r, era, x, y) !== null, q = agora.escala / era.escala
  const ax = (x: number): number => Math.round((agora.x + (x - era.x) * q) * 2) / 2, ay = (y: number): number => Math.round((agora.y + (y - era.y) * q) * 2) / 2
  return gestos.flatMap((g): GestoDoMundo[] => {
    if (g.tipo === 'pedaco' || g.tipo === 'separar' || g.tipo === 'estrada') return [g]
    if (g.tipo === 'mata') {
      if (g.fora || !emCima(g.x, g.y)) return [g]
      if (agora.fora) return g.copia ? [] : [{ ...g, fora: true }]
      return [{ ...g, x: ax(g.x), y: ay(g.y), escala: entre(Math.round(g.escala * q * 1000) / 1000, ESCALA_MINIMA, ESCALA_MAXIMA) }]
    }
    if ('pts' in g) { const { pts } = g; if (pts.some((_, i) => i % 2 === 0 && !emCima(pts[i], pts[i + 1]))) return [g]; return agora.fora ? [] : [{ ...g, pts: pts.map((v, i) => (i % 2 ? ay(v) : ax(v))) }] }
    if (!('x' in g) || !emCima(g.x, g.y)) return [g]
    return agora.fora ? [] : [{ ...g, x: ax(g.x), y: ay(g.y) }]
  })
}

/* ---- a floresta ---- */
/** O meio, o tamanho e as células de uma região do mundo sem desenho. */
export function retratoDaMata({ regioes, regiaoDe }: Geografia, id: string): { x: number; y: number; raio: number; cel: number[] } | null {
  const i = regioes.findIndex((r) => r.id === id), { w, passo } = GROSSA, cel: number[] = []
  if (i < 0) return null
  let mx = 0, my = 0
  for (let k = 0; k < regiaoDe.length; k += 1) if (regiaoDe[k] === i) { cel.push(k); mx += k % w; my += Math.floor(k / w) }
  if (!cel.length) return null
  // O meio é uma célula dela mesma: numa mata em meia-lua, o meio da conta cairia fora.
  const longe = (k: number): number => Math.hypot(k % w - mx / cel.length, Math.floor(k / w) - my / cel.length), meio = cel.reduce((a, c) => (longe(c) < longe(a) ? c : a))
  return { cel, x: (meio % w + 0.5) * passo, y: (Math.floor(meio / w) + 0.5) * passo, raio: Math.round(Math.sqrt(cel.length / Math.PI) * passo) }
}
/** A mata sobe a serra, e a região conta só o chão baixo: o pedaço do alto entra aqui. */
function comOAlto(cel: readonly number[], { geografia: { regiaoDe }, bioma }: Pick<Lembranca, 'geografia' | 'bioma'>, mancha: Uint8Array): number[] {
  const fila = [...cel], qual = bioma[cel[0]], { w } = GROSSA
  for (const k of fila) mancha[k] = 1
  for (let i = 0; i < fila.length; i += 1) for (const v of vizinhas(fila[i], w)) if (v >= 0 && v < mancha.length && !mancha[v] && bioma[v] === qual && regiaoDe[v] < 0) { mancha[v] = 1; fila.push(v) }
  return fila
}
const vizinhas = (k: number, w: number): number[] => { const x = k % w; return [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w] }
/**
 * Que clima passa a ter cada célula por causa das florestas que andaram, ou -1. O buraco toma o clima de quem está em volta, e a mancha entra com a
 * forma que tinha; o que cair no mar não aparece. A forma vem do mundo sem desenho (`limpo`), e o buraco fica onde a floresta estaria agora
 * (`antes`): a ilha em que ela nasceu pode ter andado.
 */
export function climaDasMatas(gestos: readonly GestoDoMundo[], limpo: Lembranca | null, antes: Lembranca | null, terra: ArrayLike<number>, bioma: ArrayLike<number>, numeroDe: (id: Levado<'mata'>['bioma']) => number): Int16Array | null {
  const deles = limpo ? gestos.flatMap((g) => { const r = g.tipo === 'mata' ? retratoDaMata(limpo.geografia, g.id) : null; return g.tipo === 'mata' && r ? [{ g, r }] : [] }) : []
  if (!limpo || !antes || !deles.length) return null
  const { w, h, passo } = GROSSA, novo = new Int16Array(w * h).fill(-1), saiu = new Uint8Array(w * h), manchas = deles.map(({ g, r }) => {
    const mancha = new Uint8Array(w * h), fila = comOAlto(r.cel, limpo, mancha), qual = limpo.bioma[r.cel[0]]
    const aqui = antes === limpo ? fila : comOAlto(retratoDaMata(antes.geografia, g.id)?.cel ?? [], antes, new Uint8Array(w * h))
    if (!g.copia) for (const k of aqui) if (terra[k] && bioma[k] === qual) saiu[k] = 1
    return { g, r, mancha, fila }
  })
  const fila: number[] = []
  for (let k = 0; k < saiu.length; k += 1) if (terra[k] && !saiu[k] && vizinhas(k, w).some((v) => v >= 0 && v < saiu.length && saiu[v])) fila.push(k)
  for (let i = 0; i < fila.length; i += 1) { const k = fila[i], c = saiu[k] ? novo[k] : bioma[k]; for (const v of vizinhas(k, w)) if (v >= 0 && v < saiu.length && saiu[v] && novo[v] < 0) { novo[v] = c; fila.push(v) } }
  for (let k = 0; k < saiu.length; k += 1) if (saiu[k] && novo[k] < 0) novo[k] = numeroDe('pradaria')
  for (const { g, r, mancha, fila: cel } of manchas) if (!g.fora) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const k of cel) { const x = (k % w) * passo, y = Math.floor(k / w) * passo; x0 = Math.min(x0, x); x1 = Math.max(x1, x + passo); y0 = Math.min(y0, y); y1 = Math.max(y1, y + passo) }
    const para = (v: number, meio: number, novoMeio: number, teto: number): number => Math.min(teto - 1, Math.max(0, Math.floor((novoMeio + (v - meio) * g.escala) / passo))), alvo = numeroDe(g.bioma)
    for (let y = para(y0, r.y, g.y, h); y <= para(y1, r.y, g.y, h); y += 1) for (let x = para(x0, r.x, g.x, w); x <= para(x1, r.x, g.x, w); x += 1) {
      const a = Math.floor((r.x + ((x + 0.5) * passo - g.x) / g.escala) / passo), b = Math.floor((r.y + ((y + 0.5) * passo - g.y) / g.escala) / passo)
      if (a >= 0 && b >= 0 && a < w && b < h && mancha[b * w + a] && terra[y * w + x]) novo[y * w + x] = alvo
    }
  }
  return novo
}
