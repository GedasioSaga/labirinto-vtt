/**
 * A FOLHA DA JOGADORA: o mapa já cortado no que o grupo conhece. `folhaDaJogadora` roda no mestre e tira tudo o que é de fora;
 * `mundoDaFolha` roda na tela dela e refaz costa, divisas e cantos SÓ com o que veio. A regra que manda: dois mundos que só
 * diferem no que ela não conhece dão a mesma folha, byte por byte. Por isso nada aqui leva número de ordem, semente, contagem
 * nem medida do que fica do lado de fora.
 */
import type { EstiloDoMundo, LigaDoMundo, PecaDaFolha, PontoDoMundo, SoltoDoMar, TamanhoDoMundo, TemaDoReino, TipoDeLugar } from '../../types/mapa/mundo'
import type { Disco, Estrada, Mundo, Reino, Rio } from './tipos'
import { FINA, GROSSA, acaso, celula, comprimento, distancias } from './base'
import { larguraEm } from './agua'
import { emTraco } from './caminhos'
import { N } from './clima'
import { ehSegredo } from './conhecido'
import { deFabrica } from './escolhas'
import { arrumarPecas } from './nomear'
import { desenharFronteiras } from './reinos'
import { trilhoDeNome } from './rotulos'
import { soltosDoSorteio } from './soltos'
import { costaDoCampo } from './terreno'

/** Pedaço de reino mais fino que isto, em células, fica sem nome nem brasão. */
const FOLGA_DO_NOME = 7
/** O rio e a serra só dizem o nome quando ela conhece um pedaço deste tamanho, em `u`. */
const RIO_COM_NOME = 90, SERRA_COM_NOME = 100
const REGIAO_COM_NOME = 90, REGIAO_GRANDE = 520, RIO_GRANDE = 260
/** Quanto do vulcão, da cratera ou do redemoinho ela precisa conhecer para ele aparecer. */
const DISCO_CONHECIDO = 0.6
/** A nota vai em um byte. A raiz guarda mais detalhe perto de zero, que é onde a costa passa. */
const NOTA_MAXIMA = 0.25, METROS_POR_PASSO = 25
const SUBTITULO = 'O que o grupo conhece'

export interface ReinoNaFolha { nome: string; cor: string; tema: TemaDoReino; brasao?: string }
export type SoltoNaFolha = Omit<SoltoDoMar, 'id'>
export interface LugarNaFolha { tipo: TipoDeLugar; x: number; y: number; nome: string; bioma: number }
export interface RioNaFolha { pts: number[]; larg: number[]; foz: boolean; grande: boolean; nome: string }
export interface RegiaoNaFolha { nome: string; bioma: number; area: number; x: number; y: number }
export interface MarNaFolha { nome: string; x: number; y: number; folga: number; oceano: boolean }

export interface FolhaDaJogadora {
  titulo: string
  tamanho: TamanhoDoMundo
  largura: number
  latitudes: [number, number]
  estilo: EstiloDoMundo
  ligas: Record<LigaDoMundo, boolean>
  pele: number
  reinos: ReinoNaFolha[]
  lugares: LugarNaFolha[]
  rios: RioNaFolha[]
  serras: { pts: number[]; nome: string }[]
  regioes: RegiaoNaFolha[]
  mares: MarNaFolha[]
  vulcoes: Disco[]
  crateras: Disco[]
  redemoinho: Disco[]
  furacao: Disco[]
  canion: { pts: number[]; largura: number } | null
  estradas: { tipo: Estrada['tipo']; pts: number[] }[]
  rotas: number[][]
  /** Só quando o mestre mexeu em algum: sem isto, a tela dela os tira da própria folha. */
  soltos?: SoltoNaFolha[]
  /** Só as que o mestre arrastou: as outras se arrumam pela folha cortada. */
  pecas: Partial<Record<PecaDaFolha, PontoDoMundo>>
  /** Uma por célula da malha grossa. Fora do conhecido, tudo zero. */
  chao: Uint8Array
  altura: Uint8Array
  serra: Uint8Array
  T: Uint8Array
  /** O clima, mais 16 no lago. */
  bioma: Uint8Array
  /** A posição em `reinos` mais um; zero é sem dono. */
  dono: Uint8Array
  /** Uma por célula da malha fina. */
  nota: Int8Array
}
export interface OQueVai {
  chao: Uint8Array
  segredos: Readonly<Record<string, boolean>>
  pele: number
  estilo: EstiloDoMundo
  ligas: Record<LigaDoMundo, boolean>
  brasoes?: Readonly<Record<string, string>>
  pecas?: Partial<Record<PecaDaFolha, PontoDoMundo>>
}

