import type { NoPiso, Region, RegionPoint, TipoMobilia, Wall } from '../../../types/map'
import { ficaEmCima, moraNoChao } from '../../../lib/doMobilia/catalogo'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { meiaDoCorpo } from '../../posicaoValida'
import { doMundoAoQuadro, doQuadroAoMundo, gradeDaSala, noPoligono, noQuadro, type GradeDaSala, type MapaDaGrade } from '../gradeDaSala'
import { ehRenteAoPiso } from '../rentesAoPiso'
import { PENDURADAS, TAPETES } from './moveis'

/*
 * A SALA MEDIDA PARA A RÉGUA (22/12/2026): a sala mobiliada em casas, no quadro dela (a sala girada volta reta), com cada
 * móvel como o retângulo girado de verdade e o chão numa malha fina. Daqui saem as contas de `faltas.ts`: o que está
 * ocupado, o maior vazio, até onde se anda e a distância entre as coisas.
 */

/** O lado de um ponto da malha fina, em casas: 8 por casa (19 cm no real), o bastante para a passagem de meia casa. */
export const PASSO = 1 / 8

export interface Ponto {
  readonly x: number
  readonly y: number
}

/**
 * Como o móvel conta: `firme` barra o passo e ocupa o chão; `rente` se pisa (a horta e o palco enchem o chão, o tapete só
 * veste o vazio); `pendurada` fica na parede. O que está em cima de outro móvel nem entra na medida.
 */
export type ClasseDoMovel = 'firme' | 'rente' | 'pendurada'

export interface PecaMedida {
  readonly id: string
  readonly tipo: TipoMobilia
  readonly classe: ClasseDoMovel
  readonly centro: Ponto
  readonly w: number
  readonly h: number
  /** O eixo da largura e o da frente (o sul do desenho), já girados. */
  readonly eixo: Ponto
  readonly frente: Ponto
  readonly cantos: readonly Ponto[]
}

export interface ParedeMedida {
  readonly a: Ponto
  readonly b: Ponto
  /** Metade da espessura desenhada. */
  readonly meia: number
}

export interface PortaMedida {
  readonly id: string
  /** O meio da porta, no eixo da parede. */
  readonly meio: Ponto
  readonly eixo: Ponto
  /** Para dentro da sala. */
  readonly normal: Ponto
  readonly largura: number
  /** Do eixo à face da parede, em casas. */
  readonly face: number
}

export interface SalaMedida {
  readonly pecas: readonly PecaMedida[]
  readonly paredes: readonly ParedeMedida[]
  readonly portas: readonly PortaMedida[]
  /** De onde se entra a pé: o centro da casa colada a cada porta ou vão (a secreta não conta). */
  readonly entradas: readonly Ponto[]
  readonly colunas: number
  readonly linhas: number
  /** 1 = chão da sala: dentro do contorno, fora do corpo das paredes e das sub-salas. */
  readonly chao: Uint8Array
  /** O índice da peça firme em cima do ponto, mais 1 (0 = nenhuma). */
  readonly dono: Uint16Array
  /** 1 = algo cobre o ponto, firme ou rente (o tapete também). */
  readonly vestido: Uint8Array
  /** Pontos de chão, e quantos deles têm móvel (o tapete não conta). */
  readonly pontosDeChao: number
  readonly pontosOcupados: number
}

/** O centro do ponto `i` da malha, em casas. */
export function centroDoPonto(s: Pick<SalaMedida, 'colunas'>, i: number): Ponto {
  return { x: ((i % s.colunas) + 0.5) * PASSO, y: (Math.floor(i / s.colunas) + 0.5) * PASSO }
}

/** O ponto da malha em (x, y) casas, ou -1 fora dela. */
export function pontoEm(s: Pick<SalaMedida, 'colunas' | 'linhas'>, p: Ponto): number {
  const c = Math.floor(p.x / PASSO)
  const l = Math.floor(p.y / PASSO)
  return c < 0 || l < 0 || c >= s.colunas || l >= s.linhas ? -1 : l * s.colunas + c
}

/** (x, y) anda `ao` no eixo da largura da peça e `fora` no da frente, a partir do centro. */
export function daPeca(p: PecaMedida, ao: number, fora: number): Ponto {
  return { x: p.centro.x + p.eixo.x * ao + p.frente.x * fora, y: p.centro.y + p.eixo.y * ao + p.frente.y * fora }
}

