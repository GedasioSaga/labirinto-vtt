import type { FormaDosPratos, RegionPoint, TipoMobilia } from '../../types/map'
import { ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { LADOS_DO_OBJETO, type LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { buscaEmLargura } from './faixaLivre'
import { posicaoValida, type ContextoDaPosicao } from '../posicaoValida'
import { BIT_DO_LADO, doMundoAoQuadro, doQuadroAoMundo, girar, LADOS, noQuadro, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'

/*
 * A COLOCAÇÃO (interiores prontos, I1): o estado do arranjo enquanto as peças entram, e a conferência de cada uma.
 * Uma peça cabe se todas as casas do bloco dela estão na sala, livres e fora da faixa livre; e entra se, depois dela,
 * toda porta ainda alcança as outras do mesmo grupo e toda peça posta ainda tem a chegada alcançável. O tapete e o
 * que mora no chão não barram: só não pisam outro do chão. Quem escolhe as posições é `arranjo.ts` e `conjunto.ts`.
 */

/** Giro no quadro da grade, em graus: só os quatro retos. */
export type GiroReto = 0 | 90 | 180 | 270

/** Um bloco de casas na grade e o giro da peça dentro dele. */
export interface Posicao {
  /** A casa do canto de cima à esquerda do bloco. */
  readonly c: number
  readonly l: number
  /** Largura e altura do bloco, em casas inteiras. */
  readonly cw: number
  readonly ch: number
  readonly giro: GiroReto
  /** O lado do bloco em que a peça encosta (a parede, a mesa); ausente = no meio do bloco. */
  readonly abraca?: Lado
  /**
   * Quanto a peça anda, em casas, depois de posta no bloco: a peça "junto" e a cadeira andam até encostar na beira do
   * móvel de referência quando ele é menor que o bloco dele. Só anda para dentro do bloco do outro, que é dele.
   */
  readonly desvio?: { readonly dx: number; readonly dy: number }
}

/** Uma peça posta: o bloco, o tipo e os lados (no quadro) de onde ela tem de ser alcançável. */
export interface Colocada {
  readonly peca: string
  readonly tipo: TipoMobilia
  readonly pos: Posicao
  readonly chao: boolean
  /** Lados do bloco de onde se chega à peça; ao menos uma casa vizinha num deles tem de ser alcançável. Vazio = não confere. */
  readonly chegada: readonly Lado[]
  /** Da beira do lado da chegada, todas as casas têm de ser alcançáveis (`PecaDoModelo.frenteLivre`). */
  readonly beiraInteira?: true
  /** O lado do quadro em que as costas encostam na parede (a peça "na parede" e "no canto"); ausente = solta. */
  readonly costas?: Lado
}

/** Um retângulo no quadro da grade, em casas (a coluna é o x; a linha, o y). */
export interface Retangulo {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export interface EstadoDoArranjo {
  readonly grade: GradeDaSala
  /** 1 = casa da faixa livre (ou do corredor do templo): peça que barra não pisa. */
  readonly reservada: Uint8Array
  /** 1 = casa que barra o passo: objeto que fica ou peça posta. */
  readonly bloqueada: Uint8Array
  /** 1 = casa com peça de chão (tapete). */
  readonly chao: Uint8Array
  readonly colocadas: Colocada[]
  /** As casas coladas das portas, agrupadas pelo que já se alcançava antes do arranjo. */
  readonly grupos: readonly (readonly number[])[]
  /** Sem porta: a casa de onde toda chegada tem de ser alcançável (a do meio da maior área livre). */
  readonly fonte: number
  /** Buffers da conferência de ligação, reusados a cada peça tentada. */
  readonly alcancada: Uint8Array
  readonly uniao: Uint8Array
  readonly fila: Int32Array
}

/** A pegada do tipo em casas, sem giro (a de frente do catálogo). */
export function tamanhoEmCasas(tipo: TipoMobilia): { largura: number; altura: number } {
  const t = tamanhoPadrao(tipo, 'frente', 1)
  return { largura: t.width, altura: t.height }
}

/** A pegada do tipo no quadro, com o giro. */
export function pegadaGirada(tipo: TipoMobilia, giro: GiroReto): { largura: number; altura: number } {
  const t = tamanhoEmCasas(tipo)
  return giro === 90 || giro === 270 ? { largura: t.altura, altura: t.largura } : t
}

/** O bloco de casas inteiras que a pegada ocupa. */
export function blocoDaPegada(tipo: TipoMobilia, giro: GiroReto): { cw: number; ch: number } {
  const p = pegadaGirada(tipo, giro)
  return { cw: Math.max(1, Math.ceil(p.largura - 1e-6)), ch: Math.max(1, Math.ceil(p.altura - 1e-6)) }
}

/** O lado do quadro para onde olha o lado `lado` da peça, depois do giro. */
export function ladoGirado(lado: LadoDoObjeto, giro: GiroReto): Lado {
  const i = LADOS_DO_OBJETO.indexOf(lado)
  return LADOS[(i + giro / 90) % 4]
}

/** O giro que leva o lado `lado` da peça a olhar para `para` no quadro. */
export function giroPara(lado: LadoDoObjeto, para: Lado): GiroReto {
  const passos = (LADOS.indexOf(para) - LADOS_DO_OBJETO.indexOf(lado) + 8) % 4
  return (passos * 90) as GiroReto // passos é 0 a 3: o produto é um dos quatro giros retos
}

/** As casas do bloco, na ordem das linhas. */
export function casasDoBloco(g: GradeDaSala, pos: Posicao): number[] | null {
  if (pos.c < 0 || pos.l < 0 || pos.c + pos.cw > g.colunas || pos.l + pos.ch > g.linhas) return null
  const out: number[] = []
  for (let l = pos.l; l < pos.l + pos.ch; l += 1) for (let c = pos.c; c < pos.c + pos.cw; c += 1) out.push(l * g.colunas + c)
  return out
}

/** As casas do bloco que encostam no lado `lado` dele (a beira de dentro). */
export function beiraDoBloco(g: GradeDaSala, pos: Posicao, lado: Lado): number[] {
  const out: number[] = []
  if (lado === 'norte' || lado === 'sul') {
    const l = lado === 'norte' ? pos.l : pos.l + pos.ch - 1
    for (let c = pos.c; c < pos.c + pos.cw; c += 1) out.push(l * g.colunas + c)
  } else {
    const c = lado === 'oeste' ? pos.c : pos.c + pos.cw - 1
    for (let l = pos.l; l < pos.l + pos.ch; l += 1) out.push(l * g.colunas + c)
  }
  return out
}

/**
 * A posição está toda em casas da sala, sem bloqueio e fora da faixa (a peça de chão pode pisá-la). O de chão e o
 * móvel nunca dividem casa: o tapete não fica debaixo da privada, nem a cama em cima da esteira. A exceção é o tapete
 * `sob` (P4), que tem conferência própria (`tentarSob`).
 */
export function cabe(e: EstadoDoArranjo, pos: Posicao, chao: boolean): boolean {
  const casas = casasDoBloco(e.grade, pos)
  if (casas === null) return false
  for (const i of casas) {
    if (e.grade.dentro[i] === 0 || e.grade.ocupada[i] === 1) return false
    if (e.chao[i] === 1 || e.bloqueada[i] === 1) return false
    if (!chao && e.reservada[i] === 1) return false
  }
  return true
}

function alcancaPeloLado(e: EstadoDoArranjo, alcancada: Uint8Array, col: Colocada): boolean {
  for (const lado of col.chegada) {
    const beira = beiraDoBloco(e.grade, col.pos, lado)
    let alcancadas = 0
    for (const i of beira) {
      if ((e.grade.barra[i] & BIT_DO_LADO[lado]) !== 0) continue
      const j = vizinha(e.grade, i, lado)
      if (j >= 0 && alcancada[j] === 1) alcancadas += 1
    }
    if (alcancadas > 0 && (col.beiraInteira !== true || alcancadas === beira.length)) return true
  }
  return false
}

/**
 * As casas alcançadas a partir de `origem`, gravadas em `alcancada` (que é zerada antes). É a `buscaEmLargura` de
 * `faixaLivre.ts` sem o caminho e sem alocar nada: roda a cada peça tentada, e a sala de 20x20 tem de sair em 50 ms.
 */
function alcancarDe(e: EstadoDoArranjo, origem: number, alcancada: Uint8Array): void {
  const g = e.grade
  const n = g.dentro.length
  const colunas = g.colunas
  alcancada.fill(0)
  if (origem < 0 || g.dentro[origem] === 0 || e.bloqueada[origem] === 1) return
  const fila = e.fila
  let inicio = 0
  let fim = 0
  const visitar = (j: number): void => {
    if (alcancada[j] === 1 || g.dentro[j] === 0 || e.bloqueada[j] === 1) return
    alcancada[j] = 1
    fila[fim] = j
    fim += 1
  }
  visitar(origem)
  while (inicio < fim) {
    const i = fila[inicio]
    inicio += 1
    const barra = g.barra[i]
    const c = i % colunas
    if ((barra & BIT_DO_LADO.norte) === 0 && i >= colunas) visitar(i - colunas)
    if ((barra & BIT_DO_LADO.leste) === 0 && c < colunas - 1) visitar(i + 1)
    if ((barra & BIT_DO_LADO.sul) === 0 && i + colunas < n) visitar(i + colunas)
    if ((barra & BIT_DO_LADO.oeste) === 0 && c > 0) visitar(i - 1)
  }
}

/** Toda porta alcança as do grupo dela, e toda peça posta tem a chegada alcançável (de uma porta, ou da fonte). */
export function tudoLigado(e: EstadoDoArranjo): boolean {
  const origens = e.grupos.length > 0 ? e.grupos.map((g) => g[0]) : [e.fonte]
  const uniao = origens.length > 1 ? e.uniao : e.alcancada
  if (origens.length > 1) uniao.fill(0)
  for (let k = 0; k < origens.length; k += 1) {
    alcancarDe(e, origens[k], e.alcancada)
    if (e.grupos.length > 0 && !e.grupos[k].every((i) => e.alcancada[i] === 1)) return false
    if (e.grupos.length === 0 && origens[k] >= 0 && e.alcancada[origens[k]] === 0) return false
    if (origens.length > 1) for (let i = 0; i < uniao.length; i += 1) uniao[i] |= e.alcancada[i]
  }
  return e.colocadas.every((col) => col.chao || col.chegada.length === 0 || alcancaPeloLado(e, uniao, col))
}

function marcar(e: EstadoDoArranjo, col: Colocada, valor: 0 | 1): void {
  const casas = casasDoBloco(e.grade, col.pos)
  if (casas === null) return
  const alvo = col.chao ? e.chao : e.bloqueada
  for (const i of casas) alvo[i] = valor
}

/**
 * Põe a peça se ela cabe e deixa tudo ligado; senão não muda nada. Com as paredes na grade (19/12/2026), a peça também
 * tem de caber NO MUNDO, já puxada até a face: fora do corpo das paredes, do arco das portas e dentro da sala
 * (`posicaoValida`). A conta por casa não vê a espessura: o canto de 1 casa ao lado de uma porta, numa parede grossa,
 * ou fica na parede ou no arco, e a peça procura outro lugar.
 */
export function tentar(e: EstadoDoArranjo, col: Colocada): boolean {
  if (!cabe(e, col.pos, col.chao)) return false
  if (!col.chao && !cabeNoMundo(e.grade, col)) return false
  marcar(e, col, 1)
  e.colocadas.push(col)
  if (col.chao || tudoLigado(e)) return true
  desfazer(e, col)
  return false
}

/**
 * Põe o tapete `sob` (P4 da parte 5, 18/12/2026) se ele cabe; senão não muda nada. Ele pode dividir casa com as peças
 * do jogo da referência (`doJogo`: a cama e os criados-mudos, o sofá e a mesinha): as casas dele ficam na sala, sem
 * objeto que fica nem outro do chão, e a que um móvel ocupa é do bloco de uma peça do jogo; e a pegada de verdade dele
 * não pisa móvel de fora do jogo. Como todo de chão, não barra o passo: não confere a ligação.
 */
export function tentarSob(e: EstadoDoArranjo, col: Colocada, doJogo: (c: Colocada) => boolean): boolean {
  const casas = casasDoBloco(e.grade, col.pos)
  if (casas === null) return false
  const pisaveis = new Set<number>()
  for (const c of e.colocadas) if (!c.chao && doJogo(c)) for (const i of casasDoBloco(e.grade, c.pos) ?? []) pisaveis.add(i)
  for (const i of casas) {
    if (e.grade.dentro[i] === 0 || e.grade.ocupada[i] === 1 || e.chao[i] === 1) return false
    if (e.bloqueada[i] === 1 && !pisaveis.has(i)) return false
  }
  const r = retanguloNoQuadro(col.tipo, col.pos)
  if (e.colocadas.some((c) => !c.chao && !doJogo(c) && sobrepoemRetangulos(r, retanguloNoQuadro(c.tipo, c.pos)))) return false
  marcar(e, col, 1)
  e.colocadas.push(col)
  return true
}

/** Tira a peça posta por último, se for ela. */
export function desfazer(e: EstadoDoArranjo, col: Colocada): void {
  const k = e.colocadas.lastIndexOf(col)
  if (k < 0) return
  e.colocadas.splice(k, 1)
  marcar(e, col, 0)
}

/** As portas agrupadas pelo que se alcançava antes do arranjo (a porta tapada por objeto que fica não conta). */
function gruposDasPortas(g: GradeDaSala): number[][] {
  const grupos: number[][] = []
  const ja = new Set<number>()
  for (const porta of g.portas) {
    const a = porta.ancora
    if (ja.has(a) || g.ocupada[a] === 1) continue
    const { alcancada } = buscaEmLargura(g, g.ocupada, [a])
    const grupo = g.portas.map((p) => p.ancora).filter((i, k, todas) => alcancada[i] === 1 && todas.indexOf(i) === k)
    for (const i of grupo) ja.add(i)
    grupos.push(grupo)
  }
  return grupos
}

/** Sem porta: a casa livre mais perto do meio da sala. */
function casaDoMeio(g: GradeDaSala): number {
  const cm = (g.colunas - 1) / 2
  const lm = (g.linhas - 1) / 2
  let melhor = -1
  let menor = Number.POSITIVE_INFINITY
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] === 0 || g.ocupada[i] === 1) continue
    const d = Math.abs((i % g.colunas) - cm) + Math.abs(Math.floor(i / g.colunas) - lm)
    if (d < menor) {
      menor = d
      melhor = i
    }
  }
  return melhor
}

export function novoEstado(g: GradeDaSala, reservada: Uint8Array): EstadoDoArranjo {
  return {
    grade: g,
    reservada: reservada.slice(),
    bloqueada: g.ocupada.slice(),
    chao: new Uint8Array(g.dentro.length),
    colocadas: [],
    grupos: gruposDasPortas(g),
    fonte: casaDoMeio(g),
    alcancada: new Uint8Array(g.dentro.length),
    uniao: new Uint8Array(g.dentro.length),
    fila: new Int32Array(g.dentro.length),
  }
}

/** O móvel é de chão (tapete): não barra o passo. */
export function ehDeChao(tipo: TipoMobilia): boolean {
  return ehMovelDoChao(tipo)
}

/** Uma peça posta como ela vai ao mapa: o centro no mundo, o giro (`Prop.rotation`) e a pegada sem giro, em px. */
export interface PecaPosta {
  /** O `id` da peça do modelo (a cadeira da mesa leva o da mesa). */
  readonly peca: string
  readonly tipo: TipoMobilia
  readonly x: number
  readonly y: number
  readonly giro: number
  readonly largura: number
  readonly altura: number
  /** A peça encostada: a direção, no mundo (unitária), de onde fica a parede das costas dela. Ausente = solta. */
  readonly costas?: RegionPoint
  /** Em cima de outro móvel (22/12/2026, item 15): vai ao mapa como `Prop.emCima`. Ausente = no chão. */
  readonly emCima?: true
  /** A forma (o prato cheio, vazio ou a pilha) e a versão do desenho. Ausentes = as de fábrica. */
  readonly forma?: FormaDosPratos
  readonly versao?: string
}

/** A direção de cada lado no quadro (y para baixo). */
export const DIRECAO_DO_LADO: Readonly<Record<Lado, RegionPoint>> ={ norte: { x: 0, y: -1 }, leste: { x: 1, y: 0 }, sul: { x: 0, y: 1 }, oeste: { x: -1, y: 0 } }

/** O retângulo da pegada no quadro, em casas: no bloco, encostado no lado que ela abraça, mais o desvio. */
export function retanguloNoQuadro(tipo: TipoMobilia, pos: Posicao): Retangulo {
  const p = pegadaGirada(tipo, pos.giro)
  let cx = pos.c + pos.cw / 2
  let cy = pos.l + pos.ch / 2
  if (pos.abraca === 'norte') cy = pos.l + p.altura / 2
  if (pos.abraca === 'sul') cy = pos.l + pos.ch - p.altura / 2
  if (pos.abraca === 'oeste') cx = pos.c + p.largura / 2
  if (pos.abraca === 'leste') cx = pos.c + pos.cw - p.largura / 2
  cx += pos.desvio?.dx ?? 0
  cy += pos.desvio?.dy ?? 0
  return { x1: cx - p.largura / 2, y1: cy - p.altura / 2, x2: cx + p.largura / 2, y2: cy + p.altura / 2 }
}

/**
 * O desvio que leva a peça nova, posta no bloco colado ao lado `lado` da outra (`ref`), a encostar na beira do MÓVEL
 * de referência, e não só na do bloco dele (a mesa redonda de 1,25 casa num bloco de 2; a cama de 1,5 num de 2). Só
 * anda se o bloco novo fica, de través, dentro do bloco da outra: assim ela só entra na sobra do bloco da outra, onde
 * nada mais cabe. Sem folga, nenhum desvio.
 */
export function desvioAteORef(tipo: TipoMobilia, pos: Posicao, ref: Colocada, lado: Lado): Posicao {
  const r = ref.pos
  const horizontal = lado === 'leste' || lado === 'oeste'
  const dentroDeTraves = horizontal ? pos.l >= r.l && pos.l + pos.ch <= r.l + r.ch : pos.c >= r.c && pos.c + pos.cw <= r.c + r.cw
  if (!dentroDeTraves) return pos
  const novo = retanguloNoQuadro(tipo, pos)
  const outro = retanguloNoQuadro(ref.tipo, r)
  const folga = lado === 'leste' ? novo.x1 - outro.x2 : lado === 'oeste' ? outro.x1 - novo.x2 : lado === 'sul' ? novo.y1 - outro.y2 : outro.y1 - novo.y2
  if (!(folga > 1e-6)) return pos
  const sinal = lado === 'leste' || lado === 'sul' ? -1 : 1
  const dx = (pos.desvio?.dx ?? 0) + (horizontal ? sinal * folga : 0)
  const dy = (pos.desvio?.dy ?? 0) + (horizontal ? 0 : sinal * folga)
  return { ...pos, desvio: { dx, dy } }
}

/** Dois retângulos do quadro se sobrepõem (encostar não conta). */
export function sobrepoemRetangulos(a: Retangulo, b: Retangulo): boolean {
  const eps = 1e-3
  return a.x1 < b.x2 - eps && b.x1 < a.x2 - eps && a.y1 < b.y2 - eps && b.y1 < a.y2 - eps
}

/**
 * O desvio só vale se a peça, andada, não fica por cima de outra já posta (duas cadeiras de lados vizinhos da mesa
 * redonda andam para o mesmo canto da sobra): senão ela fica no bloco dela, sem desvio.
 */
export function semSobrepor(e: EstadoDoArranjo, tipo: TipoMobilia, pos: Posicao): Posicao {
  if (pos.desvio === undefined) return pos
  const r = retanguloNoQuadro(tipo, pos)
  if (!e.colocadas.some((c) => sobrepoemRetangulos(r, retanguloNoQuadro(c.tipo, c.pos)))) return pos
  return { c: pos.c, l: pos.l, cw: pos.cw, ch: pos.ch, giro: pos.giro, abraca: pos.abraca }
}

/** O ajuste da peça encostada na parede torta (`paredeTorta.ts`): quanto anda, em casas, e quanto gira, em graus. */
export interface AjusteNaParede {
  readonly dx: number
  readonly dy: number
  readonly graus: number
}

/** Uma face de parede no quadro, em px: a reta do eixo (`em`: o y da deitada, o x da em pé), o trecho e a meia largura. */
interface FaceNoQuadro {
  readonly deitada: boolean
  readonly em: number
  readonly de: number
  readonly ate: number
  readonly meia: number
}

/** A parede conta como reta no quadro até esta inclinação (1°); a torta é do `paredeTorta.ts`. */
const RETA_ATE = Math.tan(Math.PI / 180)
/**
 * A costa anda até a face no máximo isto, em casas: a tira que o `floor` da grade deixa é menor que 1 casa, mas a peça
 * menor que o bloco pode estar com a costa até 1 casa do eixo (a tira mais a sobra do bloco).
 */
const PUXAO_MAXIMO_CASAS = 1
/** Uma parede até isto para dentro da beira, em casas, ainda é a da beira (a peça no corpo dela volta até a face). */
const DENTRO_ATE_CASAS = 0.5
/** Trecho em comum mínimo, em px, para a parede estar atrás da peça. */
const TRECHO_MINIMO_PX = 1

const facesGuardadas = new WeakMap<GradeDaSala, readonly FaceNoQuadro[]>()

/** As faces da grade no quadro: as paredes com corpo (sem as portas) e o contorno da sala com meia largura 0. */
function facesDaGrade(g: GradeDaSala): readonly FaceNoQuadro[] {
  const prontas = facesGuardadas.get(g)
  if (prontas !== undefined) return prontas
  const out: FaceNoQuadro[] = []
  const somar = (a: RegionPoint, b: RegionPoint, meia: number): void => {
    const dx = Math.abs(b.x - a.x)
    const dy = Math.abs(b.y - a.y)
    if (dx > 0 && dy <= RETA_ATE * dx) out.push({ deitada: true, em: (a.y + b.y) / 2, de: Math.min(a.x, b.x), ate: Math.max(a.x, b.x), meia })
    else if (dy > 0 && dx <= RETA_ATE * dy) out.push({ deitada: false, em: (a.x + b.x) / 2, de: Math.min(a.y, b.y), ate: Math.max(a.y, b.y), meia })
  }
  if (g.paredes !== undefined) {
    for (const w of g.paredes) if (!w.porta) somar(doMundoAoQuadro(g.quadro, { x: w.x1, y: w.y1 }), doMundoAoQuadro(g.quadro, { x: w.x2, y: w.y2 }), w.meia)
    // O contorno sem parede é face de largura 0: a sala desenhada sem parede, a divisa da zona.
    const pol = g.poligono ?? []
    pol.forEach((a, i) => somar(a, pol[(i + 1) % pol.length], 0))
  }
  facesGuardadas.set(g, out)
  return out
}

/** Quanto a peça anda, em casas, para a beira do lado `lado` ficar na face da parede mais perto dela (0 = nenhuma perto). */
function puxaoDoLado(g: GradeDaSala, r: Retangulo, lado: Lado): number {
  const L = g.lado
  const o = g.quadro.origem
  const deitada = lado === 'norte' || lado === 'sul'
  const para = lado === 'norte' || lado === 'oeste' ? -1 : 1
  const de = deitada ? o.x + r.x1 * L : o.y + r.y1 * L
  const ate = deitada ? o.x + r.x2 * L : o.y + r.y2 * L
  const meio = deitada ? o.y + ((r.y1 + r.y2) / 2) * L : o.x + ((r.x1 + r.x2) / 2) * L
  const beira = deitada ? o.y + (para < 0 ? r.y1 : r.y2) * L : o.x + (para < 0 ? r.x1 : r.x2) * L
  let melhor: number | null = null
  for (const f of facesDaGrade(g)) {
    if (f.deitada !== deitada || Math.min(ate, f.ate) - Math.max(de, f.de) <= TRECHO_MINIMO_PX) continue
    // A parede fica do lado de lá do meio da peça: da metade da casa para dentro da beira até a tira máxima além dela.
    const alem = (f.em - beira) * para
    if ((f.em - meio) * para <= 0 || alem > PUXAO_MAXIMO_CASAS * L || alem < -DENTRO_ATE_CASAS * L) continue
    const anda = f.em - para * f.meia - beira
    // A face mais perto do meio da peça manda (a parede de dentro antes da de fora, a parede antes do contorno).
    if (melhor === null || anda * para < melhor * para) melhor = anda
  }
  return melhor === null || Math.abs(melhor) > PUXAO_MAXIMO_CASAS * L ? 0 : melhor / L
}

/** Os lados que encostam: o das costas e os rentes à beira do bloco em que toda a beira tem encosto (o canto). */
function ladosQueEncostam(g: GradeDaSala, col: Colocada, r: Retangulo): Set<Lado> {
  const lados = new Set<Lado>()
  if (col.costas !== undefined) lados.add(col.costas)
  const { c, l, cw, ch } = col.pos
  const rente: Record<Lado, number> = { norte: r.y1 - l, sul: l + ch - r.y2, oeste: r.x1 - c, leste: c + cw - r.x2 }
  for (const lado of LADOS) {
    if (lados.has(lado) || Math.abs(rente[lado]) > 1e-6) continue
    const beira = beiraDoBloco(g, col.pos, lado)
    if (beira.length > 0 && beira.every((i) => (g.encosto[i] & BIT_DO_LADO[lado]) !== 0)) lados.add(lado)
  }
  return lados
}

/**
 * O PUXÃO ATÉ A FACE (19/12/2026): a peça que encosta vai até a face da parede MAIS PERTO dela, descontando a meia
 * largura desenhada (a costa no eixo comia a parede) e andando a tira que o `floor` da grade deixa na sala de tamanho
 * quebrado (a costa ficava a 7 a 38 px da parede do leste e do sul). Em casas, no quadro. Sem paredes na grade, 0.
 */
export function puxaoAteAFace(g: GradeDaSala, col: Colocada): { dx: number; dy: number } {
  if (g.paredes === undefined || col.chao) return { dx: 0, dy: 0 }
  const r = retanguloNoQuadro(col.tipo, col.pos)
  const lados = ladosQueEncostam(g, col, r)
  const eixo = (menos: Lado, mais: Lado): number => {
    if (lados.has(menos) === lados.has(mais)) return 0
    return puxaoDoLado(g, r, lados.has(menos) ? menos : mais)
  }
  return { dx: eixo('oeste', 'leste'), dy: eixo('norte', 'sul') }
}

const contextosGuardados = new WeakMap<GradeDaSala, ContextoDaPosicao | null>()

/** O que a peça confere no mundo nesta grade: as paredes com corpo, as portas e o contorno (sem outras peças). */
export function contextoDaGrade(g: GradeDaSala): ContextoDaPosicao | null {
  const pronto = contextosGuardados.get(g)
  if (pronto !== undefined) return pronto
  const cx: ContextoDaPosicao | null =
    g.paredes === undefined
      ? null
      : {
          paredes: g.paredes.filter((w) => !w.porta),
          portas: g.paredes.filter((w) => w.porta),
          lado: g.lado,
          ...(g.poligono === undefined ? {} : { sala: g.poligono.map((p) => doQuadroAoMundo(g.quadro, p)) }),
          outras: [],
        }
  contextosGuardados.set(g, cx)
  return cx
}

/** A peça, puxada até a face, fica fora do corpo das paredes, do arco das portas e dentro da sala. */
function cabeNoMundo(g: GradeDaSala, col: Colocada): boolean {
  const cx = contextoDaGrade(g)
  return cx === null || posicaoValida(pecaNoMundo(g, col), cx).ok
}

/**
 * A peça posta no mundo: o centro do bloco, encostado no lado que ela abraça, e o giro do quadro somado. Sem `ajuste`
 * (`undefined`), ela vai até a face da parede (`puxaoAteAFace`); com ele, quem chama já somou o puxão ou o da parede torta.
 */
export function pecaNoMundo(g: GradeDaSala, col: Colocada, ajuste?: AjusteNaParede | null): PecaPosta {
  if (ajuste === undefined) {
    const p = puxaoAteAFace(g, col)
    if (p.dx !== 0 || p.dy !== 0) return pecaNoMundo(g, col, { dx: p.dx, dy: p.dy, graus: 0 })
  }
  const r = retanguloNoQuadro(col.tipo, col.pos)
  const cx = (r.x1 + r.x2) / 2 + (ajuste?.dx ?? 0)
  const cy = (r.y1 + r.y2) / 2 + (ajuste?.dy ?? 0)
  const centro: RegionPoint = doQuadroAoMundo(g.quadro, noQuadro(g, cx, cy))
  const semGiro = tamanhoPadrao(col.tipo, 'frente', g.lado)
  const giro = (((col.pos.giro + g.quadro.giro + (ajuste?.graus ?? 0)) % 360) + 360) % 360
  // A costa vai ao mapa só se ela está mesmo numa parede: a peça que abraça o lado da outra herda o `costas` dela,
  // mas pode estar longe de parede (a banqueta da mesa no meio da sala).
  const naParede = col.costas !== undefined && ladosQueEncostam(g, { ...col, costas: undefined }, r).has(col.costas)
  const costas = col.costas === undefined || !naParede ? undefined : girar(DIRECAO_DO_LADO[col.costas], { x: 0, y: 0 }, g.quadro.giro + (ajuste?.graus ?? 0))
  return { peca: col.peca, tipo: col.tipo, x: centro.x, y: centro.y, giro, largura: semGiro.width, altura: semGiro.height, ...(costas === undefined ? {} : { costas }) }
}