const LAGO = 16
const decimo = (v: number): number => Math.round(v * 10) / 10
const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v)))
const porPonto = (a: readonly [number, number], b: readonly [number, number]): number => a[1] - b[1] || a[0] - b[0]
const inicio = (pts: readonly number[]): [number, number] => [pts[0], pts[1]]
/** Arredondar nunca troca terra por água: a costa fica onde estava. */
const notaEmByte = (v: number): number => { const q = Math.round(Math.sqrt(Math.min(1, Math.abs(v) / NOTA_MAXIMA)) * 127); return v > 0 ? Math.max(1, q) : -q }
const notaDoByte = (q: number): number => Math.sign(q) * (q / 127) ** 2 * NOTA_MAXIMA

type Conhece = (x: number, y: number) => boolean
/** Os trechos do traço que ela conhece, do primeiro ao último ponto de cada um. */
function trechos(pts: ArrayLike<number>, em: Conhece): [number, number][] {
  const l: [number, number][] = [], n = pts.length / 2
  let de = -1
  for (let i = 0; i <= n; i += 1) { const vale = i < n && em(pts[2 * i], pts[2 * i + 1]); if (vale && de < 0) de = i; if (!vale && de >= 0) { if (i - de > 1) l.push([de, i - 1]); de = -1 } }
  return l
}
const doTrecho = (pts: ArrayLike<number>, [de, ate]: readonly [number, number]): number[] => Array.from({ length: (ate - de + 1) * 2 }, (_, i) => decimo(pts[de * 2 + i]))

/** Área, meio e folga de cada reino contados só no pedaço conhecido. */
function pedacosDosReinos(dono: ArrayLike<number>, quantos: number): { k: number; d: number; area: number }[] {
  const { w, h } = GROSSA, beira = new Uint8Array(w * h), l = Array.from({ length: quantos }, () => ({ k: 0, d: 0, area: 0 }))
  for (let k = 0; k < beira.length; k += 1) beira[k] = dono[k] < 0 || (k % w > 0 && dono[k - 1] !== dono[k]) || (k >= w && dono[k - w] !== dono[k]) ? 1 : 0
  const folga = distancias(beira, w, h)
  for (let k = 0; k < beira.length; k += 1) { const r = l[dono[k]]; if (!r) continue; r.area += 1; if (folga[k] > r.d || r.area === 1) { r.d = folga[k]; r.k = k } }
  return l
}

