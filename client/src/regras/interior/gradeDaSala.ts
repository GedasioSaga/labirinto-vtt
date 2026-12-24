import type { MapData, NoPiso, Prop, Region, RegionPoint, Wall } from '../../types/map'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'
import { meiaDoCorpo } from '../posicaoValida'

/*
 * A GRADE DA SALA (interiores prontos, I1): a sala vira casas inteiras dentro do polígono, no quadro da parede mais
 * longa (a sala girada é arranjada deitada e volta girada). Cada casa sabe que lado barra o passo (parede, janela,
 * borda) e em que lado dá para encostar um móvel (parede lisa, nunca porta, vão nem lado aberto). Dá também as portas
 * (a secreta inclusive, o vão entre paredes e o lado sem parede que dá para outra sala ou região), as sub-salas tiradas
 * e os objetos que ficam como obstáculo. Pura: entra o mapa, sai a grade.
 */

/** Os 4 lados de uma casa, no quadro da grade: norte é y menor. */
export type Lado = 'norte' | 'leste' | 'sul' | 'oeste'

export const LADOS: readonly Lado[] = ['norte', 'leste', 'sul', 'oeste']

/** O bit de cada lado nas máscaras `barra` e `encosto`. */
export const BIT_DO_LADO: Readonly<Record<Lado, number>> = { norte: 1, leste: 2, sul: 4, oeste: 8 }

/** Para onde anda um passo em cada lado, em casas. */
export const PASSO_DO_LADO: Readonly<Record<Lado, { readonly dc: number; readonly dl: number }>> = {
  norte: { dc: 0, dl: -1 },
  leste: { dc: 1, dl: 0 },
  sul: { dc: 0, dl: 1 },
  oeste: { dc: -1, dl: 0 },
}

export const OPOSTO: Readonly<Record<Lado, Lado>> = { norte: 'sul', leste: 'oeste', sul: 'norte', oeste: 'leste' }

/** Uma porta da sala, a secreta e o vão sem parede inclusive. */
export interface PortaDaSala {
  /**
   * O id da parede com a porta; `vao:<aresta>:<n>` para o vão entre paredes; `aberto:<aresta>:<n>` para o lado sem
   * parede que dá para onde se anda (a aresta de uma sub-sala é `s<n>.<índice>`).
   */
  readonly id: string
  readonly secreta: boolean
  readonly vao: boolean
  /** As casas da frente por profundidade: `frente[0]` encosta na porta; vão até 3. No lado aberto, só a fila da âncora. */
  readonly frente: readonly (readonly number[])[]
  /** A casa colada à porta que fica no meio dela: daqui parte o caminho até as outras. */
  readonly ancora: number
}

/** O quadro da grade: do quadro ao mundo é girar `giro` graus (horário, como `Prop.rotation`) em volta de `pivo`. */
export interface QuadroDaGrade {
  readonly pivo: RegionPoint
  readonly giro: number
  /** O canto da casa (0, 0), no quadro. */
  readonly origem: RegionPoint
}

export interface GradeDaSala {
  readonly salaId: string
  readonly piso: number
  /** O lado de uma casa, em px de mundo (a grade do mapa). */
  readonly lado: number
  readonly colunas: number
  readonly linhas: number
  readonly quadro: QuadroDaGrade
  /** 1 = a casa inteira está na sala e fora das sub-salas. Índice = linha × colunas + coluna. */
  readonly dentro: Uint8Array
  /** 1 = um objeto que fica ocupa a casa. */
  readonly ocupada: Uint8Array
  /** Máscara (`BIT_DO_LADO`) dos lados que barram o passo: borda da sala, parede ou janela. */
  readonly barra: Uint8Array
  /** Máscara dos lados com parede lisa, onde um móvel encosta as costas. */
  readonly encosto: Uint8Array
  readonly portas: readonly PortaDaSala[]
  /** Os ids dos objetos que ficam e ocupam casas. */
  readonly obstaculos: readonly string[]
  /** O contorno da sala no quadro (px, sem giro): a peça na parede torta da sala redonda anda até ele (`paredeTorta.ts`). */
  readonly poligono?: readonly RegionPoint[]
  /**
   * As casas em que nenhum móvel entra: no recorte de uma zona (`zonas.ts`), as que a faixa livre da sala inteira já
   * reservou; na sala inteira, as de um pino ou de uma ficha (`emPeNaSala.ts`).
   */
  readonly reservada?: Uint8Array
  /**
   * Só no recorte de uma zona: a máscara dos lados que dão para outra zona da mesma sala (a divisa, sem parede). O
   * encosto desses lados é da divisa, não de parede de verdade: o móvel alto e o enfeite de parede não encostam nele.
   */
  readonly divisa?: Uint8Array
  /**
   * As paredes do piso perto da sala, no MUNDO, com a meia largura desenhada (`meiaDoCorpo`; 19/12/2026, a posição
   * válida): a peça encostada vai até a FACE delas, e nenhuma peça entra no corpo nem no arco de uma porta (`porta`).
   * Ausente (a grade da planta, a de teste feita à mão) = a conta por casa de antes.
   */
  readonly paredes?: readonly ParedeDaGrade[]
}

