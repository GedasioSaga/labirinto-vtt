/**
 * O MUNDO NA MÃO: o que se pega com um clique e o que muda quando o mestre move, gira, aumenta, puxa um ponto, copia ou apaga. O que ele riscou
 * muda no próprio traço. O que nasceu do sorteio sai do sorteio e vira traço dele, no mesmo lugar e com o mesmo nome. Tudo puro: quem grava é a
 * tela, num passo só do Ctrl+Z.
 */
import type { GestoDoMundo, IdDoBioma, LigaDoMundo, MundoDaCena, PontoDoMundo } from '../../types/mapa/mundo'
import { chaveDoRio, idDoRio, rioDoId } from './agua'
import { ALT, GROSSA, LARG, aoTraco, celula, comprimento, entre } from './base'
import { parDaEstrada } from './caminhos'
import { BIOMAS } from './clima'
import { naFolha } from './leitura'
import { TIPOS_DE_LUGAR } from './lugares'
import { enxugar } from './receita'
import type { Lugar, Mundo } from './tipos'

/** O que ele pegou. `gesto`: um traço dele, pela posição na lista. O resto nasceu do sorteio. */
export type Pego =
  | { qual: 'gesto'; i: number; tipo: GestoDoMundo['tipo'] }
  | { qual: 'vulcao' | 'serra' | 'rio'; id: string }
  | { qual: 'estrada'; a: string; b: string }
  /** A linha entre dois reinos. Ela se parte em pedaços: vale o que passa mais perto de `x`, `y`. */
  | { qual: 'divisa'; a: number; b: number; x: number; y: number }

export interface Forma {
  nome: string
  /** `linha` é fina, `faixa` tem largura e `disco` é um ponto com tamanho. */
  feitio: 'linha' | 'faixa' | 'disco'
  pts: number[]
  raio: number
  /** O lago é comprido e deitado neste ângulo. */
  angulo?: number
  /** Os pontos que se puxam, pela posição no traço. */
  alcas: number[]
  pode: { mover?: boolean; girar?: boolean; crescer?: boolean; copiar?: boolean; apagar?: boolean }
}
export type Mudanca = { tipo: 'andou'; dx: number; dy: number } | { tipo: 'girou'; angulo: number } | { tipo: 'cresceu'; fator: number } | { tipo: 'puxou'; alca: number; dx: number; dy: number } | { tipo: 'trocou'; raio?: number; altura?: number; bioma?: IdDoBioma }
export type Mexido = { erro: string } | { erro?: undefined; cena: MundoDaCena; pego: Pego | null }

/** Quanto cada clique em Maior ou Menor muda. */
export const PASSO_DO_TAMANHO = 1.15
/** O lago do mapa é uma vez e meia mais comprido que largo (`agua.ts`). */
export const COMPRIDO_DO_LAGO = 1.5
const RAIO_MINIMO = 8, RAIO_MAXIMO = 600
const ENTRE_ALCAS = 80, MAIS_ALCAS = 9
const COLINA = 0.5
const SERRA_A_VISTA = 0.12
/** O pincel que preenche a fronteira puxada, em `u`. */
const PINCEL_DA_FRONTEIRA = 12
const LADO_DA_COPIA = 44

const TUDO = { mover: true, girar: true, crescer: true, copiar: true, apagar: true }
const pares = (pts: ArrayLike<number>, f: (x: number, y: number, i: number) => void): void => { for (let i = 0; i < pts.length; i += 2) f(pts[i], pts[i + 1], i / 2) }
const pontoEm = (pts: ArrayLike<number>, i: number): PontoDoMundo => ({ x: pts[2 * i], y: pts[2 * i + 1] })
export const caixaDaForma = ({ pts, raio, feitio, angulo }: Forma): [number, number, number, number] => {
  const c: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity], r = feitio === 'linha' ? 0 : angulo === undefined ? raio : raio * COMPRIDO_DO_LAGO
  pares(pts, (x, y) => { c[0] = Math.min(c[0], x - r); c[1] = Math.min(c[1], y - r); c[2] = Math.max(c[2], x + r); c[3] = Math.max(c[3], y + r) })
  return c
}
export const meioDaForma = (f: Forma): PontoDoMundo => { const [x0, y0, x1, y1] = caixaDaForma(f); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } }
export const alcasDaForma = (f: Forma): PontoDoMundo[] => f.alcas.map((i) => pontoEm(f.pts, i))

