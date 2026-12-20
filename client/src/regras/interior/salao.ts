import type { TipoMobilia } from '../../types/map'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { desfazer, giroPara, pegadaGirada, tentar, tentarSob, type Colocada, type EstadoDoArranjo, type Posicao } from './colocacao'
import { BIT_DO_LADO, LADOS, OPOSTO, type GradeDaSala, type Lado } from './gradeDaSala'

/*
 * O SALÃO (20/12/2026, a arrumação da taverna): o quadro LOCAL de um salão retangular e as peças postas nele com
 * posição de verdade, não só por casa. No quadro local o `norte` é a parede do fundo (a casa 0 de `v` encosta nela) e
 * `u` corre ao longo dela; o quadro da grade é este girado `k` vezes 90°. Cada peça ocupa um bloco de casas inteiras
 * (a conta de ligação de `colocacao.ts`), mas o centro dela é o pedido, com o desvio até lá: a cadeira encosta na
 * beira da mesa e não no meio da casa. As peças de um grupo (a mesa e as cadeiras) entram juntas ou nenhuma.
 */

/** Um retângulo de casas no quadro local. */
export interface BlocoLocal {
  readonly u: number
  readonly v: number
  readonly w: number
  readonly h: number
}

export interface PontoLocal {
  readonly x: number
  readonly y: number
}

export interface Salao {
  readonly g: GradeDaSala
  readonly e: EstadoDoArranjo
  readonly sorte: () => number
  /** Quantos giros de 90° do quadro local ao da grade (0 = o fundo é o norte da grade). */
  readonly k: number
  /** As casas de dentro no quadro local: de `u1` a `u2` e de `v1` a `v2`, inclusive. */
  readonly u1: number
  readonly u2: number
  readonly v1: number
  readonly v2: number
  /** A maior meia largura das paredes, em casas: o quanto o corpo delas entra na primeira casa. */
  readonly face: number
  readonly teto: number
  /** O giro solto de cada peça (a cadeira puxada e torta, regra 8), em graus. */
  readonly giros: Map<Colocada, number>
}

/** O lado do quadro da grade para onde olha o lado `lado` do quadro local. */
export function noQuadroDaGrade(s: Pick<Salao, 'k'>, lado: Lado): Lado {
  return LADOS[(LADOS.indexOf(lado) + s.k) % 4]
}

/** O bloco local no quadro da grade. */
function blocoNaGrade(s: Salao, b: BlocoLocal): { c: number; l: number; cw: number; ch: number } {
  const { colunas, linhas } = s.g
  if (s.k === 1) return { c: colunas - b.v - b.h, l: b.u, cw: b.h, ch: b.w }
  if (s.k === 2) return { c: colunas - b.u - b.w, l: linhas - b.v - b.h, cw: b.w, ch: b.h }
  if (s.k === 3) return { c: b.v, l: linhas - b.u - b.w, cw: b.h, ch: b.w }
  return { c: b.u, l: b.v, cw: b.w, ch: b.h }
}

/** O ponto local (em casas) no quadro da grade. */
function pontoNaGrade(s: Salao, p: PontoLocal): PontoLocal {
  const { colunas, linhas } = s.g
  if (s.k === 1) return { x: colunas - p.y, y: p.x }
  if (s.k === 2) return { x: colunas - p.x, y: linhas - p.y }
  if (s.k === 3) return { x: p.y, y: linhas - p.x }
  return p
}

/** A casa local de um índice da grade (o contrário de `casa`). */
export function casaLocal(s: Pick<Salao, 'g' | 'k'>, i: number): { u: number; v: number } {
  const { colunas, linhas } = s.g
  const c = i % colunas
  const l = Math.floor(i / colunas)
  if (s.k === 1) return { u: l, v: colunas - 1 - c }
  if (s.k === 2) return { u: colunas - 1 - c, v: linhas - 1 - l }
  if (s.k === 3) return { u: linhas - 1 - l, v: c }
  return { u: c, v: l }
}

/** O assento não conta no teto de peças (2ª volta da taverna: a mesa e os lugares dela são um grupo só). */
const ehAssento = (tipo: TipoMobilia): boolean => usoDoObjeto(tipo)?.papel === 'assento'

/**
 * O que vai pendurado na parede (a tocha, a rede, a âncora) não ocupa chão: fica fora do teto, como na régua. Desde a
 * 3ª volta da taverna (o lote 2), também o chapéu no prego e o cesto do teto (`lote2DaTaverna.ts`).
 */
const PECAS_DA_PAREDE: ReadonlySet<string> = new Set(['tochas', 'enfeites', 'chapeus', 'cestos'])

