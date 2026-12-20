import type { RegionPoint, Wall } from '../types/map'
import { CONTORNO_PX } from '../lib/contornoDaParede'

/*
 * A POSIÇÃO VÁLIDA DE UM MÓVEL NO MUNDO (19/12/2026, conserto do "os objetos ficam em lugares estranhos, alguns parecem
 * até ficar dentro da parede"; diagnóstico em `docs/design/referencias-casas/diagnostico/RELATORIO.md`, regras 1 e 2 de
 * `docs/design/referencias-casas/objetos-e-paredes.md`). Pura: entra o retângulo girado da peça e o que há em volta
 * (as paredes com o corpo, as portas com o arco da folha, a sala e as outras peças); sai se ela pode ficar ali, o motivo
 * e, quando dá, o deslocamento que a leva para um lugar bom (a FACE da parede, para fora do arco). Tudo em px de mundo.
 * Quem chama: `interior/arranjo.ts` (a conferência final do arranjo) e `interior/aplicar.ts` (contra os objetos que
 * ficam na sala). As medidas são as do desenho (`lib/faixasDaParede.ts`, `pixi/drawWalls.ts`), copiadas aqui porque
 * esta pasta não importa o Pixi.
 */

/** O retângulo de uma peça no mundo: o centro, a pegada sem giro e o giro em graus em volta do centro (`Prop.rotation`). */
export interface RetanguloGirado {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  readonly giro: number
}

/** Uma parede como corpo: o eixo e a meia largura desenhada (do eixo à borda), em px de mundo. */
export interface ParedeComCorpo {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly meia: number
}

/** O traço de uma porta: o arco da folha é o quadrado dela (fundo = a folha, até 1 casa) dos dois lados. */
export interface PortaComArco {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export interface ContextoDaPosicao {
  readonly paredes: readonly ParedeComCorpo[]
  readonly portas: readonly PortaComArco[]
  /** O lado de uma casa, em px (o fundo máximo do arco). */
  readonly lado: number
  /** O contorno da sala; ausente = não confere "fora". */
  readonly sala?: readonly RegionPoint[]
  /** As outras peças que barram (o de chão e o de cima da mesa ficam de fora: quem chama filtra). */
  readonly outras: readonly RetanguloGirado[]
}

export type MotivoDaPosicao = 'fora' | 'cruza' | 'parede' | 'porta' | 'sobre'

export interface PosicaoConferida {
  readonly ok: boolean
  readonly motivo?: MotivoDaPosicao
  /** O deslocamento, em px, que tira a peça do problema achado (ela pode cair noutro: confira de novo). */
  readonly ajuste?: { readonly dx: number; readonly dy: number }
}

/**
 * As tolerâncias, em px: até isto não conta. As da parede, da porta e do "sobre" são as da conferência do diagnóstico
 * (`docs/design/referencias-casas/diagnostico/conferir-objetos.cjs`): a parede de linha (1 a 3 px, meia de 0,5 a 1,5)
 * não tem corpo que a peça coma, e a cama que vai de parede a parede na cela de linha continua cabendo.
 */
export const FOLGAS_DA_POSICAO = { parede: 1.5, porta: 1, sobre: 2, fora: 2 } as const
/** Quanto o ajuste passa do limite, em px, para a conta seguinte não achar o mesmo problema por arredondamento. */
const MARGEM_DO_AJUSTE = 0.05
/** O ajuste maior que isto, em casas, não é ajuste: a peça está no lugar errado. */
const AJUSTE_MAXIMO_CASAS = 1

/** A espessura do material, em px a 64 por casa (`lib/faixasDaParede.ts:33`). */
const ESPESSURA_DO_MATERIAL_PX = { thin: 12, medium: 20, thick: 32 } as const
/** A linha da parede sem material, em px de tela (`pixi/drawWalls.ts:42`; a 100% de zoom, px de mundo). */
const LINHA_DA_PAREDE_PX = { thin: 1, medium: 2, thick: 3 } as const
/** A faixa do valor contínuo, em px de mundo (`pixi/drawWalls.ts:54`). */
const LARGURA_MINIMA = 1
const LARGURA_MAXIMA = 64

/** Folga de conta, em px: a beira em cima do eixo é do lado do centro. */
const EPS = 1e-6

const casaDe64 = (grid: number): number => (Number.isFinite(grid) && grid > 0 ? grid / 64 : 1)
const presa = (v: number): number => Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, v))