/** As pontas e alguns pontos do meio, sempre à mesma distância um do outro. */
function alcasDe(pts: ArrayLike<number>): number[] {
  const n = pts.length / 2
  if (n < 2) return []
  const quantas = Math.min(n, entre(Math.round(comprimento(pts) / ENTRE_ALCAS) + 1, 3, MAIS_ALCAS))
  return [...new Set(Array.from({ length: quantas }, (_, i) => Math.round(i * (n - 1) / (quantas - 1))))]
}

/* ---- o que é cada coisa ---- */
function formaDoGesto(g: GestoDoMundo): Forma | null {
  switch (g.tipo) {
    case 'serra': return { nome: g.altura < COLINA ? 'Colina' : 'Serra', feitio: 'faixa', pts: g.pts, raio: g.largura, alcas: alcasDe(g.pts), pode: TUDO }
    case 'rio': return { nome: 'Rio', feitio: 'linha', pts: g.pts, raio: 0, alcas: alcasDe(g.pts), pode: { ...TUDO, crescer: false } }
    case 'lago': return { nome: 'Lago', feitio: 'disco', pts: [g.x, g.y], raio: g.raio, angulo: g.a || 0.4, alcas: [], pode: TUDO }
    case 'ilha': return { nome: 'Ilha', feitio: 'disco', pts: [g.x, g.y], raio: g.raio, alcas: [], pode: { ...TUDO, girar: false } }
    case 'vulcao': return { nome: 'Vulcão', feitio: 'disco', pts: [g.x, g.y], raio: g.raio, alcas: [], pode: { ...TUDO, girar: false } }
    case 'terra': case 'mar': case 'aplainar': case 'clima': case 'fronteira':
      return { nome: { terra: 'Terra', mar: 'Mar', aplainar: 'Serra baixada', fronteira: 'Pedaço de reino', clima: g.tipo === 'clima' ? BIOMAS.find((b) => b.id === g.bioma)?.nome ?? 'Chão' : '' }[g.tipo], feitio: 'faixa', pts: g.pts, raio: g.raio, alcas: alcasDe(g.pts), pode: { ...TUDO, girar: g.pts.length > 2 } }
    default: return null
  }
}
/** O pedaço da estrada que é só dela: o resto ela divide com as outras. */
const tracoDaEstrada = (mundo: Mundo, a: string, b: string): ArrayLike<number> | undefined => mundo.estradas.filter((e) => e.a === a && e.b === b).sort((p, q) => q.pts.length - p.pts.length)[0]?.pts
const estradaDele = (gestos: readonly GestoDoMundo[], a: string, b: string): Extract<GestoDoMundo, { tipo: 'estrada' }> | undefined => { for (const g of gestos) if (g.tipo === 'estrada' && parDaEstrada(g.a, g.b) === parDaEstrada(a, b)) return g; return undefined }
/** Em que ponto do traço está cada ponto por onde ele mandou a estrada passar. */
function viasNoTraco(pts: ArrayLike<number>, vias: readonly number[]): number[] {
  const l: number[] = []
  pares(vias, (x, y) => { let m = 0, d = Infinity; pares(pts, (a, b, i) => { const q = Math.hypot(a - x, b - y); if (q < d) { d = q; m = i } }); l.push(m) })
  return l
}

