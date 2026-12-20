import type { RegionPoint, Wall } from '../../types/map'
import { ehMovelDeCimaDaMesa } from '../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { meiaDoCorpo } from '../posicaoValida'
import type { QuantidadeDoInterior } from './arranjo'
import type { PecaPosta } from './colocacao'
import { BIT_DO_LADO, cantosDoObjeto, doMundoAoQuadro, LADOS, vizinha, type GradeDaSala } from './gradeDaSala'
import { tocaACaixa } from './paredeTorta'
import { ehRenteAoPiso } from './rentesAoPiso'
import { GRADE_DE_PROVA, type PortaDeProva } from './salasDeProva.fixture'

/*
 * AS CONTAS NO MUNDO DOS ACEITES DE ARRUMAÇÃO (20/12/2026, a arrumação do quarto): a geometria que o aceite da sala
 * de estar (`arrumacaoSala.test.ts`) escreveu e o do quarto (`arrumacaoQuarto.test.ts`) usa, em casas, com a pegada
 * de verdade de cada peça (o retângulo girado), não o bloco de casas. Só para teste.
 */

/** Folga das contas, em casas (o arredondamento do puxão até a face). */
export const EPS = 0.02

export type Poligono = readonly RegionPoint[]
export interface Ponto {
  readonly x: number
  readonly y: number
}

