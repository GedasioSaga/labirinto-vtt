import type { Prop } from '../types/map'
import type { Ponto } from './canhao'

/**
 * ONDE FICA A BOCA DE CADA CANHÃO DO CATÁLOGO (25/12/2026). Medido no desenho de cada um, no tamanho com que ele nasce,
 * em casas a partir do meio da peça; a peça esticada estica junto. A folha de contato é
 * `docs/design/goal-22-12/provas/canhao-bocas.jpg`.
 *
 * São dois pontos. A `origem` (`bocaDoCanhao`) é o chão embaixo da boca: dali saem o alcance, a mira e a faixa, em
 * qualquer vista. A `boca` (`bocaNoDesenho`) é a ponta do cano no desenho: dali saem o clarão e a bala. De cima os dois
 * são o mesmo; na vista 3/4 o cano sobe na tela.
 */
interface BocaNoDesenho {
  /** Do meio até a boca, ao comprido da peça. */
  readonly ao: number
  /** De través; 0 = no eixo da peça. */
  readonly de?: number
  /** Quanto a boca sobe na tela na vista 3/4. Ausente = a peça não tem 3/4 própria. */
  readonly alto?: number
  /** Na vista 3/4, quanto resta da distância quando o canhão aponta para cima ou para baixo (o domo achata). */
  readonly fundo?: number
  /** Para onde o cano aponta no desenho, em graus, quando não é ao comprido da peça. */
  readonly aponta?: number
  /** O tamanho com que a peça nasce. */
  readonly largura: number
  readonly altura: number
}

const NO_DESENHO: Readonly<Record<string, BocaNoDesenho | undefined>> = {
  canhaoDeMuralha: { ao: 1.45, alto: 0.85, largura: 3, altura: 1.5 },
  // Dois canos: o meio entre eles.
  canhaoGiratorioDuplo: { ao: 1.9, alto: 0.5, largura: 4, altura: 2 },
  canhaoDeBarragem: { ao: 2.85, alto: 0.7, largura: 6, altura: 3 },
  // A casamata: a boca é a do cano que sai da fresta.
  casamata: { ao: 2.16, alto: 0.55, largura: 4.4, altura: 3.4 },
  canhaoLongo: { ao: 3.9, alto: 2.35, largura: 8, altura: 1 },
  canhaoDeCasamata: { ao: 2.4, alto: 0.95, largura: 5, altura: 2 },
  canhao: { ao: 0.9, largura: 2, altura: 1 },
  torreaoComCanhao: { ao: 2.45, alto: 2.65, largura: 5, altura: 5 },
  // Dois canos: o meio entre eles.
  torretaEmDomo: { ao: 1.45, alto: 0.5, largura: 3, altura: 3 },
  // Não tem cano à mostra: a bala sai da beira do domo.
  cupulaBlindada: { ao: 2.9, alto: 0.65, fundo: 0.81, largura: 6, altura: 6 },
  canhaoColossal: { ao: 5.7, largura: 12, altura: 4 },
  // O cano é pintado na diagonal: a boca fica no alto, à esquerda, e é para lá que ele aponta.
  canhaoColossalDeFrente: { ao: -3.7, de: -3.6, aponta: -135, largura: 12, altura: 12 },
  morteiroDeCerco: { ao: 0.42, alto: 1.5, largura: 2, altura: 2 },
  // Os canos têm comprimentos diferentes: o meio da escadinha.
  canhaoOrgao: { ao: 0.75, alto: 0.55, largura: 2, altura: 1.5 },
  canhaoAntiaereo: { ao: 0.9, alto: 1.9, largura: 2, altura: 2 },
  canhaoDeJato: { ao: 1.43, alto: 0.7, largura: 3, altura: 1.5 },
}
/** O objeto que não é canhão do catálogo: a boca a esta fração da meia largura. */
const NA_MEIA_LARGURA = 0.95

type Peca = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia'>
const doDesenho = (mobilia: string | undefined) => (mobilia === undefined || !Object.hasOwn(NO_DESENHO, mobilia) ? undefined : NO_DESENHO[mobilia])
const rad = (graus: number) => (graus * Math.PI) / 180
const girado = (p: Ponto, graus: number): Ponto => {
  const c = Math.cos(rad(graus))
  const s = Math.sin(rad(graus))
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

/** Para onde a boca olha, em radianos (tela: x para a direita, y para baixo). A arte tem a boca para a direita no giro 0. */
export function frenteDaPeca(p: Pick<Prop, 'rotation' | 'mobilia'>): number {
  return rad((p.rotation ?? 0) + (doDesenho(p.mobilia)?.aponta ?? 0))
}

/** De onde a bala sai, no chão, em px do mundo: a conta do alcance, da mira e da luz. */
export function bocaDoCanhao(p: Peca): Ponto {
  const d = doDesenho(p.mobilia)
  const naPeca = d === undefined ? { x: (p.width / 2) * NA_MEIA_LARGURA, y: 0 } : { x: (d.ao / d.largura) * p.width, y: ((d.de ?? 0) / d.altura) * p.height }
  const aqui = girado(naPeca, p.rotation ?? 0)
  return { x: p.x + aqui.x, y: p.y + aqui.y }
}

/** A culatra, no chão: onde o eixo do cano sai pela beira de trás da peça, `paraDentro` px antes dela. */
export function culatraDoCanhao(p: Peca, paraDentro: number): Ponto {
  const cano = rad(doDesenho(p.mobilia)?.aponta ?? 0)
  const ateABeira = Math.min(p.width / 2 / Math.abs(Math.cos(cano)), p.height / 2 / Math.abs(Math.sin(cano)))
  const longe = Math.max(ateABeira - paraDentro, 0)
  const aqui = girado({ x: -Math.cos(cano) * longe, y: -Math.sin(cano) * longe }, p.rotation ?? 0)
  return { x: p.x + aqui.x, y: p.y + aqui.y }
}

/** A ponta do cano no desenho, em px do mundo. A imagem é pintada por quarto de volta e a tela gira só o resto. */
export function bocaNoDesenho(p: Peca, tresQuartos: boolean): Ponto {
  const d = doDesenho(p.mobilia)
  if (!tresQuartos || d?.alto === undefined) return bocaDoCanhao(p)
  const giro = p.rotation ?? 0
  const quarto = Math.round(giro / 90) * 90
  const noChao = girado({ x: (d.ao / d.largura) * p.width, y: 0 }, quarto)
  const sobe = d.alto * Math.min(p.width / d.largura, p.height / d.altura)
  const aqui = girado({ x: noChao.x, y: noChao.y * (d.fundo ?? 1) - sobe }, giro - quarto)
  return { x: p.x + aqui.x, y: p.y + aqui.y }
}