/** A forma de agora, ou nada se aquilo já não existe: desfeito, apagado, ou de outro mundo. */
export function formaDe(pego: Pego, mundo: Mundo, gestos: readonly GestoDoMundo[]): Forma | null {
  if (pego.qual === 'gesto') { const g = gestos[pego.i]; return g?.tipo === pego.tipo ? formaDoGesto(g) : null }
  if (pego.qual === 'divisa') {
    const linha = mundo.reinos.linhas.filter((l) => l.a === pego.a && l.b === pego.b).map((l) => ({ l, d: aoTraco(l.pts, pego.x, pego.y)[0] })).sort((a, b) => a.d - b.d)[0]
    return linha ? { nome: 'Fronteira', feitio: 'linha', pts: [...linha.l.pts], raio: 0, alcas: alcasDe(linha.l.pts).slice(1, -1), pode: {} } : null
  }
  if (pego.qual === 'estrada') {
    const dele = estradaDele(gestos, pego.a, pego.b), pts = dele?.fora ? undefined : tracoDaEstrada(mundo, pego.a, pego.b)
    return pts ? { nome: 'Estrada', feitio: 'linha', pts: [...pts], raio: 0, alcas: [...new Set([...alcasDe(pts).slice(1, -1), ...viasNoTraco(pts, dele?.pts ?? [])])].sort((a, b) => a - b), pode: { apagar: true } } : null
  }
  if (gestos.some((g) => g.tipo === 'tirar' && g.id === pego.id)) return null
  const g = comoTraco(pego, mundo, pego.id)
  return g && formaDoGesto(g)
}
/** O lugar também se pega: o círculo dele, sem ponto para puxar. */
export const formaDoLugar = ({ tipo, x, y }: Lugar): Forma => ({ nome: TIPOS_DE_LUGAR[tipo].nome, feitio: 'disco', pts: [x, y], raio: TIPOS_DE_LUGAR[tipo].raio * 0.8, alcas: [], pode: { mover: true, copiar: true, apagar: true } })
/** O traço que está na mão; o que nasceu do sorteio vem como o traço que o faria. A estrada e a fronteira não são traço. */
export const tracoDe = (pego: Pego, mundo: Mundo, gestos: readonly GestoDoMundo[]): GestoDoMundo | null => (pego.qual === 'gesto' ? gestos[pego.i] ?? null : pego.qual === 'estrada' || pego.qual === 'divisa' ? null : comoTraco(pego, mundo, pego.id))
/** O nome que está no mapa, e por qual chave ele se troca. Só serra e rio compridos o bastante têm nome. */
export function nomeDaForma(pego: Pego, mundo: Mundo, gestos: readonly GestoDoMundo[]): { id: string; nome: string } | null {
  const g = pego.qual === 'gesto' ? gestos[pego.i] : undefined, dele = g ? chaveDoNome(g) : null, nome = dele ? [...mundo.serras, ...mundo.rios].find((r) => r.dele === dele)?.nome : nomeDe(pego, mundo)
  if (!nome) return null
  const id = dele ?? [...mundo.geografia.serras, ...mundo.geografia.rios].find((q) => q.nome === nome)?.id
  return id === undefined ? null : { id, nome }
}
/** O traço que faria, à mão, o que o sorteio fez. */
function comoTraco(pego: Extract<Pego, { id: string }>, mundo: Mundo, id: string): GestoDoMundo | null {
  if (pego.qual === 'vulcao') { const v = mundo.vulcoes.find((q) => q.id === pego.id); return v ? { tipo: 'vulcao', id, x: Math.round(v.x), y: Math.round(v.y), raio: Math.round(v.r) } : null }
  if (pego.qual === 'serra') { const r = mundo.serras.find((q) => q.id === pego.id); return r && r.altura > 0 ? { tipo: 'serra', id, pts: enxugar([...r.pts], 14), largura: Math.round(r.largura), altura: Math.round(r.altura * 100) / 100 } : null }
  const r = rioDoId(mundo.rios, pego.id)
  return r ? { tipo: 'rio', pts: enxugar([...r.nosPts]) } : null
}

/* ---- o clique ---- */
const mesmoPego = (a: Pego, b: Pego): boolean => {
  if (a.qual === 'gesto') return b.qual === 'gesto' && a.i === b.i
  if (a.qual === 'divisa') return b.qual === 'divisa' && a.a === b.a && a.b === b.b
  if (a.qual === 'estrada') return b.qual === 'estrada' && parDaEstrada(a.a, a.b) === parDaEstrada(b.a, b.b)
  return b.qual === a.qual && 'id' in b && b.id === a.id
}
export const posicaoDoPego = (lista: readonly Pego[], p: Pego): number => lista.findIndex((q) => mesmoPego(q, p))
/** O chão pintado cobre meio mapa: ele só responde quando nada mais preciso está ali. */
export const ehPintura = (p: Pego): boolean => p.qual === 'gesto' && ['terra', 'mar', 'aplainar', 'clima', 'fronteira'].includes(p.tipo)