export function folhaDaJogadora(mundo: Mundo, { chao, segredos, pele, estilo, ligas, brasoes = {}, pecas = {} }: OQueVai): FolhaDaJogadora {
  const { w, h, passo } = GROSSA, n = w * h, em: Conhece = (x, y) => chao[celula(GROSSA, x, y)] === 1
  const altura = new Uint8Array(n), serra = new Uint8Array(n), T = new Uint8Array(n), bioma = new Uint8Array(n), dono = new Uint8Array(n), nota = new Int8Array(mundo.nota.length)
  // O reino ganha número pela ordem em que aparece no chão dela: o número de verdade contaria quantos há.
  const numero = new Map<number, number>()
  for (let k = 0; k < n; k += 1) {
    if (!chao[k]) continue
    altura[k] = byte(mundo.altura[k] / METROS_POR_PASSO); serra[k] = byte(mundo.serra[k] * 200); T[k] = byte((mundo.T[k] + 64) * 2); bioma[k] = mundo.bioma[k] + (mundo.lago[k] ? LAGO : 0)
    const x = (k % w) * 3, y = Math.floor(k / w) * 3
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) { const f = (y + j) * FINA.w + x + i; nota[f] = notaEmByte(mundo.nota[f]) }
    const r = mundo.terra[k] ? mundo.reinos.de[k] : -1
    if (r < 0) continue
    if (!numero.has(r)) numero.set(r, numero.size)
    dono[k] = (numero.get(r) ?? 0) + 1
  }
  const pedacos = pedacosDosReinos(Int16Array.from(dono, (v) => v - 1), numero.size)
  const reinos = [...numero].map(([id, i]): ReinoNaFolha => {
    const r = mundo.reinos.lista.find((q) => q.id === id), temNome = pedacos[i].d >= FOLGA_DO_NOME, brasao = temNome ? brasoes[id] : undefined
    return { nome: temNome && r ? r.nome : '', cor: r?.cor ?? '#888888', tema: r?.tema ?? 'pedra', ...(brasao ? { brasao } : {}) }
  })

  const conhecidos = mundo.lugares.filter((l) => em(l.x, l.y) && !ehSegredo(l, segredos)), ids = new Set(conhecidos.map((l) => l.id))
  const lugares = conhecidos.map((l): LugarNaFolha => ({ tipo: l.tipo, x: decimo(l.x), y: decimo(l.y), nome: l.nome, bioma: l.bioma })).sort((a, b) => porPonto([a.x, a.y], [b.x, b.y]))
  const osDois = (c: { a: string; b: string }): boolean => ids.has(c.a) && ids.has(c.b)

  const rios = mundo.rios.flatMap((r) => trechos(r.pts, em).map((t): RioNaFolha => {
    const pts = doTrecho(r.pts, t), foz = r.foz && t[1] === r.pts.length / 2 - 1
    return { pts, larg: Array.from({ length: pts.length / 2 }, (_, i) => Math.round(larguraEm(r, t[0] + i) * 100) / 100), foz, grande: foz && r.vazao >= mundo.corte * 1.5, nome: comprimento(pts) >= RIO_COM_NOME ? r.nome ?? '' : '' }
  })).sort((a, b) => porPonto(inicio(a.pts), inicio(b.pts)))
  const serras = mundo.geografia.serras.flatMap((s) => trechos(s.pts, em).map((t) => ({ pts: doTrecho(s.pts, t), nome: s.nome }))).filter((s) => comprimento(s.pts) >= SERRA_COM_NOME).sort((a, b) => porPonto(inicio(a.pts), inicio(b.pts)))
  const canions = mundo.canion ? trechos(mundo.canion.pts, em).map((t) => doTrecho(mundo.canion?.pts ?? [], t)).filter((p) => p.length >= 8).sort((a, b) => b.length - a.length) : []

  const discos = (l: readonly Disco[]): Disco[] => l.filter((c) => conheceDisco(c, em)).map(({ x, y, r }) => ({ x: decimo(x), y: decimo(y), r: decimo(r) })).sort((a, b) => porPonto([a.x, a.y], [b.x, b.y]))
  const ateOBranco = distancias(Uint8Array.from(chao, (v) => 1 - v), w, h)
  const mares = mundo.geografia.mares.filter((m) => em(m.x, m.y)).map((m): MarNaFolha => ({ nome: m.nome, x: decimo(m.x), y: decimo(m.y), folga: decimo(Math.min(m.folga, ateOBranco[celula(GROSSA, m.x, m.y)] * passo)), oceano: m.oceano })).sort((a, b) => porPonto([a.x, a.y], [b.x, b.y]))
  return {
    // O título desligado não está escrito na folha: o nome também não vai.
    titulo: ligas.titulo ? mundo.titulo : '', tamanho: mundo.escolhas.tamanho, largura: mundo.escolhas.largura, latitudes: mundo.latitudes, estilo, ligas, pele,
    reinos, lugares, rios, serras, regioes: regioesConhecidas(mundo, chao), mares,
    vulcoes: discos(mundo.vulcoes), crateras: discos(mundo.crateras), redemoinho: discos(mundo.redemoinho), furacao: discos(mundo.furacao),
    canion: canions.length ? { pts: canions[0], largura: decimo(mundo.canion?.largura ?? 0) } : null,
    estradas: estradasConhecidas(mundo, chao, osDois),
    rotas: mundo.rotas.filter(osDois).flatMap((r) => trechos(r.pts, em).map((t) => doTrecho(r.pts, t))).sort((a, b) => porPonto(inicio(a), inicio(b))),
    ...(mundo.soltosDele && { soltos: mundo.soltos.filter((q) => (q.qual === 'navio' ? ligas.navios : ligas.monstros) && em(q.x, q.y)).map(({ qual, x, y, escala }): SoltoNaFolha => ({ qual, x: decimo(x), y: decimo(y), escala })).sort((a, b) => porPonto([a.x, a.y], [b.x, b.y])) }),
    pecas, chao, altura, serra, T, bioma, dono, nota,
  }
}