/** As peças postas que contam no teto: tudo menos o assento e o que vai pendurado na parede. */
export function pecasQueContam(s: Salao): number {
  let n = 0
  for (const c of s.e.colocadas) if (!ehAssento(c.tipo) && !PECAS_DA_PAREDE.has(c.peca)) n += 1
  return n
}

/** O índice da casa local na grade, ou -1 fora dela. */
export function casa(s: Salao, u: number, v: number): number {
  const b = blocoNaGrade(s, { u, v, w: 1, h: 1 })
  if (b.c < 0 || b.l < 0 || b.c >= s.g.colunas || b.l >= s.g.linhas) return -1
  return b.l * s.g.colunas + b.c
}

/** A casa local é da sala, livre de objeto que fica. */
export function deDentro(s: Salao, u: number, v: number): boolean {
  const i = casa(s, u, v)
  return i >= 0 && s.g.dentro[i] === 1 && s.g.ocupada[i] === 0
}

/** A casa local tem parede lisa (encosto) do lado local `lado`. */
export function temEncosto(s: Salao, u: number, v: number, lado: Lado): boolean {
  const i = casa(s, u, v)
  return i >= 0 && (s.g.encosto[i] & BIT_DO_LADO[noQuadroDaGrade(s, lado)]) !== 0
}

/** Reserva as casas do bloco (nada que barra entra nelas): a boca da lareira, o corredor de quem serve. */
export function reservar(s: Salao, b: BlocoLocal): void {
  for (let u = b.u; u < b.u + b.w; u += 1)
    for (let v = b.v; v < b.v + b.h; v += 1) {
      const i = casa(s, u, v)
      if (i >= 0) s.e.reservada[i] = 1
    }
}

/** A pegada da peça no quadro local, com as costas (o lado `norte` do desenho) viradas para o lado local `costas`. */
export function pegadaLocal(s: Salao, tipo: TipoMobilia, costas: Lado): { w: number; h: number } {
  const p = pegadaGirada(tipo, giroPara('norte', noQuadroDaGrade(s, costas)))
  return s.k % 2 === 0 ? { w: p.largura, h: p.altura } : { w: p.altura, h: p.largura }
}

export interface OpcoesDaPeca {
  /** As costas encostam na parede do lado `costas` (vão até a face dela). */
  readonly encosta?: boolean
  /** Os lados locais de onde se chega à peça; ausente = nenhum conferido. */
  readonly chegada?: readonly Lado[]
  /** O bloco de casas; ausente = as casas que a pegada cobre. */
  readonly bloco?: BlocoLocal
  /** O giro solto, em graus. */
  readonly graus?: number
  /** O tapete embaixo das peças de que `sob` diz sim (a sala de estar, 20/12/2026): de chão, pelo `tentarSob`. */
  readonly sob?: (c: Colocada) => boolean
}

/**
 * Põe uma peça com o centro no ponto local e as costas do desenho para o lado `costas`. Entra se o bloco cabe, deixa
 * tudo ligado e cabe no mundo (`tentar`); senão nada muda. Devolve a peça posta ou `null`.
 */
export function por(s: Salao, peca: string, tipo: TipoMobilia, centro: PontoLocal, costas: Lado, o: OpcoesDaPeca = {}): Colocada | null {
  if (!ehAssento(tipo) && !PECAS_DA_PAREDE.has(peca) && pecasQueContam(s) >= s.teto) return null
  const giro = giroPara('norte', noQuadroDaGrade(s, costas))
  const { w, h } = pegadaLocal(s, tipo, costas)
  const u = Math.floor(centro.x - w / 2 + 1e-6)
  const v = Math.floor(centro.y - h / 2 + 1e-6)
  const b = o.bloco ?? { u, v, w: Math.ceil(centro.x + w / 2 - 1e-6) - u, h: Math.ceil(centro.y + h / 2 - 1e-6) - v }
  const q = blocoNaGrade(s, b)
  const c = pontoNaGrade(s, centro)
  const pos: Posicao = { ...q, giro, desvio: { dx: c.x - (q.c + q.cw / 2), dy: c.y - (q.l + q.ch / 2) } }
  const col: Colocada = {
    peca,
    tipo,
    pos,
    chao: o.sob !== undefined,
    chegada: (o.chegada ?? []).map((l) => noQuadroDaGrade(s, l)),
    ...(o.encosta === true ? { costas: noQuadroDaGrade(s, costas) } : {}),
  }
  if (!(o.sob === undefined ? tentar(s.e, col) : tentarSob(s.e, col, o.sob))) return null
  if (o.graus !== undefined && o.graus !== 0) s.giros.set(col, o.graus)
  return col
}