/** A meia largura desenhada da parede, em px de mundo: com material, metade do corpo mais o contorno; sem, metade da linha. */
export function meiaDoCorpo(w: Pick<Wall, 'thickness' | 'material'>, grid: number): number {
  const t = w.thickness
  const numero = typeof t === 'number' && Number.isFinite(t) ? presa(t) : null
  const degrau = t === 'thin' || t === 'thick' ? t : 'medium'
  if (w.material !== undefined) {
    const k = casaDe64(grid)
    return (numero ?? ESPESSURA_DO_MATERIAL_PX[degrau] * k) / 2 + CONTORNO_PX * k
  }
  return (numero ?? LINHA_DA_PAREDE_PX[degrau]) / 2
}

/** Os 4 cantos do retângulo girado. */
export function cantosDoRetangulo(r: RetanguloGirado): RegionPoint[] {
  const a = (r.giro * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  const w = r.largura / 2
  const h = r.altura / 2
  return [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ].map(([x, y]) => ({ x: r.x + x * c - y * s, y: r.y + x * s + y * c }))
}

/** Os cantos no quadro do segmento: `s` ao longo (de 0 a `comprimento`), `d` na normal (esquerda positiva). */
interface ContraOSegmento {
  readonly comprimento: number
  readonly ux: number
  readonly uy: number
  readonly sMin: number
  readonly sMax: number
  readonly dMin: number
  readonly dMax: number
  /** A normal do centro da peça: o lado em que ela está. */
  readonly dCentro: number
}

function contraOSegmento(cantos: readonly RegionPoint[], centro: RegionPoint, seg: PortaComArco): ContraOSegmento | null {
  const dx = seg.x2 - seg.x1
  const dy = seg.y2 - seg.y1
  const comprimento = Math.hypot(dx, dy)
  if (comprimento < 1e-6) return null
  const ux = dx / comprimento
  const uy = dy / comprimento
  let sMin = Number.POSITIVE_INFINITY
  let sMax = Number.NEGATIVE_INFINITY
  let dMin = Number.POSITIVE_INFINITY
  let dMax = Number.NEGATIVE_INFINITY
  for (const p of cantos) {
    const rx = p.x - seg.x1
    const ry = p.y - seg.y1
    const s = rx * ux + ry * uy
    const d = -rx * uy + ry * ux
    sMin = Math.min(sMin, s)
    sMax = Math.max(sMax, s)
    dMin = Math.min(dMin, d)
    dMax = Math.max(dMax, d)
  }
  const dCentro = -(centro.x - seg.x1) * uy + (centro.y - seg.y1) * ux
  return { comprimento, ux, uy, sMin, sMax, dMin, dMax, dCentro }
}

/** O ponto no polígono (par-ímpar). */
function noPoligono(p: RegionPoint, pol: readonly RegionPoint[]): boolean {
  let dentro = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i, i += 1) {
    const a = pol[i]
    const b = pol[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

function distanciaAoSegmento(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const c2 = dx * dx + dy * dy
  const t = c2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / c2)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** O canto da peça mais longe para fora da sala, em px (0 = toda dentro). */
function quantoVaza(cantos: readonly RegionPoint[], sala: readonly RegionPoint[]): number {
  let pior = 0
  for (const c of cantos) {
    if (noPoligono(c, sala)) continue
    let d = Number.POSITIVE_INFINITY
    for (let i = 0; i < sala.length; i += 1) d = Math.min(d, distanciaAoSegmento(c, sala[i], sala[(i + 1) % sala.length]))
    pior = Math.max(pior, d)
  }
  return pior
}

/** Empurra pela normal do segmento, para o lado do centro da peça, `quanto` px. */
function pelaNormal(r: ContraOSegmento, quanto: number): { dx: number; dy: number } {
  const sinal = r.dCentro >= 0 ? 1 : -1
  return { dx: -r.uy * sinal * quanto, dy: r.ux * sinal * quanto }
}

interface ContraAParede {
  /** Quanto a peça entra no corpo, em px. */
  readonly entra: number
  /** O eixo passa pela peça. */
  readonly cruza: boolean
  /** Quanto ela anda pela normal, para o lado do centro dela, até a face. */
  readonly ate: number
  readonly r: ContraOSegmento
}

/** A peça contra o corpo de uma parede: quanto entra, se cruza o eixo e quanto anda até a face do lado dela. */
function contraAParede(cantos: readonly RegionPoint[], centro: RegionPoint, w: ParedeComCorpo): ContraAParede | null {
  const r = contraOSegmento(cantos, centro, w)
  if (r === null) return null
  // Só o trecho em que a peça fica ao longo da parede conta (mais a meia largura na ponta, o canto do corpo).
  if (Math.min(r.sMax, r.comprimento + w.meia) - Math.max(r.sMin, -w.meia) <= FOLGAS_DA_POSICAO.parede) return null
  const ate = r.dCentro >= 0 ? w.meia - r.dMin : w.meia + r.dMax
  if (r.dMin >= -EPS) return { entra: w.meia - r.dMin, cruza: false, ate, r }
  if (r.dMax <= EPS) return { entra: w.meia + r.dMax, cruza: false, ate, r }
  // O eixo passa pela peça: até a meia largura, ela só entra no corpo; mais fundo que isso, atravessa a parede.
  const lado = Math.min(-r.dMin, r.dMax)
  return { entra: w.meia + lado, cruza: lado > w.meia, ate, r }
}

/** O menor deslocamento, pelos eixos das duas peças, que separa `a` de `b` (SAT), longe do centro de `b`. */
function separar(a: readonly RegionPoint[], b: readonly RegionPoint[], ca: RegionPoint, cb: RegionPoint): { sobre: number; dx: number; dy: number } {
  let menor = Number.POSITIVE_INFINITY
  let eixo = { x: 0, y: 0 }
  for (const pol of [a, b]) {
    for (let i = 0; i < 2; i += 1) {
      const p = pol[i]
      const q = pol[i + 1]
      const L = Math.hypot(q.x - p.x, q.y - p.y)
      if (L < 1e-9) continue
      const n = { x: -(q.y - p.y) / L, y: (q.x - p.x) / L }
      const pa = a.map((c) => c.x * n.x + c.y * n.y)
      const pb = b.map((c) => c.x * n.x + c.y * n.y)
      const sobre = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb))
      if (sobre <= 0) return { sobre: 0, dx: 0, dy: 0 }
      if (sobre < menor) {
        menor = sobre
        eixo = n
      }
    }
  }
  const sinal = (ca.x - cb.x) * eixo.x + (ca.y - cb.y) * eixo.y >= 0 ? 1 : -1
  return { sobre: menor, dx: eixo.x * sinal * menor, dy: eixo.y * sinal * menor }
}

/** O ajuste só vale até `AJUSTE_MAXIMO_CASAS`; maior, a peça é recusada. */
function comAjuste(motivo: MotivoDaPosicao, ajuste: { dx: number; dy: number }, lado: number): PosicaoConferida {
  return Math.hypot(ajuste.dx, ajuste.dy) <= AJUSTE_MAXIMO_CASAS * lado ? { ok: false, motivo, ajuste } : { ok: false, motivo }
}

/**
 * A peça pode ficar aqui? Confere, nesta ordem: fora da sala, atravessando parede, no corpo da parede, no arco de uma
 * porta (o quadrado da folha dos dois lados, regra 2) e sobre outra peça. O primeiro problema achado é o que volta.
 */
export function posicaoValida(peca: RetanguloGirado, cx: ContextoDaPosicao): PosicaoConferida {
  const cantos = cantosDoRetangulo(peca)
  const centro = { x: peca.x, y: peca.y }
  if (cx.sala !== undefined && cx.sala.length >= 3 && quantoVaza(cantos, cx.sala) > FOLGAS_DA_POSICAO.fora) return { ok: false, motivo: 'fora' }
  let pior: ContraAParede | null = null
  for (const w of cx.paredes) {
    const c = contraAParede(cantos, centro, w)
    if (c === null || c.entra <= FOLGAS_DA_POSICAO.parede) continue
    if (pior === null || (c.cruza && !pior.cruza) || (c.cruza === pior.cruza && c.entra > pior.entra)) pior = c
  }
  if (pior !== null) return comAjuste(pior.cruza ? 'cruza' : 'parede', pelaNormal(pior.r, pior.ate + MARGEM_DO_AJUSTE), cx.lado)
  for (const porta of cx.portas) {
    const r = contraOSegmento(cantos, centro, porta)
    if (r === null) continue
    const folha = Math.min(r.comprimento, cx.lado)
    const aoLongo = Math.min(r.sMax, r.comprimento) - Math.max(r.sMin, 0)
    const fundo = Math.min(r.dMax, folha) - Math.max(r.dMin, -folha)
    if (aoLongo <= FOLGAS_DA_POSICAO.porta || fundo <= FOLGAS_DA_POSICAO.porta) continue
    // Sai pelo menor caminho: para longe da porta pela normal, ou de lado, além da ponta do traço.
    const pelaFrente = r.dCentro >= 0 ? folha - r.dMin : r.dMax + folha
    const peloComeco = r.sMax
    const peloFim = r.comprimento - r.sMin
    const menor = Math.min(pelaFrente, peloComeco, peloFim) + MARGEM_DO_AJUSTE
    const ajuste =
      pelaFrente <= Math.min(peloComeco, peloFim)
        ? pelaNormal(r, menor)
        : peloComeco <= peloFim
          ? { dx: -r.ux * menor, dy: -r.uy * menor }
          : { dx: r.ux * menor, dy: r.uy * menor }
    return comAjuste('porta', ajuste, cx.lado)
  }
  for (const outra of cx.outras) {
    const raio = Math.hypot(peca.largura, peca.altura) / 2 + Math.hypot(outra.largura, outra.altura) / 2
    if (Math.abs(outra.x - peca.x) > raio || Math.abs(outra.y - peca.y) > raio) continue
    const s = separar(cantos, cantosDoRetangulo(outra), centro, { x: outra.x, y: outra.y })
    if (s.sobre <= FOLGAS_DA_POSICAO.sobre) continue
    const k = (s.sobre + MARGEM_DO_AJUSTE) / s.sobre
    return comAjuste('sobre', { dx: s.dx * k, dy: s.dy * k }, cx.lado)
  }
  return { ok: true }
}

/** Tentativas de ajuste antes de recusar: cada ajuste pode levar a peça a outro problema. */
export const TENTATIVAS_DO_AJUSTE = 4

/**
 * A peça no primeiro lugar bom perto de onde está: confere, aplica o ajuste e confere de novo, até
 * `TENTATIVAS_DO_AJUSTE` vezes. `null` = não há lugar bom perto (quem chama recusa a peça).
 */
export function noLugarValido(peca: RetanguloGirado, cx: ContextoDaPosicao): RetanguloGirado | null {
  let atual = peca
  for (let k = 0; k <= TENTATIVAS_DO_AJUSTE; k += 1) {
    const c = posicaoValida(atual, cx)
    if (c.ok) return atual
    if (c.ajuste === undefined || k === TENTATIVAS_DO_AJUSTE) return null
    atual = { ...atual, x: atual.x + c.ajuste.dx, y: atual.y + c.ajuste.dy }
    // Somados, os ajustes também não passam de 1 casa: longe disso já é outro lugar.
    if (Math.hypot(atual.x - peca.x, atual.y - peca.y) > AJUSTE_MAXIMO_CASAS * cx.lado) return null
  }
  return null
}