/** Uma parede perto da sala, no mundo: o eixo, a meia largura desenhada (px) e se é porta (a secreta inclusive). */
export interface ParedeDaGrade {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly meia: number
  readonly porta: boolean
}

/** O que ocupa casas da sala: um objeto do mapa, ou a caixa de um pino ou de uma ficha (`emPeNaSala.ts`). */
export type ObstaculoDaGrade = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation'>

export interface OpcoesDaGrade {
  /** Os objetos que ficam. Ausente = todos os da sala no piso dela (menos os de chão, como o tapete). */
  readonly obstaculos?: readonly ObstaculoDaGrade[]
}

/** O mapa como a grade o lê. */
export type MapaDaGrade = Pick<MapData, 'grid' | 'regions' | 'walls' | 'props'>

/** Maior lado aceito, em casas: sala maior que isto não é arranjada (o continente inteiro não é uma sala). */
export const MAX_CASAS_DE_LADO = 120
/** Folga de conta, em px. */
const EPS = 1e-6
/** O canto da casa é conferido um pouco para dentro: a casa que só encosta na borda conta como dentro. */
const RECUO_DO_CANTO = 0.02
/** A parede conta como colada à aresta até esta distância, em casas. */
const TOLERANCIA_DA_ARESTA = 0.2
/** Vão sem parede menor que isto, em casas, não é passagem (é fresta do desenho). */
const MENOR_VAO = 0.75
/** A porta é desta sala se o meio dela fica a até esta distância da borda, em casas, ou dentro. */
const PORTA_PERTO_DA_BORDA = 0.6
/** Quanto a frente colada pode ficar para dentro da porta, em casas, na parede torta (a sala redonda). */
const PASSOS_ATE_A_CASA: readonly number[] = [0, 0.25, 0.5, 0.75, 1]
/** Profundidade máxima da frente de uma porta, em casas (a faixa livre vai de 1 a 3). */
export const FRENTE_MAXIMA = 3
/** O objeto encolhe isto, em casas, antes de conferir que casas ocupa: encostar na casa não a ocupa. */
const RECUO_DO_OBJETO = 0.05
/** Arestas que não são paralelas nem perpendiculares à mais longa (mais que isto, em graus) deixam a sala sem giro. */
const TOLERANCIA_DO_ANGULO = 1
/** Dois centros de casa com o x até esta diferença, em casas, estão no mesmo x (o desempate da âncora do lado aberto). */
const MESMO_X = 0.01

const pisoDe = (coisa: NoPiso): number => coisa.piso ?? 0

/** Gira `p` `graus` (horário na tela, y para baixo) em volta de `pivo`. */
export function girar(p: RegionPoint, pivo: RegionPoint, graus: number): RegionPoint {
  if (graus === 0) return { x: p.x, y: p.y }
  const r = (graus * Math.PI) / 180
  const cos = Math.cos(r)
  const sen = Math.sin(r)
  const dx = p.x - pivo.x
  const dy = p.y - pivo.y
  return { x: pivo.x + dx * cos - dy * sen, y: pivo.y + dx * sen + dy * cos }
}

/** Do quadro da grade ao mundo. */
export function doQuadroAoMundo(q: QuadroDaGrade, p: RegionPoint): RegionPoint {
  return girar(p, q.pivo, q.giro)
}

/** Do mundo ao quadro da grade. */
export function doMundoAoQuadro(q: QuadroDaGrade, p: RegionPoint): RegionPoint {
  return girar(p, q.pivo, -q.giro)
}

/** O centro, no quadro, de um ponto dado em casas (coluna e linha podem ser fracionárias). */
export function noQuadro(g: GradeDaSala, coluna: number, linha: number): RegionPoint {
  return { x: g.quadro.origem.x + coluna * g.lado, y: g.quadro.origem.y + linha * g.lado }
}

/** A casa vizinha de `i` no `lado`; -1 fora da grade. */
export function vizinha(g: GradeDaSala, i: number, lado: Lado): number {
  const c = (i % g.colunas) + PASSO_DO_LADO[lado].dc
  const l = Math.floor(i / g.colunas) + PASSO_DO_LADO[lado].dl
  if (c < 0 || l < 0 || c >= g.colunas || l >= g.linhas) return -1
  return l * g.colunas + c
}

export function distanciaAoSegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const c2 = dx * dx + dy * dy
  const t = c2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / c2))
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

function naBorda(p: RegionPoint, poligono: readonly RegionPoint[], tolerancia: number): boolean {
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i, i += 1) {
    if (distanciaAoSegmento(p, poligono[j], poligono[i]) <= tolerancia) return true
  }
  return false
}

