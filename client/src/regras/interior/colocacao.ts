import type { RegionPoint, TipoMobilia } from '../../types/map'
import { ehMovelDoChao, tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import { LADOS_DO_OBJETO, type LadoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { buscaEmLargura } from './faixaLivre'
import { BIT_DO_LADO, doQuadroAoMundo, LADOS, noQuadro, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'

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
    for (const i of beiraDoBloco(e.grade, col.pos, lado)) {
      if ((e.grade.barra[i] & BIT_DO_LADO[lado]) !== 0) continue
      const j = vizinha(e.grade, i, lado)
      if (j >= 0 && alcancada[j] === 1) return true
    }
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

/** Põe a peça se ela cabe e deixa tudo ligado; senão não muda nada. */
export function tentar(e: EstadoDoArranjo, col: Colocada): boolean {
  if (!cabe(e, col.pos, col.chao)) return false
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
}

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

/** A peça posta no mundo: o centro do bloco, encostado no lado que ela abraça, e o giro do quadro somado. */
export function pecaNoMundo(g: GradeDaSala, col: Colocada, ajuste?: AjusteNaParede | null): PecaPosta {
  const r = retanguloNoQuadro(col.tipo, col.pos)
  const cx = (r.x1 + r.x2) / 2 + (ajuste?.dx ?? 0)
  const cy = (r.y1 + r.y2) / 2 + (ajuste?.dy ?? 0)
  const centro: RegionPoint = doQuadroAoMundo(g.quadro, noQuadro(g, cx, cy))
  const semGiro = tamanhoPadrao(col.tipo, 'frente', g.lado)
  const giro = (((col.pos.giro + g.quadro.giro + (ajuste?.graus ?? 0)) % 360) + 360) % 360
  return { peca: col.peca, tipo: col.tipo, x: centro.x, y: centro.y, giro, largura: semGiro.width, altura: semGiro.height }
}