function conheceDisco({ x, y, r }: Disco, em: Conhece): boolean {
  let vistas = 0, todas = 0
  for (let b = -r; b <= r; b += GROSSA.passo) for (let a = -r; a <= r; a += GROSSA.passo) if (a * a + b * b <= r * r) { todas += 1; if (em(x + a, y + b)) vistas += 1 }
  return todas > 0 && vistas / todas >= DISCO_CONHECIDO
}
/** A mata e o deserto contados só no pedaço dela: o tamanho e o meio de verdade diriam até onde vão. */
function regioesConhecidas({ geografia, bioma }: Mundo, chao: Uint8Array): RegiaoNaFolha[] {
  const { w, passo } = GROSSA, cel = new Map<number, number[]>()
  for (let k = 0; k < chao.length; k += 1) { const r = chao[k] ? geografia.regiaoDe[k] : -1; if (r < 0) continue; const l = cel.get(r); if (l) l.push(k); else cel.set(r, [k]) }
  return [...cel].filter(([, l]) => l.length >= REGIAO_COM_NOME).map(([r, l]) => {
    let mx = 0, my = 0
    for (const k of l) { mx += k % w; my += Math.floor(k / w) }
    mx /= l.length; my /= l.length
    const longe = (k: number): number => Math.hypot(k % w - mx, Math.floor(k / w) - my), k = l.reduce((a, c) => (longe(c) < longe(a) ? c : a))
    return { nome: geografia.regioes[r].nome, bioma: bioma[l[0]], area: l.length, x: (k % w) * passo, y: Math.floor(k / w) * passo }
  })
}
/**
 * As estradas entre dois lugares que ela conhece, refeitas pela malha. Uma estrada nova começa onde se separa da velha: se a
 * velha leva a um lugar escondido, o pedaço que as duas dividem é desenhado aqui como sendo desta, e o resto dela não vai.
 */
function estradasConhecidas({ trajetos, terra, lago }: Mundo, chao: Uint8Array, osDois: (c: { a: string; b: string }) => boolean): FolhaDaJogadora['estradas'] {
  const { w, passo } = GROSSA, feita = new Uint8Array(chao.length), saida: FolhaDaJogadora['estradas'] = []
  const passa = (k: number): number => (chao[k] && terra[k] && !lago[k] ? 1 : 0), meio = (k: number): PontoDoMundo => ({ x: (k % w + 0.5) * passo, y: (Math.floor(k / w) + 0.5) * passo })
  for (const { tipo, cel } of trajetos.filter(osDois)) {
    let trecho: number[] = []
    const fechar = (): void => { if (trecho.length > 2) saida.push({ tipo, pts: Array.from(emTraco(trecho, meio(trecho[0]), meio(trecho[trecho.length - 1]), passa, false), decimo) }); trecho = [] }
    for (let i = 0; i < cel.length; i += 1) {
      if (!chao[cel[i]]) { fechar(); continue }
      trecho.push(cel[i])
      if (i > 0 && feita[cel[i]] && feita[cel[i - 1]]) { if (trecho.length > 2) { trecho.pop(); fechar() } trecho = [cel[i]] }
    }
    fechar()
    for (const k of cel) feita[k] = 1
  }
  return saida
}