/** Tudo o que está debaixo do mouse, do mais preciso ao maior. `um` = quantos `u` tem um pixel da tela. O que a folha não mostra não se pega. */
export function pegarEm(mundo: Mundo, gestos: readonly GestoDoMundo[], ligas: Record<LigaDoMundo, boolean>, x: number, y: number, um: number): Pego[] {
  const achados: { pego: Pego; vez: number; longe: number }[] = [], fino = 7 * um
  const por = (vez: number, longe: number, pego: Pego): void => { if (!achados.some((q) => mesmoPego(q.pego, pego))) achados.push({ pego, vez, longe }) }
  const doGesto = (serve: (g: GestoDoMundo) => boolean): Pego | null => { const i = gestos.findIndex(serve); return i < 0 ? null : { qual: 'gesto', i, tipo: gestos[i].tipo } }
  for (const v of mundo.vulcoes) { const d = Math.hypot(v.x - x, v.y - y), dele = v.dele ? doGesto((g) => g.tipo === 'vulcao' && g.id === v.id) : null; if (d < Math.max(v.r * 0.6, fino) && (dele || !v.dele)) por(0, d, dele ?? { qual: 'vulcao', id: v.id }) }
  for (const r of mundo.rios) { const d = aoTraco(r.pts, x, y)[0], dele = r.dele ? doGesto((g) => g.tipo === 'rio' && chaveDoRio(g.pts) === r.dele) : null; if (d < fino && (dele || !r.dele)) por(1, d, dele ?? { qual: 'rio', id: idDoRio(r) }) }
  if (ligas.estradas) for (const e of mundo.estradas) { const d = aoTraco(e.pts, x, y)[0]; if (d < fino) por(1, d, { qual: 'estrada', a: e.a, b: e.b }) }
  if (ligas.fronteiras) for (const l of mundo.reinos.linhas) { const d = aoTraco(l.pts, x, y)[0]; if (d < fino) por(1, d + um, { qual: 'divisa', a: l.a, b: l.b, x, y }) }
  const alta = ligas.serras && mundo.serra[celula(GROSSA, x, y)] > SERRA_A_VISTA
  if (alta) for (const r of mundo.serras) if (r.propria && r.altura > 0) { const d = aoTraco(r.pts, x, y)[0]; if (d < r.largura * 0.8) por(4, d, { qual: 'serra', id: r.id }) }
  gestos.forEach((g, i) => {
    const f = formaDoGesto(g)
    if (!f) return
    const pego: Pego = { qual: 'gesto', i, tipo: g.tipo }, d = aoTraco(f.pts, x, y)[0]
    if (f.feitio === 'linha') { if (d < fino) por(1, d, pego) } else if (f.feitio === 'disco') { if (d < Math.max(f.raio, fino)) por(g.tipo === 'vulcao' ? 0 : g.tipo === 'lago' ? 2 : 3, d, pego) } else if (d < f.raio) por(ehPintura(pego) ? 5 : 4, ehPintura(pego) ? -i : d, pego)
  })
  return achados.sort((a, b) => a.vez - b.vez || a.longe - b.longe).map((q) => q.pego)
}