/** Os cantos da peça em casas, no mundo. */
export function cantos(p: PecaPosta): Poligono {
  const a = (p.giro * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const [hw, hh] = [p.largura / 2 / GRADE_DE_PROVA, p.altura / 2 / GRADE_DE_PROVA]
  const [cx, cy] = [p.x / GRADE_DE_PROVA, p.y / GRADE_DE_PROVA]
  return [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([dx, dy]) => ({ x: cx + dx * c - dy * s, y: cy + dx * s + dy * c }))
}

/** Os dois polígonos convexos não se tocam (um eixo os separa, com 0,001 casa de tolerância). */
export function separa(a: Poligono, b: Poligono): boolean {
  for (const pol of [a, b]) {
    for (let i = 0; i < pol.length; i += 1) {
      const p = pol[i]
      const q = pol[(i + 1) % pol.length]
      const n = { x: q.y - p.y, y: p.x - q.x }
      const proj = (r: Poligono): [number, number] => {
        const v = r.map((t) => t.x * n.x + t.y * n.y)
        return [Math.min(...v), Math.max(...v)]
      }
      const [a1, a2] = proj(a)
      const [b1, b2] = proj(b)
      if (a2 <= b1 + 1e-3 || b2 <= a1 + 1e-3) return true
    }
  }
  return false
}

export function pontoASegmento(p: Ponto, a: Ponto, b: Ponto): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** A distância entre dois polígonos convexos, em casas (sobrepostos = -1). */
export function distancia(a: Poligono, b: Poligono): number {
  if (!separa(a, b)) return -1
  let d = Number.POSITIVE_INFINITY
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    for (const p of x) for (let i = 0; i < y.length; i += 1) d = Math.min(d, pontoASegmento(p, y[i], y[(i + 1) % y.length]))
  return d
}

/** A distância do ponto (casas) à face da parede mais perto, em casas (as paredes sem porta). */
export function ateAFace(p: Ponto, paredes: readonly Wall[]): number {
  let d = Number.POSITIVE_INFINITY
  for (const w of paredes) {
    if (w.door !== null) continue
    const meia = meiaDoCorpo(w, GRADE_DE_PROVA) / GRADE_DE_PROVA
    d = Math.min(d, pontoASegmento(p, { x: w.x1 / GRADE_DE_PROVA, y: w.y1 / GRADE_DE_PROVA }, { x: w.x2 / GRADE_DE_PROVA, y: w.y2 / GRADE_DE_PROVA }) - meia)
  }
  return d
}

/** A direção, no mundo, das costas do desenho (o lado `norte` sem giro). */
export function costasDoDesenho(p: PecaPosta): Ponto {
  const a = (p.giro * Math.PI) / 180
  return { x: Math.sin(a), y: -Math.cos(a) }
}

/** O meio do lado das costas (dir = costas) ou da frente (dir = -costas), em casas. */
export function meioDoLado(p: PecaPosta, dir: Ponto): Ponto {
  const fundo = p.altura / GRADE_DE_PROVA / 2
  return { x: p.x / GRADE_DE_PROVA + dir.x * fundo, y: p.y / GRADE_DE_PROVA + dir.y * fundo }
}

/**
 * Uma faixa retangular, em casas: `ao` corre de `de` a `ate` ao longo de `eixo` a partir de `origem`, e `fora` de `a`
 * a `b` ao longo de `normal`.
 */
export function faixa(origem: Ponto, eixo: Ponto, de: number, ate: number, normal: Ponto, a: number, b: number): Poligono {
  const p = (ao: number, fora: number): Ponto => ({ x: origem.x + eixo.x * ao + normal.x * fora, y: origem.y + eixo.y * ao + normal.y * fora })
  return [p(de, a), p(ate, a), p(ate, b), p(de, b)]
}

/** O retângulo de `fundo` casas colado ao lado `dir` da peça (sem giro relativo), com a largura dela. */
export function faixaAtras(p: PecaPosta, dir: Ponto, fundo = 1): Poligono {
  const meio = meioDoLado(p, dir)
  const meiaLargura = p.largura / GRADE_DE_PROVA / 2 - EPS
  return faixa(meio, { x: -dir.y, y: dir.x }, -meiaLargura, meiaLargura, dir, EPS, fundo - EPS)
}

export const ehMesa = (p: PecaPosta): boolean => usoDoObjeto(p.tipo)?.papel === 'mesa'
export const ehAssento = (p: PecaPosta): boolean => usoDoObjeto(p.tipo)?.papel === 'assento'
/** A peça barra o passo: não é rente ao piso (o de chão e a soleira da lareira, `rentesAoPiso.ts`) nem de cima da mesa. */
export const barra = (p: PecaPosta): boolean => !ehRenteAoPiso(p.tipo) && !ehMovelDeCimaDaMesa(p.tipo)
export const area = (p: PecaPosta): number => (p.largura / GRADE_DE_PROVA) * (p.altura / GRADE_DE_PROVA)

/** As frentes do assento, no mundo: a do `sul` do desenho e, no banco sem encosto, a outra. */
export function frentes(p: PecaPosta): Ponto[] {
  const c = costasDoDesenho(p)
  const uso = usoDoObjeto(p.tipo)
  const lados = uso?.papel === 'assento' ? uso.frente : ['sul']
  const out: Ponto[] = []
  if (lados.includes('sul')) out.push({ x: -c.x, y: -c.y })
  if (lados.includes('norte')) out.push(c)
  if (lados.includes('leste')) out.push({ x: -c.y, y: c.x })
  if (lados.includes('oeste')) out.push({ x: c.y, y: -c.x })
  return out
}

/** As casas da grade que a pegada de verdade da peça toca. */
export function casasNoMundo(g: GradeDaSala, p: PecaPosta): number[] {
  const q = cantosDoObjeto({ x: p.x, y: p.y, width: p.largura, height: p.altura, rotation: p.giro }, 1)
    .map((c) => doMundoAoQuadro(g.quadro, c))
    .map((c) => ({ x: (c.x - g.quadro.origem.x) / g.lado, y: (c.y - g.quadro.origem.y) / g.lado }))
  const xs = q.map((c) => c.x)
  const ys = q.map((c) => c.y)
  const out: number[] = []
  for (let l = Math.max(0, Math.floor(Math.min(...ys))); l <= Math.min(g.linhas - 1, Math.floor(Math.max(...ys))); l += 1)
    for (let c = Math.max(0, Math.floor(Math.min(...xs))); c <= Math.min(g.colunas - 1, Math.floor(Math.max(...xs))); c += 1) if (tocaACaixa(q, c, l, c + 1, l + 1)) out.push(l * g.colunas + c)
  return out
}

/** A passagem (S5 da sala): as portas que não chegam à primeira e as peças (fora a mesa) sem casa vizinha alcançável. */
export function contarChegada(g: GradeDaSala, pecas: readonly PecaPosta[]): { portaSemCaminho: number; semChegada: number } {
  const casas = pecas.map((p) => (barra(p) ? casasNoMundo(g, p) : []))
  const barrada = Uint8Array.from(g.ocupada)
  for (const lista of casas) for (const i of lista) barrada[i] = 1
  const portas = g.portas.filter((p) => !p.secreta).map((p) => p.ancora)
  const alcancada = new Uint8Array(g.dentro.length)
  const fila = portas.slice(0, 1).filter((i) => barrada[i] === 0)
  for (const i of fila) alcancada[i] = 1
  for (let k = 0; k < fila.length; k += 1)
    for (const lado of LADOS) {
      const j = vizinha(g, fila[k], lado)
      if (j < 0 || (g.barra[fila[k]] & BIT_DO_LADO[lado]) !== 0 || g.dentro[j] === 0 || barrada[j] === 1 || alcancada[j] === 1) continue
      alcancada[j] = 1
      fila.push(j)
    }
  const chega = (lista: readonly number[]): boolean =>
    lista.some((i) =>
      LADOS.some((lado) => {
        const j = vizinha(g, i, lado)
        return j >= 0 && (g.barra[i] & BIT_DO_LADO[lado]) === 0 && alcancada[j] === 1
      }),
    )
  let semChegada = 0
  pecas.forEach((p, k) => {
    if (barra(p) && !ehMesa(p) && !chega(casas[k])) semChegada += 1
  })
  return { portaSemCaminho: portas.filter((i) => alcancada[i] === 0).length, semChegada }
}

/** As portas da semente: a da rua num lado sorteado e, às vezes, uma segunda (como no aceite da taverna e da sala). */
export function portasDaSemente(s: number, w: number, h: number): PortaDeProva[] {
  const aresta = s % 4
  const casas = aresta % 2 === 0 ? w : h
  const portas: PortaDeProva[] = [{ aresta, casa: Math.max(0, Math.min(casas - 1, Math.floor(casas / 2) + ((s % 5) - 2))) }]
  if (s % 3 === 0) portas.push({ aresta: (aresta + 1) % 4, casa: 1 + (s % Math.max(1, (aresta % 2 === 0 ? h : w) - 2)) })
  return portas
}

const QUANTIDADES_DO_ACEITE: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']

/**
 * A quantidade dos aceites das arrumações: `QUANTIDADE_DO_ACEITE=pouca` (ou `media`, `cheia`) no ambiente; ausente ou
 * torta = a de sempre. Mede os defeitos de cada aceite na Pouca e na Muita (`quantidadeDasArrumacoes.test.ts`); as
 * catracas exatas (os LIMITES CONHECIDOS) são da Média e podem mudar nas outras.
 */
const QUANTIDADE_PEDIDA: unknown = import.meta.env.QUANTIDADE_DO_ACEITE
export const QUANTIDADE_DO_ACEITE: QuantidadeDoInterior | undefined = QUANTIDADES_DO_ACEITE.find((q) => q === QUANTIDADE_PEDIDA)