/** Raio que cruza o polígono: dentro estrito (a borda dá qualquer coisa). */
function dentroEstrito(p: RegionPoint, poligono: readonly RegionPoint[]): boolean {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i, i += 1) {
    const a = poligono[i]
    const b = poligono[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** Dentro do polígono, a borda contando. */
export function noPoligono(p: RegionPoint, poligono: readonly RegionPoint[], tolerancia = 0.5): boolean {
  if (poligono.length < 3) return false
  return naBorda(p, poligono, tolerancia) || dentroEstrito(p, poligono)
}

/** Os dois segmentos se cruzam de verdade (encostar a ponta não conta). */
function cruzam(a: RegionPoint, b: RegionPoint, c: RegionPoint, d: RegionPoint): boolean {
  const o = (p: RegionPoint, q: RegionPoint, r: RegionPoint): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const d1 = o(c, d, a)
  const d2 = o(c, d, b)
  const d3 = o(a, b, c)
  const d4 = o(a, b, d)
  return ((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))
}

/**
 * O giro do quadro: o da aresta mais longa, entre -45 e 45 graus, se toda aresta é paralela ou perpendicular a ela
 * (retângulo ou L girados); senão 0 (a sala redonda e o polígono torto ficam no quadro do mapa).
 */
export function giroDoQuadro(pontos: readonly RegionPoint[]): number {
  let maior = -1
  let angulo = 0
  const angulos: number[] = []
  for (let i = 0; i < pontos.length; i += 1) {
    const a = pontos[i]
    const b = pontos[(i + 1) % pontos.length]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
    if (comprimento < EPS) continue
    const graus = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
    angulos.push(graus)
    if (comprimento > maior) {
      maior = comprimento
      angulo = graus
    }
  }
  const noQuarto = (g: number): number => ((((g + 45) % 90) + 90) % 90) - 45
  const base = noQuarto(angulo)
  for (const g of angulos) {
    const desvio = Math.abs(noQuarto(g - base))
    if (desvio > TOLERANCIA_DO_ANGULO) return 0
  }
  return Math.abs(base) < 0.01 ? 0 : base
}

function caixa(pontos: readonly RegionPoint[]): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Number.POSITIVE_INFINITY
  let y1 = Number.POSITIVE_INFINITY
  let x2 = Number.NEGATIVE_INFINITY
  let y2 = Number.NEGATIVE_INFINITY
  for (const p of pontos) {
    x1 = Math.min(x1, p.x)
    y1 = Math.min(y1, p.y)
    x2 = Math.max(x2, p.x)
    y2 = Math.max(y2, p.y)
  }
  return { x1, y1, x2, y2 }
}

function centroide(pontos: readonly RegionPoint[]): RegionPoint {
  let x = 0
  let y = 0
  for (const p of pontos) {
    x += p.x
    y += p.y
  }
  return { x: x / pontos.length, y: y / pontos.length }
}

interface ParedeNoQuadro {
  readonly parede: Wall
  readonly a: RegionPoint
  readonly b: RegionPoint
}

/** A parede barra o passo de uma casa à outra: parede ou janela. A porta (a secreta inclusive) deixa passar. */
function barraOPasso(w: Wall): boolean {
  if (w.door !== null) return false
  return w.blocksMove || w.janela === true
}

/** A parede tapa a aresta (não é vão): parede que barra, janela ou porta. */
function fechaAPassagem(w: Wall): boolean {
  return w.door !== null || w.blocksMove || w.janela === true
}

/** O retângulo da casa (com recuo) e o quadrilátero do objeto se tocam: eixos separadores. */
function seTocam(retangulo: readonly RegionPoint[], quad: readonly RegionPoint[]): boolean {
  const eixos: RegionPoint[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  for (let i = 0; i < 2; i += 1) {
    const a = quad[i]
    const b = quad[i + 1]
    eixos.push({ x: -(b.y - a.y), y: b.x - a.x })
  }
  for (const e of eixos) {
    let min1 = Number.POSITIVE_INFINITY
    let max1 = Number.NEGATIVE_INFINITY
    let min2 = Number.POSITIVE_INFINITY
    let max2 = Number.NEGATIVE_INFINITY
    for (const p of retangulo) {
      const v = p.x * e.x + p.y * e.y
      min1 = Math.min(min1, v)
      max1 = Math.max(max1, v)
    }
    for (const p of quad) {
      const v = p.x * e.x + p.y * e.y
      min2 = Math.min(min2, v)
      max2 = Math.max(max2, v)
    }
    if (max1 <= min2 || max2 <= min1) return false
  }
  return true
}

/** Os 4 cantos do objeto, no mundo, encolhidos `recuo` px de cada lado. */
export function cantosDoObjeto(p: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>, recuo = 0): RegionPoint[] {
  const mw = Math.max(0, p.width / 2 - recuo)
  const mh = Math.max(0, p.height / 2 - recuo)
  const centro = { x: p.x, y: p.y }
  return [
    { x: p.x - mw, y: p.y - mh },
    { x: p.x + mw, y: p.y - mh },
    { x: p.x + mw, y: p.y + mh },
    { x: p.x - mw, y: p.y + mh },
  ].map((c) => girar(c, centro, p.rotation ?? 0))
}

interface Construcao {
  readonly salaId: string
  readonly piso: number
  readonly lado: number
  readonly quadro: QuadroDaGrade
  readonly poligono: readonly RegionPoint[]
  readonly colunas: number
  readonly linhas: number
}

function cantosDaCasa(k: Construcao, i: number, recuo: number): RegionPoint[] {
  const c = i % k.colunas
  const l = Math.floor(i / k.colunas)
  const x = k.quadro.origem.x + c * k.lado
  const y = k.quadro.origem.y + l * k.lado
  const r = recuo * k.lado
  return [
    { x: x + r, y: y + r },
    { x: x + k.lado - r, y: y + r },
    { x: x + k.lado - r, y: y + k.lado - r },
    { x: x + r, y: y + k.lado - r },
  ]
}

function centroDaCasa(k: Construcao, i: number): RegionPoint {
  return { x: k.quadro.origem.x + ((i % k.colunas) + 0.5) * k.lado, y: k.quadro.origem.y + (Math.floor(i / k.colunas) + 0.5) * k.lado }
}

/** A casa onde cai o ponto do quadro; -1 fora da grade. */
function casaDoPonto(k: Construcao, p: RegionPoint): number {
  const c = Math.floor((p.x - k.quadro.origem.x) / k.lado)
  const l = Math.floor((p.y - k.quadro.origem.y) / k.lado)
  if (c < 0 || l < 0 || c >= k.colunas || l >= k.linhas) return -1
  return l * k.colunas + c
}

function casasDentro(k: Construcao, subSalas: readonly (readonly RegionPoint[])[]): Uint8Array {
  const dentro = new Uint8Array(k.colunas * k.linhas)
  for (let i = 0; i < dentro.length; i += 1) {
    const centro = centroDaCasa(k, i)
    const cantos = cantosDaCasa(k, i, RECUO_DO_CANTO)
    if (!noPoligono(centro, k.poligono) || !cantos.every((c) => noPoligono(c, k.poligono))) continue
    const naSub = subSalas.some((s) => dentroEstrito(centro, s) || cantos.some((c) => dentroEstrito(c, s) && !naBorda(c, s, 0.5)))
    if (!naSub) dentro[i] = 1
  }
  return dentro
}

/** As paredes do piso perto da sala, no quadro. */
function paredesPerto(k: Construcao, walls: readonly Wall[]): ParedeNoQuadro[] {
  const c = caixa(k.poligono)
  const folga = k.lado
  const out: ParedeNoQuadro[] = []
  for (const w of walls) {
    if (pisoDe(w) !== k.piso) continue
    const a = doMundoAoQuadro(k.quadro, { x: w.x1, y: w.y1 })
    const b = doMundoAoQuadro(k.quadro, { x: w.x2, y: w.y2 })
    if (Math.max(a.x, b.x) < c.x1 - folga || Math.min(a.x, b.x) > c.x2 + folga) continue
    if (Math.max(a.y, b.y) < c.y1 - folga || Math.min(a.y, b.y) > c.y2 + folga) continue
    out.push({ parede: w, a, b })
  }
  return out
}

/** A parede de dentro entre duas casas vizinhas barra o passo e serve de encosto dos dois lados. */
function marcarParedes(k: Construcao, dentro: Uint8Array, paredes: readonly ParedeNoQuadro[], barra: Uint8Array, encosto: Uint8Array): void {
  const barreiras = paredes.filter((p) => barraOPasso(p.parede))
  for (let i = 0; i < dentro.length; i += 1) {
    if (dentro[i] === 0) continue
    for (const lado of LADOS) {
      const bit = BIT_DO_LADO[lado]
      const c = (i % k.colunas) + PASSO_DO_LADO[lado].dc
      const l = Math.floor(i / k.colunas) + PASSO_DO_LADO[lado].dl
      const fora = c < 0 || l < 0 || c >= k.colunas || l >= k.linhas
      const j = fora ? -1 : l * k.colunas + c
      if (j < 0 || dentro[j] === 0) {
        barra[i] |= bit
        encosto[i] |= bit
        continue
      }
      if (j < i) continue
      const de = centroDaCasa(k, i)
      const para = centroDaCasa(k, j)
      if (barreiras.some((p) => cruzam(de, para, p.a, p.b))) {
        barra[i] |= bit
        encosto[i] |= bit
        barra[j] |= BIT_DO_LADO[OPOSTO[lado]]
        encosto[j] |= BIT_DO_LADO[OPOSTO[lado]]
      }
    }
  }
}

interface Passagem {
  readonly id: string
  readonly secreta: boolean
  readonly vao: boolean
  /** O lado sem parede que dá para onde se anda (`aberto:` no id): a faixa reserva 1 casa, não a fileira inteira. */
  readonly aberto?: boolean
  readonly a: RegionPoint
  readonly b: RegionPoint
}

/** Um trecho de aresta sem parede que não é passagem: nenhum móvel encosta as costas nele (na dúvida, não é parede). */
interface TrechoSemEncosto {
  readonly a: RegionPoint
  readonly b: RegionPoint
}

/** Uma aresta do chão da sala (do contorno ou de uma sub-sala), com a normal que aponta para o outro lado. */
interface ArestaDoChao {
  /** O índice da aresta no contorno; `s<n>.<índice>` na sub-sala `n`. */
  readonly id: string
  readonly a: RegionPoint
  readonly b: RegionPoint
  readonly normal: RegionPoint
}

/** Quão longe da aresta, em casas, se confere para que lado a normal aponta. */
const PROVA_DA_NORMAL = 0.1
/** Onde se olha o outro lado de uma aresta sem parede: meia casa para lá dela. */
const OLHAR_DO_OUTRO_LADO = 0.5

/**
 * As arestas do chão da sala: as do contorno, com a normal para fora, e as das sub-salas, com a normal para dentro
 * delas (do chão desta sala, o outro lado é a sub-sala). A ordem e o índice das do contorno são os de antes.
 */
function arestasDoChao(k: Construcao, subSalas: readonly (readonly RegionPoint[])[]): ArestaDoChao[] {
  const out: ArestaDoChao[] = []
  const juntar = (pontos: readonly RegionPoint[], prefixo: string, doOutroLado: (p: RegionPoint) => boolean): void => {
    pontos.forEach((a, e) => {
      const b = pontos[(e + 1) % pontos.length]
      const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
      if (comprimento <= EPS) return
      const n = { x: -(b.y - a.y) / comprimento, y: (b.x - a.x) / comprimento }
      const prova = { x: (a.x + b.x) / 2 + n.x * PROVA_DA_NORMAL * k.lado, y: (a.y + b.y) / 2 + n.y * PROVA_DA_NORMAL * k.lado }
      out.push({ id: `${prefixo}${e}`, a, b, normal: doOutroLado(prova) ? n : { x: -n.x, y: -n.y } })
    })
  }
  juntar(k.poligono, '', (p) => !dentroEstrito(p, k.poligono))
  subSalas.forEach((s, i) => juntar(s, `s${i}.`, (p) => dentroEstrito(p, s)))
  return out
}

/** Os trechos [de, até] da aresta, ao longo dela, que uma parede, uma janela ou uma porta cobre. */
function trechosCobertos(aresta: ArestaDoChao, paredes: readonly ParedeNoQuadro[], tolerancia: number): [number, number][] {
  const { a, b } = aresta
  const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
  const ux = (b.x - a.x) / comprimento
  const uy = (b.y - a.y) / comprimento
  const cobertos: [number, number][] = []
  for (const p of paredes) {
    if (!fechaAPassagem(p.parede)) continue
    if (distanciaAoReta(p.a, a, ux, uy) > tolerancia || distanciaAoReta(p.b, a, ux, uy) > tolerancia) continue
    const t1 = (p.a.x - a.x) * ux + (p.a.y - a.y) * uy
    const t2 = (p.b.x - a.x) * ux + (p.b.y - a.y) * uy
    const de = Math.max(0, Math.min(t1, t2))
    const ate = Math.min(comprimento, Math.max(t1, t2))
    if (ate - de > EPS) cobertos.push([de, ate])
  }
  return cobertos.sort((x, y) => x[0] - y[0])
}

/** O ponto a `t` px do começo da aresta. */
function pontoDaAresta(aresta: ArestaDoChao, t: number): RegionPoint {
  const comprimento = Math.hypot(aresta.b.x - aresta.a.x, aresta.b.y - aresta.a.y)
  return { x: aresta.a.x + ((aresta.b.x - aresta.a.x) * t) / comprimento, y: aresta.a.y + ((aresta.b.y - aresta.a.y) * t) / comprimento }
}

/** Os vãos de uma aresta que TEM parede: os trechos sem parede por cima, por onde se entra. */
function vaosEntreAsParedes(k: Construcao, aresta: ArestaDoChao, cobertos: readonly [number, number][], tolerancia: number): Passagem[] {
  const comprimento = Math.hypot(aresta.b.x - aresta.a.x, aresta.b.y - aresta.a.y)
  const out: Passagem[] = []
  const fechar = (de: number, ate: number): void => {
    if (ate - de < MENOR_VAO * k.lado) return
    out.push({ id: `vao:${aresta.id}:${out.length}`, secreta: false, vao: true, a: pontoDaAresta(aresta, de), b: pontoDaAresta(aresta, ate) })
  }
  let cursor = 0
  for (const [de, ate] of cobertos) {
    if (de > cursor + tolerancia) fechar(cursor, de)
    cursor = Math.max(cursor, ate)
  }
  if (comprimento > cursor + tolerancia) fechar(cursor, comprimento)
  return out
}

/**
 * A aresta sem parede nenhuma: o outro lado é olhado meia casa para lá dela, de meia em meia casa.
 * - Nada onde se ande (a sala isolada): é borda, como a sala sem parede alguma. Até 18/12 ela virava um vão da aresta
 *   inteira e a sala de 3x3 com parede só no lado da porta não recebia móvel nenhum
 *   (`docs/design/cidade-viva/tela-interior-pequena.png`; prova: `stores/mapStore.interior.test.ts`).
 * - Outra sala ou região do mesmo piso (a vizinha, a rua, o corredor, a sub-sala): é passagem `aberto`, um trecho por
 *   vizinha. Como borda, um móvel de parede encostava as costas na divisa e tapava a passagem (volta 2 do conselho).
 * - Na dúvida (parte dá para onde se anda e parte não), a aresta inteira não serve de encosto.
 */
function ladosAbertos(k: Construcao, aresta: ArestaDoChao, vizinhaEm: (p: RegionPoint) => string | null, passagens: Passagem[], semEncosto: TrechoSemEncosto[]): void {
  const comprimento = Math.hypot(aresta.b.x - aresta.a.x, aresta.b.y - aresta.a.y)
  const amostras = Math.max(1, Math.round(comprimento / (k.lado / 2)))
  const olhar = OLHAR_DO_OUTRO_LADO * k.lado
  const vizinhas: (string | null)[] = []
  for (let s = 0; s < amostras; s += 1) {
    const p = pontoDaAresta(aresta, ((s + 0.5) / amostras) * comprimento)
    vizinhas.push(vizinhaEm({ x: p.x + aresta.normal.x * olhar, y: p.y + aresta.normal.y * olhar }))
  }
  if (vizinhas.every((v) => v === null)) return
  let n = 0
  let de = 0
  for (let s = 1; s <= amostras; s += 1) {
    if (s < amostras && vizinhas[s] === vizinhas[de]) continue
    const a = pontoDaAresta(aresta, (de / amostras) * comprimento)
    const b = pontoDaAresta(aresta, (s / amostras) * comprimento)
    if (vizinhas[de] !== null && ((s - de) / amostras) * comprimento >= MENOR_VAO * k.lado) {
      passagens.push({ id: `aberto:${aresta.id}:${n}`, secreta: false, vao: true, aberto: true, a, b })
      n += 1
    } else semEncosto.push({ a, b })
    de = s
  }
}

/** As passagens sem porta das arestas do chão: os vãos entre paredes e os lados abertos; e os trechos sem encosto. */
function passagensSemPorta(
  k: Construcao,
  paredes: readonly ParedeNoQuadro[],
  arestas: readonly ArestaDoChao[],
  vizinhaEm: (p: RegionPoint) => string | null,
): { passagens: Passagem[]; semEncosto: TrechoSemEncosto[] } {
  const tolerancia = TOLERANCIA_DA_ARESTA * k.lado
  const passagens: Passagem[] = []
  const semEncosto: TrechoSemEncosto[] = []
  for (const aresta of arestas) {
    const cobertos = trechosCobertos(aresta, paredes, tolerancia)
    if (cobertos.length > 0) passagens.push(...vaosEntreAsParedes(k, aresta, cobertos, tolerancia))
    else ladosAbertos(k, aresta, vizinhaEm, passagens, semEncosto)
  }
  return { passagens, semEncosto }
}

function areaDoPoligono(pontos: readonly RegionPoint[]): number {
  let dobro = 0
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) dobro += (pontos[j].x + pontos[i].x) * (pontos[j].y - pontos[i].y)
  return Math.abs(dobro) / 2
}

/**
 * Onde se anda em volta da sala: a região do mesmo piso, fora ela mesma e a água, que contém o ponto do quadro (a menor,
 * para que a Cozinha e a Sala dentro da Casa sejam vizinhas uma da outra, e não da Casa); `null` = nada onde se ande.
 */
function regiaoDeAndar(map: MapaDaGrade, sala: Region, quadro: QuadroDaGrade, lado: number): (p: RegionPoint) => string | null {
  const piso = pisoDe(sala)
  const cx = caixa(sala.points)
  const folga = 2 * lado
  const perto = map.regions
    .filter((r) => r.id !== sala.id && r.agua !== true && r.points.length >= 3 && pisoDe(r) === piso)
    .filter((r) => {
      const c = caixa(r.points)
      return c.x2 >= cx.x1 - folga && c.x1 <= cx.x2 + folga && c.y2 >= cx.y1 - folga && c.y1 <= cx.y2 + folga
    })
    .map((r) => ({ id: r.id, pontos: r.points, area: areaDoPoligono(r.points) }))
    .sort((x, y) => x.area - y.area || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
  return (p) => {
    const noMundo = doQuadroAoMundo(quadro, p)
    const regiao = perto.find((r) => dentroEstrito(noMundo, r.pontos))
    return regiao === undefined ? null : regiao.id
  }
}

function distanciaAoReta(p: RegionPoint, a: RegionPoint, ux: number, uy: number): number {
  return Math.abs((p.x - a.x) * uy - (p.y - a.y) * ux)
}

/** O lado da casa que olha para o ponto (o eixo de maior diferença). */
function ladoParaOPonto(centro: RegionPoint, p: RegionPoint): Lado {
  const dx = p.x - centro.x
  const dy = p.y - centro.y
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'leste' : 'oeste'
  return dy >= 0 ? 'sul' : 'norte'
}

/** As casas de dentro a `recuo` casas da passagem `a`-`b`, dos dois lados, fora das camadas `ja`. */
function camadaEm(k: Construcao, dentro: Uint8Array, a: RegionPoint, b: RegionPoint, recuo: number, ja: readonly (readonly number[])[]): number[] {
  const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
  const ux = (b.x - a.x) / comprimento
  const uy = (b.y - a.y) / comprimento
  const amostras = Math.max(1, Math.round(comprimento / (k.lado / 2)))
  const camada: number[] = []
  for (let s = 0; s < amostras; s += 1) {
    const t = ((s + 0.5) / amostras) * comprimento
    const base = { x: a.x + ux * t, y: a.y + uy * t }
    for (const sinal of [1, -1]) {
      const d = recuo * k.lado * sinal
      const i = casaDoPonto(k, { x: base.x - uy * d, y: base.y + ux * d })
      if (i >= 0 && dentro[i] === 1 && !camada.includes(i) && !ja.some((f) => f.includes(i))) camada.push(i)
    }
  }
  return camada
}

/** A folga da camada colada: na parede torta (a sala redonda) a primeira casa inteira pode ficar até uma casa para dentro. */
function folgaDaColada(k: Construcao, dentro: Uint8Array, a: RegionPoint, b: RegionPoint): number | undefined {
  return PASSOS_ATE_A_CASA.find((f) => camadaEm(k, dentro, a, b, 0.5 + f, []).length > 0)
}

/** As casas coladas não encostam móvel no lado que dá para a passagem (ou para o trecho sem encosto). */
function semEncostoNoLado(k: Construcao, coladas: readonly number[], a: RegionPoint, b: RegionPoint, encosto: Uint8Array): void {
  for (const i of coladas) encosto[i] &= ~BIT_DO_LADO[ladoParaOPonto(centroDaCasa(k, i), maisPerto(centroDaCasa(k, i), a, b))]
}

/** `i` vem antes de `j` no mundo: o x menor, e no mesmo x o y menor. */
function antesNoMundo(k: Construcao, i: number, j: number): boolean {
  const a = doQuadroAoMundo(k.quadro, centroDaCasa(k, i))
  const b = doQuadroAoMundo(k.quadro, centroDaCasa(k, j))
  if (Math.abs(a.x - b.x) > MESMO_X * k.lado) return a.x < b.x
  return a.y < b.y
}

/**
 * A casa colada mais perto do meio da passagem. No lado aberto, o empate (o trecho de casas em número par) sai pela
 * posição no mundo: as duas salas que dividem o lado acham a casa do meio frente a frente, e a passagem não se desencontra.
 */
function ancoraDaPassagem(k: Construcao, coladas: readonly number[], meio: RegionPoint, aberto: boolean): number {
  let ancora = coladas[0]
  let melhor = Number.POSITIVE_INFINITY
  for (const i of coladas) {
    const d = Math.hypot(centroDaCasa(k, i).x - meio.x, centroDaCasa(k, i).y - meio.y)
    if (d < melhor - EPS || (aberto && Math.abs(d - melhor) <= EPS && antesNoMundo(k, i, ancora))) {
      melhor = Math.min(melhor, d)
      ancora = i
    }
  }
  return ancora
}

/** A frente do lado aberto: só a âncora e as casas atrás dela, para dentro da sala (até `FRENTE_MAXIMA`). */
function filaParaDentro(k: Construcao, dentro: Uint8Array, ancora: number, pas: Passagem): number[][] {
  const centro = centroDaCasa(k, ancora)
  const para = OPOSTO[ladoParaOPonto(centro, maisPerto(centro, pas.a, pas.b))]
  const fila: number[][] = [[ancora]]
  let c = ancora % k.colunas
  let l = Math.floor(ancora / k.colunas)
  while (fila.length < FRENTE_MAXIMA) {
    c += PASSO_DO_LADO[para].dc
    l += PASSO_DO_LADO[para].dl
    if (c < 0 || l < 0 || c >= k.colunas || l >= k.linhas || dentro[l * k.colunas + c] === 0) break
    fila.push([l * k.colunas + c])
  }
  return fila
}

/**
 * As frentes de cada porta e de cada vão: as casas de dentro em 1, 2 e 3 casas de distância, dos dois lados. A frente
 * colada não encosta móvel no lado da passagem. No lado aberto, a frente é só a fila da âncora (1 casa de largura).
 */
function portasDaSala(k: Construcao, dentro: Uint8Array, passagens: readonly Passagem[], encosto: Uint8Array): PortaDaSala[] {
  const out: PortaDaSala[] = []
  for (const pas of passagens) {
    const comprimento = Math.hypot(pas.b.x - pas.a.x, pas.b.y - pas.a.y)
    if (comprimento < EPS) continue
    const meio = { x: (pas.a.x + pas.b.x) / 2, y: (pas.a.y + pas.b.y) / 2 }
    if (!naBorda(meio, k.poligono, PORTA_PERTO_DA_BORDA * k.lado) && !noPoligono(meio, k.poligono)) continue
    const folga = folgaDaColada(k, dentro, pas.a, pas.b)
    if (folga === undefined) continue
    const frente: number[][] = []
    for (let prof = 1; prof <= FRENTE_MAXIMA; prof += 1) frente.push(camadaEm(k, dentro, pas.a, pas.b, prof - 0.5 + folga, frente))
    if (frente[0].length === 0) continue
    semEncostoNoLado(k, frente[0], pas.a, pas.b, encosto)
    const aberto = pas.aberto === true
    const ancora = ancoraDaPassagem(k, frente[0], meio, aberto)
    out.push({ id: pas.id, secreta: pas.secreta, vao: pas.vao, frente: aberto ? filaParaDentro(k, dentro, ancora, pas) : frente, ancora })
  }
  return out
}

/** Os trechos sem parede que não são passagem (a dúvida do lado aberto): as casas coladas perdem o encosto desse lado. */
function semEncostoNosTrechos(k: Construcao, dentro: Uint8Array, trechos: readonly TrechoSemEncosto[], encosto: Uint8Array): void {
  for (const t of trechos) {
    if (Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) < EPS) continue
    const folga = folgaDaColada(k, dentro, t.a, t.b)
    if (folga !== undefined) semEncostoNoLado(k, camadaEm(k, dentro, t.a, t.b, 0.5 + folga, []), t.a, t.b, encosto)
  }
}

function maisPerto(p: RegionPoint, a: RegionPoint, b: RegionPoint): RegionPoint {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const c2 = dx * dx + dy * dy
  const t = c2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / c2))
  return { x: a.x + dx * t, y: a.y + dy * t }
}