/** A distância do ponto à peça, em casas (0 = dentro dela). */
export function ateAPeca(q: Ponto, p: PecaMedida): number {
  const dx = q.x - p.centro.x
  const dy = q.y - p.centro.y
  const ao = Math.max(0, Math.abs(dx * p.eixo.x + dy * p.eixo.y) - p.w / 2)
  const fora = Math.max(0, Math.abs(dx * p.frente.x + dy * p.frente.y) - p.h / 2)
  return Math.hypot(ao, fora)
}

function aoSegmento(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** Do ponto à face da parede mais perto (negativo = dentro do corpo dela; sem parede, infinito). */
export function ateAParede(p: Ponto, paredes: readonly ParedeMedida[]): number {
  let d = Number.POSITIVE_INFINITY
  for (const w of paredes) d = Math.min(d, aoSegmento(p, w.a, w.b) - w.meia)
  return d
}

/** Os dois polígonos convexos se sobrepõem (nenhum eixo os separa; encostar não conta). */
export function sobrepoe(a: readonly Ponto[], b: readonly Ponto[]): boolean {
  for (const pol of [a, b]) {
    for (let i = 0; i < pol.length; i += 1) {
      const p = pol[i]
      const q = pol[(i + 1) % pol.length]
      const nx = q.y - p.y
      const ny = p.x - q.x
      const va = a.map((t) => t.x * nx + t.y * ny)
      const vb = b.map((t) => t.x * nx + t.y * ny)
      if (Math.max(...va) <= Math.min(...vb) + 1e-3 || Math.max(...vb) <= Math.min(...va) + 1e-3) return false
    }
  }
  return true
}

/** A distância entre duas peças, em casas (0 = encostadas ou sobrepostas). */
export function entrePecas(a: PecaMedida, b: PecaMedida): number {
  if (sobrepoe(a.cantos, b.cantos)) return 0
  let d = Number.POSITIVE_INFINITY
  for (const q of a.cantos) d = Math.min(d, ateAPeca(q, b))
  for (const q of b.cantos) d = Math.min(d, ateAPeca(q, a))
  return d
}

const mesmoPiso = (a: NoPiso, piso: number): boolean => pisoDe(a) === piso

/** Uma peça em casas no quadro da sala. */
function medirPeca(g: GradeDaSala, p: MapaDaGrade['props'][number], tipo: TipoMobilia, casas: (q: RegionPoint) => Ponto): PecaMedida {
  const r = (((p.rotation ?? 0) - g.quadro.giro) * Math.PI) / 180
  const eixo = { x: Math.cos(r), y: Math.sin(r) }
  const frente = { x: -Math.sin(r), y: Math.cos(r) }
  const centro = casas({ x: p.x, y: p.y })
  const [w, h] = [p.width / g.lado, p.height / g.lado]
  const canto = (ao: number, fora: number): Ponto => ({ x: centro.x + (eixo.x * ao * w) / 2 + (frente.x * fora * h) / 2, y: centro.y + (eixo.y * ao * w) / 2 + (frente.y * fora * h) / 2 })
  const classe: ClasseDoMovel = PENDURADAS.has(tipo) ? 'pendurada' : ehRenteAoPiso(tipo) || TAPETES.has(tipo) || moraNoChao(p) ? 'rente' : 'firme'
  return { id: p.id, tipo, classe, centro, w, h, eixo, frente, cantos: [canto(-1, -1), canto(1, -1), canto(1, 1), canto(-1, 1)] }
}

function medirPorta(w: Wall, meia: number, contorno: readonly Ponto[], casas: (q: RegionPoint) => Ponto): PortaMedida | null {
  const [a, b] = [casas({ x: w.x1, y: w.y1 }), casas({ x: w.x2, y: w.y2 })]
  const largura = Math.hypot(b.x - a.x, b.y - a.y)
  if (largura === 0) return null
  const eixo = { x: (b.x - a.x) / largura, y: (b.y - a.y) / largura }
  const meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const lados = [
    { x: -eixo.y, y: eixo.x },
    { x: eixo.y, y: -eixo.x },
  ].filter((n) => noPoligono({ x: meio.x + n.x * 0.25, y: meio.y + n.y * 0.25 }, contorno, 0.01))
  // Dos dois lados é sala: a porta de uma sub-sala ou do meio do cômodo, que não é a entrada dele.
  return lados.length === 1 ? { id: w.id, meio, eixo, normal: lados[0], largura, face: meia } : null
}

/** Os pontos da malha dentro da peça. */
function* pontosDaPeca(p: PecaMedida, colunas: number, linhas: number): Generator<number> {
  const xs = p.cantos.map((c) => c.x / PASSO)
  const ys = p.cantos.map((c) => c.y / PASSO)
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(linhas - 1, Math.floor(Math.max(...ys))); l += 1)
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(colunas - 1, Math.floor(Math.max(...xs))); c += 1)
      if (ateAPeca({ x: (c + 0.5) * PASSO, y: (l + 0.5) * PASSO }, p) === 0) yield l * colunas + c
}

