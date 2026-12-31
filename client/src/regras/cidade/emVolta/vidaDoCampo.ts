/**
 * A VIDA DOS CAMPOS (P66): a neve, a mata fechada, o pântano e a terra seca são a grama de sempre com outra roupa. As árvores nascem na mesma
 * conta do campo (`campo.ts`), com outra vontade, e trocam de planta. Porte de `docs/design/cidades/fonte/terreno/campos.js`. Puro.
 */
import type { CampoDaCidade } from '../../../types/mapa/terrenoDaCidade'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'
import { curto, sorte, type Caixa } from '../contas'
import { ruido } from '../mar/curvas'

/** Quantas árvores a mata tem no máximo. No mapa grande elas ficam mais espaçadas, e não acabam no meio. */
const MAIS_ARVORES = 30_000
/** Das casas da grade das copas, quantas a mata mais fechada enche. */
const PARTE_CHEIA = 0.5

/** De quantas em quantas casas uma árvore pode nascer; `passo` = o do campo de sempre. */
export const passoDaMata = ([x0, y0, x1, y1]: Caixa, passo: number): number => Math.max(passo, Math.sqrt(((x1 - x0) * (y1 - y0) * PARTE_CHEIA) / MAIS_ARVORES))

/** Quanta vontade o campo tem de árvore neste ponto fora da cidade: em manchas, com clareiras. `tudo` = a da mata mais fechada. */
export function vontadeDeMata({ qual, mata, clareiras = 0 }: CampoDaCidade, x: number, y: number, semente: number, tudo: number): number {
  const mancha = ruido(x * 0.022 + (semente % 91), y * 0.022) + ruido(x * 0.07, y * 0.07 + (semente % 37)) * 0.45
  if (qual === 'mata') return mancha < clareiras * 0.9 - 0.62 ? tudo * 0.06 : tudo * (0.35 + mata * 0.65)
  return mancha > 0.42 - mata * 0.62 ? tudo * (0.25 + mata * 0.6) : tudo * 0.05 * mata
}

const daSorte = <T>(k: number, nomes: readonly T[]): T => nomes[Math.floor(k * nomes.length)]
const PINHEIROS = ['pinheiro0', 'pinheiro1', 'pinheiro2', 'pinheiro3'] as const // as const: os nomes são os das peças
const NEVADOS = ['pinheiro0Nevado', 'pinheiro1Nevado', 'pinheiro2Nevado', 'pinheiro3Nevado'] as const // as const: idem
const ARBUSTOS = ['arbusto0', 'arbusto1'] as const // as const: idem
const ACACIAS = ['acacia0', 'acacia1'] as const // as const: idem

/** A planta que cresce neste campo no lugar da de sempre: `[peça, tamanho]`, ou `null` se a de sempre fica. */
export function plantaDoCampo({ qual }: Pick<CampoDaCidade, 'qual'>, nome: string, x: number, y: number, tam: number): readonly [NomeDaPecaDoQuintal, number] | null {
  const [copa, moita] = [/^(copa|palmeira)/.test(nome), nome.startsWith('moita')]
  if (!copa && !moita) return null
  const [h, k] = [sorte(561, Math.round(x * 4), Math.round(y * 4)), sorte(562, Math.round(x * 4), Math.round(y * 4))]
  const grande = /^copa[456]/.test(nome) ? 1.35 : 1
  switch (qual) {
    case 'neve': return copa ? [daSorte(k, NEVADOS), curto(Math.min(1.25, tam * grande))] : [daSorte(k, ARBUSTOS), tam * 0.7]
    case 'mata': return copa && h < 0.3 ? [daSorte(k, PINHEIROS), curto(Math.min(1.2, tam * grande))] : null
    case 'pantano': return copa && h < 0.3 ? ['acacia2', Math.min(1.1, tam * 0.8 * grande)] : null
    case 'seca': return moita ? [daSorte(k, ARBUSTOS), tam * 0.8] : h < 0.55 ? ['acacia2', Math.min(1.1, tam * 0.78 * grande)] : [daSorte(k, ACACIAS), Math.min(1.1, tam * 0.74 * grande)]
  }
}

/** As copas e moitas de `pecas`, a partir de `de`, viram as plantas deste campo. Passar duas vezes dá no mesmo. */
export function plantasDoCampo(campo: Pick<CampoDaCidade, 'qual'>, pecas: PecaDoQuintal[], de: number): void {
  for (let i = de; i < pecas.length; i += 1) {
    const p = pecas[i]
    const troca = p.tipo === 'objeto' ? plantaDoCampo(campo, p.peca, p.x, p.y, p.tam) : null
    if (p.tipo === 'objeto' && troca !== null) pecas[i] = { ...p, peca: troca[0], tam: troca[1] }
  }
}