/* ---- mexer ---- */
/** O ponto puxado leva os vizinhos, menos quanto mais longe, e para no ponto seguinte: a curva muda ali e o resto do traço fica. */
function puxar({ pts, alcas }: Forma, alca: number, dx: number, dy: number): number[] {
  const n = alcas.indexOf(alca), ultimo = pts.length / 2 - 1, antes = n > 0 ? alcas[n - 1] : 0, depois = n < alcas.length - 1 ? alcas[n + 1] : ultimo, saida = [...pts]
  pares(pts, (x, y, i) => { const vao = i < alca ? alca - antes : depois - alca, t = i === alca ? 1 : i < antes || i > depois || vao === 0 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * Math.abs(i - alca) / vao); saida[2 * i] = x + dx * t; saida[2 * i + 1] = y + dy * t })
  return saida
}
export function formaMudada(f: Forma, m: Mudanca): Forma {
  if (m.tipo === 'andou') return { ...f, pts: f.pts.map((v, i) => v + (i % 2 ? m.dy : m.dx)) }
  if (m.tipo === 'puxou') return { ...f, pts: puxar(f, m.alca, m.dx, m.dy) }
  if (m.tipo === 'trocou') return { ...f, raio: m.raio ?? f.raio }
  const { x: mx, y: my } = meioDaForma(f), pts = [...f.pts]
  if (m.tipo === 'cresceu') { const raio = entre(f.raio * m.fator, RAIO_MINIMO, RAIO_MAXIMO), q = raio / f.raio; pares(f.pts, (x, y, i) => { pts[2 * i] = mx + (x - mx) * q; pts[2 * i + 1] = my + (y - my) * q }); return { ...f, pts, raio } }
  const c = Math.cos(m.angulo), s = Math.sin(m.angulo)
  pares(f.pts, (x, y, i) => { pts[2 * i] = mx + (x - mx) * c - (y - my) * s; pts[2 * i + 1] = my + (x - mx) * s + (y - my) * c })
  return { ...f, pts, ...(f.angulo !== undefined && { angulo: f.angulo + m.angulo }) }
}
const noPapel = (pts: readonly number[]): number[] => pts.map((v) => Math.round(naFolha(v) * 2) / 2)
/** O ângulo cabe no arquivo, e nunca é zero: zero quer dizer "o de fábrica". */
const anguloCurto = (a: number): number => Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 100) / 100 || 0.01
function tracoMudado(g: GestoDoMundo, f: Forma, m: Mudanca): GestoDoMundo {
  const d = formaMudada(f, m), pts = noPapel(d.pts), raio = Math.round(d.raio)
  switch (g.tipo) {
    case 'serra': return { ...g, pts, largura: raio, altura: m.tipo === 'trocou' ? m.altura ?? g.altura : g.altura }
    case 'rio': return { ...g, pts }
    case 'lago': return { ...g, x: pts[0], y: pts[1], raio, a: anguloCurto(d.angulo ?? g.a) }
    case 'ilha': case 'vulcao': return { ...g, x: Math.round(pts[0]), y: Math.round(pts[1]), raio }
    case 'clima': return { ...g, pts, raio, bioma: m.tipo === 'trocou' ? m.bioma ?? g.bioma : g.bioma }
    case 'terra': case 'mar': case 'aplainar': case 'fronteira': return { ...g, pts, raio }
    default: return g
  }
}
/** O rio nasce em terra, e o lago tem terra em volta: fora disso a conta não os faz, e ele acharia que sumiram. */
function falta(g: GestoDoMundo, mundo: Mundo): string | null {
  const seco = (x: number, y: number): boolean => mundo.terra[celula(GROSSA, x, y)] > 0
  if (g.tipo === 'rio' && !seco(g.pts[0], g.pts[1])) return 'A nascente precisa ficar em terra.'
  return g.tipo === 'lago' && !seco(g.x, g.y) ? 'O lago precisa de terra em volta.' : null
}
/**
 * O nome sorteado de uma serra ou de um rio dele vem da ordem e do lugar, e mudaria quando outro traço anda ou sai: antes de mexer, cada um fica
 * com o nome que está no mapa, preso ao traço. O mundo da tela pode ser o de antes do último traço: vale só o que ainda está na lista.
 */
