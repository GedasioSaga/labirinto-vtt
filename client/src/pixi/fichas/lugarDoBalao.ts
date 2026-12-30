import { MARCA_DESENHADA_CASAS } from '../gente/bonecoDaGente'

/*
 * O LUGAR DO BALÃO DA FALA (B32 e B49, 29 e 30/12/2026). A frase não tapa a marca "?" ou "!" de ninguém nem a ficha vizinha, e o
 * bico sai de quem fala: em cima da cabeça, à direita ou à esquerda, o primeiro lado livre. Puro, em px de mundo contados do
 * centro da ficha; quem desenha é `balaoDaFala.ts`, e quem junta as marcas e as fichas da cena, `falasNaCena.ts`.
 */

/** Uma caixa em px de mundo. */
export interface Caixa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** O disco de uma ficha vizinha. */
export interface Disco {
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** Para onde o papel vai. De lado, `desvio` põe o meio dele mais alto que a ponta do bico (-1), na altura dela (0) ou mais baixo (1). */
export interface PoseDoBalao {
  readonly lado: 'cima' | 'direita' | 'esquerda'
  readonly desvio: -1 | 0 | 1
}

export const EM_CIMA: PoseDoBalao = { lado: 'cima', desvio: 0 }
/** A ordem da procura. Embaixo não: ali fica o nome da ficha. */
const POSES: readonly PoseDoBalao[] = [EM_CIMA, ...(['direita', 'esquerda'] as const).flatMap((lado) => ([0, -1, 1] as const).map((desvio) => ({ lado, desvio })))]

/** O papel sem o bico, o comprimento do bico e quanto o papel desliza de lado sem o bico sair da borda reta. */
export interface MedidasDoBalao {
  readonly largura: number
  readonly altura: number
  readonly bico: number
  readonly deslize: number
}

/** O que há em volta de quem fala. */
export interface VoltaDeQuemFala {
  /** O y do que a ficha tem mais alto. */
  readonly topo: number
  readonly raio: number
  readonly marcaDela: readonly Caixa[]
  readonly marcas: readonly Caixa[]
  readonly discos: readonly Disco[]
}

/** O que a marca pinta sobre a cabeça de quem está em `ponto`. */
export function caixaDaMarca(ponto: { x: number; y: number }, casa: number): Caixa {
  const { meiaLargura, topo, pe } = MARCA_DESENHADA_CASAS
  return { x1: ponto.x - meiaLargura * casa, x2: ponto.x + meiaLargura * casa, y1: ponto.y + topo * casa, y2: ponto.y + pe * casa }
}

/**
 * O y da ponta do bico: `ponta`, ou mais acima, até o balão (`largura` por `altura`, com o meio no x 0) não tapar nenhuma das
 * `marcas`. Tudo contado do centro da ficha. Cada volta passa por cima das que tapava, e elas não voltam: acaba sempre.
 */
export function pontaLivre(ponta: number, { largura, altura }: { largura: number; altura: number }, marcas: readonly Caixa[], folga: number): number {
  let y = ponta
  for (;;) {
    const tapadas = marcas.filter((m) => m.x1 < largura / 2 && m.x2 > -largura / 2 && m.y1 < y && m.y2 > y - altura)
    if (tapadas.length === 0) return y
    y = Math.min(...tapadas.map((m) => m.y1)) - folga
  }
}

/** O papel e o bico, com a ponta do bico em `ponta`. */
function caixaDoBalao({ lado, desvio }: PoseDoBalao, ponta: { x: number; y: number }, { largura, altura, bico, deslize }: MedidasDoBalao): Caixa {
  if (lado === 'cima') return { x1: ponta.x - largura / 2, x2: ponta.x + largura / 2, y1: ponta.y - bico - altura, y2: ponta.y }
  const meio = ponta.y + desvio * deslize
  const longe = ponta.x + (lado === 'direita' ? 1 : -1) * (bico + largura)
  return { x1: Math.min(ponta.x, longe), x2: Math.max(ponta.x, longe), y1: meio - altura / 2, y2: meio + altura / 2 }
}

const tocaCaixa = (a: Caixa, b: Caixa): boolean => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1
const tocaDisco = (a: Caixa, d: Disco): boolean => Math.hypot(d.x - Math.min(a.x2, Math.max(a.x1, d.x)), d.y - Math.min(a.y2, Math.max(a.y1, d.y))) < d.raio

/**
 * Onde pôr o balão: a pose e a ponta do bico. Fica na pose em que está (`atual`) enquanto ela estiver livre, para não pular
 * enquanto se lê. Sem nenhum lado livre, em cima, acima de todas as marcas que a frase alcança.
 */
export function lugarDoBalao(atual: PoseDoBalao, medidas: MedidasDoBalao, volta: VoltaDeQuemFala, folga: number): PoseDoBalao & { x: number; y: number } {
  const { topo, raio, marcaDela, marcas, discos } = volta
  const inteiro = { largura: medidas.largura, altura: medidas.altura + medidas.bico }
  const emCima = pontaLivre(topo - folga, inteiro, marcaDela, folga)
  for (const pose of [atual, ...POSES]) {
    const ponta = pose.lado === 'cima' ? { x: 0, y: emCima } : { x: (pose.lado === 'direita' ? 1 : -1) * (raio + folga), y: 0 }
    const caixa = caixaDoBalao(pose, ponta, medidas)
    if ([...marcaDela, ...marcas].some((m) => tocaCaixa(caixa, m)) || discos.some((d) => tocaDisco(caixa, d))) continue
    return { ...pose, ...ponta }
  }
  return { ...EM_CIMA, x: 0, y: pontaLivre(topo - folga, inteiro, [...marcaDela, ...marcas], folga) }
}