function casasOcupadas(k: Construcao, dentro: Uint8Array, obstaculos: readonly ObstaculoDaGrade[]): { ocupada: Uint8Array; ids: string[] } {
  const ocupada = new Uint8Array(dentro.length)
  const ids: string[] = []
  for (const p of obstaculos) {
    const quad = cantosDoObjeto(p, RECUO_DO_OBJETO * k.lado).map((c) => doMundoAoQuadro(k.quadro, c))
    const cx = caixa(quad)
    const c1 = Math.max(0, Math.floor((cx.x1 - k.quadro.origem.x) / k.lado))
    const c2 = Math.min(k.colunas - 1, Math.floor((cx.x2 - k.quadro.origem.x) / k.lado))
    const l1 = Math.max(0, Math.floor((cx.y1 - k.quadro.origem.y) / k.lado))
    const l2 = Math.min(k.linhas - 1, Math.floor((cx.y2 - k.quadro.origem.y) / k.lado))
    let ocupou = false
    for (let l = l1; l <= l2; l += 1) {
      for (let c = c1; c <= c2; c += 1) {
        const i = l * k.colunas + c
        if (dentro[i] === 1 && seTocam(cantosDaCasa(k, i, 0), quad)) {
          ocupada[i] = 1
          ocupou = true
        }
      }
    }
    if (ocupou) ids.push(p.id)
  }
  return { ocupada, ids }
}