export function nomesPresos(mundo: Pick<Mundo, 'serras' | 'rios'>, { gestos = [], nomes = {} }: Pick<MundoDaCena, 'gestos' | 'nomes'>): Record<string, string> {
  const vivos = new Set(gestos.map(chaveDoNome))
  return { ...Object.fromEntries([...mundo.serras, ...mundo.rios].flatMap((r) => (r.dele && r.nome && vivos.has(r.dele) ? [[r.dele, r.nome]] : []))), ...nomes }
}
const nomeDe = (pego: Pego, mundo: Mundo): string | undefined => (pego.qual === 'serra' ? mundo.serras.find((r) => r.id === pego.id)?.nome : pego.qual === 'rio' ? rioDoId(mundo.rios, pego.id)?.nome : undefined)
const chaveDoNome = (g: GestoDoMundo): string | null => (g.tipo === 'serra' ? g.id : g.tipo === 'rio' ? chaveDoRio(g.pts) : null)
const semChave = (o: Record<string, string>, fora: string | null): Record<string, string> => Object.fromEntries(Object.entries(o).filter(([k]) => k !== fora))

/** Puxar a linha entre dois reinos: quem está do lado de onde a mão veio cresce, e o pincel cobre o pedaço inteiro entre a linha velha e a nova. */
function fronteiraPuxada(mundo: Mundo, { a, b }: { a: number; b: number }, f: Forma, m: Extract<Mudanca, { tipo: 'puxou' }>): GestoDoMundo | null {
  const longe = Math.hypot(m.dx, m.dy), p = pontoEm(f.pts, m.alca)
  if (longe < PINCEL_DA_FRONTEIRA) return null
  const ux = m.dx / longe, uy = m.dy / longe, invadido = mundo.reinos.de[celula(GROSSA, p.x + ux * 9, p.y + uy * 9)], nova = puxar(f, m.alca, m.dx, m.dy), pts: number[] = []
  const voltas = Math.max(1, Math.ceil(longe / PINCEL_DA_FRONTEIRA))
  for (let v = 1; v <= voltas; v += 1) {
    const linha: number[] = []
    pares(nova, (x, y, i) => { const d = Math.hypot(x - f.pts[2 * i], y - f.pts[2 * i + 1]) - PINCEL_DA_FRONTEIRA; if (d >= 0) linha.push(f.pts[2 * i] + ux * d * v / voltas, f.pts[2 * i + 1] + uy * d * v / voltas) })
    // Uma volta vai e a outra vem, como quem pinta: o pincel não atravessa o que já está certo.
    if (v % 2) pts.push(...linha); else for (let i = linha.length - 2; i >= 0; i -= 2) pts.push(linha[i], linha[i + 1])
  }
  return pts.length ? { tipo: 'fronteira', reino: invadido === a ? b : a, pts: noPapel(pts), raio: PINCEL_DA_FRONTEIRA } : null
}
function estradaPuxada(gestos: readonly GestoDoMundo[], { a, b }: { a: string; b: string }, f: Forma, m: Extract<Mudanca, { tipo: 'puxou' }>): GestoDoMundo[] {
  const antes = estradaDele(gestos, a, b), vias: number[] = []
  // Os pontos ficam na ordem em que a estrada passa por eles, de `a` para `b`.
  pares(antes?.pts ?? [], (x, y) => { if (antes && antes.a !== a) vias.unshift(x, y); else vias.push(x, y) })
  const onde = viasNoTraco(f.pts, vias), p = pontoEm(f.pts, m.alca), novo = noPapel([p.x + m.dx, p.y + m.dy]), mesma = onde.indexOf(m.alca)
  if (mesma >= 0) vias.splice(mesma * 2, 2, ...novo); else vias.splice(onde.filter((i) => i < m.alca).length * 2, 0, ...novo)
  return comEstrada(gestos, { tipo: 'estrada', a, b, pts: vias })
}
/** Uma estrada por par de lugares: a nova entra no lugar da velha. */
export const comEstrada = (gestos: readonly GestoDoMundo[], nova: Extract<GestoDoMundo, { tipo: 'estrada' }>): GestoDoMundo[] => [...gestos.filter((g) => g.tipo !== 'estrada' || parDaEstrada(g.a, g.b) !== parDaEstrada(nova.a, nova.b)), nova]
/** A estrada volta a ir por onde a conta achar melhor. */
export const estradaSolta = (cena: MundoDaCena, a: string, b: string): MundoDaCena => ({ ...cena, gestos: (cena.gestos ?? []).filter((g) => g.tipo !== 'estrada' || parDaEstrada(g.a, g.b) !== parDaEstrada(a, b)) })
export const foiPuxada = (cena: MundoDaCena, a: string, b: string): boolean => (estradaDele(cena.gestos ?? [], a, b)?.pts.length ?? 0) > 0