/** O chão da sala na malha fina. */
function malhaDoChao(contorno: readonly Ponto[], deDentro: readonly (readonly Ponto[])[], paredes: readonly ParedeMedida[], colunas: number, linhas: number): Uint8Array {
  const chao = new Uint8Array(colunas * linhas)
  for (let i = 0; i < chao.length; i += 1) {
    const p = centroDoPonto({ colunas }, i)
    if (noPoligono(p, contorno, 0) && ateAParede(p, paredes) >= 0 && !deDentro.some((d) => noPoligono(p, d, 0))) chao[i] = 1
  }
  return chao
}

/** A sala medida, ou `null` quando ela não existe, não é Sala ou não tem uma casa inteira. */
export function medirSala(mapa: MapaDaGrade, salaId: string): SalaMedida | null {
  const g = gradeDaSala(mapa, salaId, { obstaculos: [] })
  const sala: Region | undefined = mapa.regions.find((r) => r.id === salaId)
  if (g === null || sala === undefined) return null
  const piso = pisoDe(sala)
  const casas = (q: RegionPoint): Ponto => {
    const r = doMundoAoQuadro(g.quadro, q)
    return { x: (r.x - g.quadro.origem.x) / g.lado, y: (r.y - g.quadro.origem.y) / g.lado }
  }
  const contorno = sala.points.map(casas)
  const deDentro = mapa.regions.filter((r) => r.parentId === salaId && r.room !== undefined).map((r) => r.points.map(casas))
  const doPiso = mapa.walls.filter((w) => mesmoPiso(w, piso))
  const corpo = (w: Wall): number => meiaDoCorpo(w, mapa.grid) / g.lado
  const paredes = doPiso.filter((w) => w.door === null).map((w): ParedeMedida => ({ a: casas({ x: w.x1, y: w.y1 }), b: casas({ x: w.x2, y: w.y2 }), meia: corpo(w) }))
  const portas = doPiso
    .filter((w) => w.door !== null && noPoligono(casas({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }), contorno, 0.05))
    .flatMap((w) => medirPorta(w, corpo(w), contorno, casas) ?? [])
  const pecas = mapa.props.flatMap((p) => {
    if (p.mobilia === undefined || !mesmoPiso(p, piso) || ficaEmCima(p) || !noPoligono({ x: p.x, y: p.y }, sala.points)) return []
    return [medirPeca(g, p, p.mobilia, casas)]
  })
  const [colunas, linhas] = [Math.ceil(g.colunas / PASSO), Math.ceil(g.linhas / PASSO)]
  const chao = malhaDoChao(contorno, deDentro, paredes, colunas, linhas)
  const dono = new Uint16Array(chao.length)
  const vestido = new Uint8Array(chao.length)
  const ocupado = new Uint8Array(chao.length)
  pecas.forEach((p, k) => {
    if (p.classe === 'pendurada') return
    for (const i of pontosDaPeca(p, colunas, linhas)) {
      vestido[i] = 1
      if (p.classe === 'firme') dono[i] = k + 1
      if (!TAPETES.has(p.tipo)) ocupado[i] = 1
    }
  })
  let pontosDeChao = 0
  let pontosOcupados = 0
  for (let i = 0; i < chao.length; i += 1) {
    pontosDeChao += chao[i]
    pontosOcupados += chao[i] & ocupado[i]
  }
  const entradas = g.portas.filter((p) => !p.secreta).map((p) => casas(doCentroDaCasa(g, p.ancora)))
  return { pecas, paredes, portas, entradas, colunas, linhas, chao, dono, vestido, pontosDeChao, pontosOcupados }
}

/** O centro da casa `i` da grade, no mundo. */
function doCentroDaCasa(g: GradeDaSala, i: number): RegionPoint {
  return doQuadroAoMundo(g.quadro, noQuadro(g, (i % g.colunas) + 0.5, Math.floor(i / g.colunas) + 0.5))
}