/** De que célula conhecida vem cada célula: ela mesma, ou a mais perto. É com isso que o papel em branco esconde chão nenhum. */
function vizinhaConhecida(chao: Uint8Array): Int32Array | null {
  const { w, h } = GROSSA, de = new Int32Array(w * h).fill(-1), fila: number[] = []
  for (let k = 0; k < chao.length; k += 1) if (chao[k]) { de[k] = k; fila.push(k) }
  if (!fila.length) return null
  for (let i = 0; i < fila.length; i += 1) { const k = fila[i], x = k % w; for (const v of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (v >= 0 && v < de.length && de[v] < 0) { de[v] = de[k]; fila.push(v) } }
  return de
}

/** O mundo que a folha conta. Tudo o que é medida (costa, divisa, mar, folga) é refeito com o que veio. */
export function mundoDaFolha(f: FolhaDaJogadora): Mundo {
  const { w, h, passo } = GROSSA, n = w * h, de = vizinhaConhecida(f.chao)
  const nota = new Float32Array(FINA.w * FINA.h).fill(-NOTA_MAXIMA), altura = new Float32Array(n), serra = new Float32Array(n), T = new Float32Array(n), bioma = new Uint8Array(n), lago = new Uint8Array(n), dono = new Int16Array(n).fill(-1)
  if (de) for (let k = 0; k < n; k += 1) {
    const s = de[k], b = f.bioma[s]
    altura[k] = f.altura[s] * METROS_POR_PASSO; serra[k] = f.serra[s] / 200; T[k] = f.T[s] / 2 - 64; bioma[k] = b % LAGO; lago[k] = b >= LAGO ? 1 : 0; dono[k] = f.dono[s] - 1
    const x = k % w, y = Math.floor(k / w), sx = s % w, sy = Math.floor(s / w), coluna = (i: number): number => (x === sx ? i : x < sx ? 0 : 2), linha = (j: number): number => (y === sy ? j : y < sy ? 0 : 2)
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 3; i += 1) nota[(y * 3 + j) * FINA.w + x * 3 + i] = notaDoByte(f.nota[(sy * 3 + linha(j)) * FINA.w + sx * 3 + coluna(i)])
  }
  const terra = terraDaFolha(nota, lago), mar = distancias(terra, w, h).map((d) => d * passo)
  const doNome = dono.map((r, k) => (f.chao[k] && terra[k] ? r : -1)), pedacos = pedacosDosReinos(doNome, f.reinos.length)
  const lista = f.reinos.map((r, id): Reino => { const { k, d, area } = pedacos[id]; return { id, area, bio: new Float32Array(0), serra: 0, costa: 0, folga: d * passo, k, x: (k % w + 0.5) * passo, y: (Math.floor(k / w) + 0.5) * passo, tema: r.tema, cor: r.cor, deFabrica: { cor: r.cor, tema: r.tema }, nome: r.nome, ...(r.nome ? {} : { calado: true }) } })
  const vazio = new Float32Array(0), peca = { x: 0, y: 0, w: 0, h: 0 }, trilho = (pts: number[], salto?: number): Float32Array => trilhoDeNome(new Float32Array(pts), salto)
  const chao = { nota, terra, lago, ilha: new Int32Array(0), altura, serra, T, U: vazio, bioma, vazao: vazio, corte: 1, mar, vulcoes: f.vulcoes.map((v, i) => ({ ...v, id: `vulcao-${i}`, semente: sorteDaqui(f.pele, v) })) }
  const reinos = { de: dono, deDoNome: doNome, lista, sedes: [] }
  const comNome = f.rios.filter((r) => r.nome).map((r) => ({ r, c: comprimento(r.pts) })).sort((a, b) => b.c - a.c)
  const mundo: Mundo = {
    ...chao, semente: f.pele, escolhas: { ...deFabrica(), tamanho: f.tamanho, largura: f.largura }, km: f.largura / (w * passo), latitudes: f.latitudes, costa: costaDoCampo(nota, f.pele),
    rios: f.rios.map((r, id): Rio => ({ id, pts: new Float32Array(r.pts), nosPts: vazio, larg: new Float32Array(r.larg), alt: vazio, vazao: r.grande ? 2 : 0, foz: r.foz, nos: [], nome: r.nome })),
    serras: [], reinos: { ...reinos, ...desenharFronteiras(chao, { ...reinos, linhas: [], areas: [] }) },
    lugares: f.lugares.map((l, i) => { const k = celula(GROSSA, l.x, l.y); return { id: `lugar-${i}`, ...l, reino: dono[k], altura: altura[k], semente: sorteDaqui(f.pele, l), rio: false, costa: false } }),
    estradas: f.estradas.map((e) => ({ a: '', b: '', tipo: e.tipo, pts: new Float32Array(e.pts), km: 0 })), rotas: f.rotas.map((pts) => ({ a: '', b: '', pts: new Float32Array(pts), km: 0, dias: 0 })), estrada: new Uint8Array(0), trajetos: [],
    crateras: f.crateras, redemoinho: f.redemoinho, furacao: f.furacao, canion: f.canion && { pts: new Float32Array(f.canion.pts), largura: f.canion.largura },
    titulo: f.titulo, subtitulo: SUBTITULO, conhecido: f.chao, soltos: [], pecas: { titulo: peca, legenda: peca, rosa: peca, escala: peca },
    geografia: {
      regiaoDe: new Int16Array(0),
      mares: f.mares.map((m, i) => ({ ...m, id: `mar-${i}`, ang: (acaso(f.pele, Math.round(m.x), Math.round(m.y)) - 0.5) * 0.7 })).sort((a, b) => b.folga - a.folga),
      serras: f.serras.map((s, i) => ({ id: `serra-${i}`, pts: trilho(s.pts), nome: s.nome })).sort((a, b) => comprimento(b.pts) - comprimento(a.pts)),
      regioes: f.regioes.map((r, i) => ({ ...r, id: `regiao-${i}`, nivel: r.area > REGIAO_GRANDE || r.bioma === N.magica ? 0 : 1, folga: Math.sqrt(r.area) * passo * 0.36 })).sort((a, b) => b.area - a.area),
      rios: comNome.map(({ r, c }, i) => ({ id: `rio-${i}`, nivel: c > RIO_GRANDE ? 0 : 1, pts: trilho(r.pts, 11), nome: r.nome })),
    },
  }
  mundo.pecas = arrumarPecas(mundo, { pecas: f.pecas })
  mundo.soltos = f.soltos ? f.soltos.map((q, i) => ({ ...q, id: `solto-${i}` })) : soltosDoSorteio(mundo)
  return mundo
}
/** O sorteio do enfeite sai do lugar e da pele da folha: a semente de verdade refaria o mundo inteiro. */
const sorteDaqui = (pele: number, { x, y }: PontoDoMundo): number => Math.floor(acaso(pele, celula(GROSSA, x, y), 47) * 1e6)

/** 0 no mar; na terra e no lago, a distância até o mar. O lago vem marcado: contar as águas fechadas de novo erraria na beira do papel. */
function terraDaFolha(nota: Float32Array, lago: Uint8Array): Float32Array {
  const { w, h } = GROSSA, marFino = new Uint8Array(nota.length), terra = new Float32Array(w * h), pertoDeLago = distancias(lago, w, h)
  for (let i = 0; i < nota.length; i += 1) if (nota[i] <= 0) { const x = i % FINA.w; if (pertoDeLago[Math.floor((i - x) / FINA.w / 3) * w + Math.floor(x / 3)] > 1.5) marFino[i] = 1 }
  const d = distancias(marFino, FINA.w, FINA.h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const f = (y * 3 + 1) * FINA.w + x * 3 + 1; if (!marFino[f]) terra[y * w + x] = Math.max(1, d[f] * FINA.passo) }
  return terra
}