export function mexer(cena: MundoDaCena, mundo: Mundo, pego: Pego, m: Mudanca, novoId: (tipo: string) => string): Mexido | null {
  const { gestos = [] } = cena, f = formaDe(pego, mundo, gestos)
  if (!f) return null
  if (pego.qual === 'divisa') { const g = m.tipo === 'puxou' ? fronteiraPuxada(mundo, pego, f, m) : null; if (!g || m.tipo !== 'puxou') return null; const p = pontoEm(f.pts, m.alca); return { cena: { ...cena, gestos: [...gestos, g] }, pego: { ...pego, x: p.x + m.dx, y: p.y + m.dy } } }
  if (pego.qual === 'estrada') return m.tipo === 'puxou' ? { cena: { ...cena, gestos: estradaPuxada(gestos, pego, f, m) }, pego } : null
  const era = pego.qual === 'gesto' ? gestos[pego.i] : comoTraco(pego, mundo, novoId(pego.qual))
  if (!era) return null
  const g = tracoMudado(era, f, m), erro = falta(g, mundo)
  if (erro) return { erro }
  const chave = chaveDoNome(g), presos = chave ? nomesPresos(mundo, cena) : {}, velha = chaveDoNome(era), nome = (velha ? presos[velha] : undefined) ?? nomeDe(pego, mundo)
  return {
    cena: { ...cena, gestos: pego.qual === 'gesto' ? gestos.map((q, i) => (i === pego.i ? g : q)) : [...gestos, { tipo: 'tirar', id: pego.id }, g], ...(chave && { nomes: { ...semChave(presos, velha), ...(nome && { [chave]: nome }) } }) },
    pego: pego.qual === 'gesto' ? pego : { qual: 'gesto', i: gestos.length + 1, tipo: g.tipo },
  }
}
export function apagar(cena: MundoDaCena, mundo: Mundo, pego: Pego): MundoDaCena | null {
  const { gestos = [] } = cena
  if (pego.qual === 'divisa') return null
  if (pego.qual === 'estrada') return { ...cena, gestos: comEstrada(gestos, { tipo: 'estrada', a: pego.a, b: pego.b, pts: [], fora: true }) }
  if (pego.qual !== 'gesto') return { ...cena, gestos: [...gestos, { tipo: 'tirar', id: pego.id }] }
  const era = gestos[pego.i], chave = era ? chaveDoNome(era) : null
  return era ? { ...cena, gestos: gestos.filter((_, i) => i !== pego.i), ...(chave && { nomes: semChave(nomesPresos(mundo, cena), chave) }) } : null
}
/** A cópia nasce ao lado, já escolhida, e ganha nome próprio. */
export function copiar(cena: MundoDaCena, mundo: Mundo, pego: Pego, novoId: (tipo: string) => string): Mexido | null {
  const { gestos = [] } = cena, f = formaDe(pego, mundo, gestos)
  if (!f || pego.qual === 'divisa' || pego.qual === 'estrada') return null
  const era = pego.qual === 'gesto' ? gestos[pego.i] : comoTraco(pego, mundo, '')
  if (!era) return null
  const [, , x1, y1] = caixaDaForma(f), passo = f.feitio === 'disco' ? Math.max(LADO_DA_COPIA, f.raio) : LADO_DA_COPIA
  const lado = tracoMudado(era, f, { tipo: 'andou', dx: x1 + passo > LARG ? -passo : passo, dy: y1 + passo > ALT ? -passo : passo }), g: GestoDoMundo = lado.tipo === 'serra' || lado.tipo === 'vulcao' ? { ...lado, id: novoId(lado.tipo) } : lado, erro = falta(g, mundo)
  return erro ? { erro } : { cena: { ...cena, gestos: [...gestos, g] }, pego: { qual: 'gesto', i: gestos.length, tipo: g.tipo } }
}