/** Os objetos da sala que ficam por padrão: os do piso dela com o centro dentro, menos os de chão. */
export function objetosDaSala(map: MapaDaGrade, sala: Region): Prop[] {
  const piso = pisoDe(sala)
  return map.props.filter((p) => pisoDe(p) === piso && !ehMovelDoChao(p.mobilia) && noPoligono({ x: p.x, y: p.y }, sala.points))
}

/** A grade da Sala `salaId`; `null` se ela não existe, não é Sala, é grande demais ou não tem uma casa inteira. */
export function gradeDaSala(map: MapaDaGrade, salaId: string, opcoes: OpcoesDaGrade = {}): GradeDaSala | null {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined || sala.room === undefined || sala.points.length < 3 || !(map.grid > 0)) return null
  const piso = pisoDe(sala)
  const giro = giroDoQuadro(sala.points)
  const pivo = centroide(sala.points)
  const poligono = sala.points.map((p) => girar(p, pivo, -giro))
  const cx = caixa(poligono)
  const lado = map.grid
  const colunas = Math.floor((cx.x2 - cx.x1) / lado + 1e-6)
  const linhas = Math.floor((cx.y2 - cx.y1) / lado + 1e-6)
  if (colunas < 1 || linhas < 1 || colunas > MAX_CASAS_DE_LADO || linhas > MAX_CASAS_DE_LADO) return null
  const quadro: QuadroDaGrade = { pivo, giro, origem: { x: cx.x1, y: cx.y1 } }
  const k: Construcao = { salaId, piso, lado, quadro, poligono, colunas, linhas }
  const subSalas = map.regions
    .filter((r) => r.parentId === salaId && r.id !== salaId && r.points.length >= 3 && pisoDe(r) === piso)
    .map((r) => r.points.map((p) => doMundoAoQuadro(quadro, p)))
  const dentro = casasDentro(k, subSalas)
  if (!dentro.some((v) => v === 1)) return null
  const barra = new Uint8Array(dentro.length)
  const encosto = new Uint8Array(dentro.length)
  const paredes = paredesPerto(k, map.walls)
  marcarParedes(k, dentro, paredes, barra, encosto)
  const semPorta = passagensSemPorta(k, paredes, arestasDoChao(k, subSalas), regiaoDeAndar(map, sala, quadro, lado))
  const passagens: Passagem[] = [
    ...paredes.filter((p) => p.parede.door !== null).map((p) => ({ id: p.parede.id, secreta: p.parede.door?.secret === true, vao: false, a: p.a, b: p.b })),
    ...semPorta.passagens,
  ]
  const portas = portasDaSala(k, dentro, passagens, encosto)
  semEncostoNosTrechos(k, dentro, semPorta.semEncosto, encosto)
  const { ocupada, ids } = casasOcupadas(k, dentro, opcoes.obstaculos ?? objetosDaSala(map, sala))
  // A parede invisível não tem corpo desenhado: não conta para a face nem para o "dentro da parede".
  const comCorpo: ParedeDaGrade[] = paredes
    .filter((p) => p.parede.hidden !== true)
    .map(({ parede: w }) => ({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, meia: meiaDoCorpo(w, lado), porta: w.door !== null }))
  return { salaId, piso, lado, colunas, linhas, quadro, dentro, ocupada, barra, encosto, portas, obstaculos: ids, poligono, paredes: comCorpo }
}