/** Põe o grupo inteiro (`montar` devolve se deu certo) ou nada: o que entrou é desfeito. */
export function emGrupo(s: Salao, montar: () => boolean): boolean {
  const antes = s.e.colocadas.length
  if (montar()) return true
  for (const col of s.e.colocadas.slice(antes).reverse()) {
    desfazer(s.e, col)
    s.giros.delete(col)
  }
  return false
}

/**
 * O anel de 1 casa em volta do bloco está livre de móvel (regra 4: 1 casa entre um grupo e outro). Fora da sala só
 * vale nos lados de `naParede` (a ponta da mesa comprida encosta; o resto do grupo fica a 1 casa da parede).
 */
export function anelLivre(s: Salao, b: BlocoLocal, naParede: readonly Lado[] = []): boolean {
  for (let u = b.u - 1; u <= b.u + b.w; u += 1) {
    for (let v = b.v - 1; v <= b.v + b.h; v += 1) {
      const dentroDoBloco = u >= b.u && u < b.u + b.w && v >= b.v && v < b.v + b.h
      const i = casa(s, u, v)
      const daSala = i >= 0 && s.g.dentro[i] === 1
      if (dentroDoBloco) {
        if (!daSala || s.e.bloqueada[i] === 1 || s.g.ocupada[i] === 1) return false
        continue
      }
      if (!daSala) {
        const lado: Lado = u < b.u ? 'oeste' : u >= b.u + b.w ? 'leste' : v < b.v ? 'norte' : 'sul'
        if (!naParede.includes(lado)) return false
        continue
      }
      if (s.e.bloqueada[i] === 1 || s.g.ocupada[i] === 1) return false
    }
  }
  return true
}

/** Um número entre `a` e `b`, da sorte do salão. */
export function entre(s: Salao, a: number, b: number): number {
  return a + (b - a) * s.sorte()
}

/** O giro solto da cadeira: de 0 a 18°, para um lado ou para o outro (regra 8: de 0 a 20°). */
export const GIRO_SOLTO_MAXIMO = 18
/** Da beira da mesa à cadeira, em casas: de 0,08 a 0,2 (regra 8: de 0 a 0,25). A cadeira de 0,5 girada 18° avança 0,065 na quina: abaixo de 0,08 ela entraria na mesa. */
export const FOLGA_DA_CADEIRA: readonly [number, number] = [0.08, 0.2]

/** O lado da cadeira (frente do assento) que olha a mesa: o `sul` do desenho, ou o primeiro da tabela. */
function frenteDoAssento(tipo: TipoMobilia): Lado {
  const uso = usoDoObjeto(tipo)
  if (uso === undefined || uso.papel !== 'assento') return 'sul'
  return uso.frente.includes('sul') ? 'sul' : (uso.frente[0] ?? 'sul')
}

/**
 * Uma cadeira (ou banco) virada para a mesa, do lado local `lado` dela: o centro a `folga` da beira, deslocado `ao`
 * ao longo do lado, no bloco dado. As costas do desenho vão para longe da mesa.
 */
export function assento(s: Salao, peca: string, tipo: TipoMobilia, beira: number, lado: Lado, ao: number, bloco: BlocoLocal, solto: boolean): Colocada | null {
  const frente = frenteDoAssento(tipo)
  // As costas do desenho ficam do lado oposto à frente; a frente olha a mesa (o lado oposto a `lado`).
  const olha = OPOSTO[lado]
  const costas = LADOS[(LADOS.indexOf(olha) - LADOS.indexOf(frente) + 8) % 4]
  const { w, h } = pegadaLocal(s, tipo, costas)
  const folga = solto ? entre(s, FOLGA_DA_CADEIRA[0], FOLGA_DA_CADEIRA[1]) : 0.02
  const graus = solto ? entre(s, -GIRO_SOLTO_MAXIMO, GIRO_SOLTO_MAXIMO) : 0
  // A cadeira girada chega mais perto da mesa pela quina: a distância conta o meio dela girado, senão a quina entrava
  // na mesa (a de espaldar alto girada 15° passava 0,013 casa, s28 12x9).
  const giro = (Math.abs(graus) * Math.PI) / 180
  const deFrente = lado === 'norte' || lado === 'sul' ? h / 2 : w / 2
  const deLado = lado === 'norte' || lado === 'sul' ? w / 2 : h / 2
  const meia = deFrente * Math.cos(giro) + deLado * Math.sin(giro)
  const fora = beira + (lado === 'norte' || lado === 'oeste' ? -(folga + meia) : folga + meia)
  const centro = lado === 'norte' || lado === 'sul' ? { x: ao, y: fora } : { x: fora, y: ao }
  return por(s, peca, tipo, centro, costas, { bloco, chegada: LADOS.filter((l) => l !== olha), graus })
}
