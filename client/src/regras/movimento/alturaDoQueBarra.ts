/**
 * O QUE BARRA E A FICHA QUE PASSA POR CIMA (22/12/2026, item 22): a altura do móvel e do carimbo contra a da ficha, em
 * casas. Pura. A altura é a que estica a sombra (`regras/sombra/alturas.ts`), menos a dos móveis altos: a sombra ainda os
 * desenha com 1 casa, e quem barra a passagem é a tabela de `moveisAltos.ts`. Fica fora de `altura.ts` porque a sombra lê a
 * altura da ficha de lá: os dois juntos fechavam um ciclo de import.
 */
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import type { Carimbo, Prop, Token } from '../../types/map'
import { alturaDoCarimbo, alturaDoObjeto } from '../sombra/alturas'
import { alturaDaFicha } from './altura'
import { jeitoDe } from './jeito'
import { alturaDoMovelAlto } from './moveisAltos'

/** Prédio, torre e poço passam da altura de um móvel, mesmo sem número próprio. */
const ALTURA_DA_CONSTRUCAO = 3
/** Quem escala sobe no que tem até uma casa de altura. */
const ALTURA_QUE_SE_ESCALA = 1

/** A altura escolhida pelo mestre, ou a do tipo. `alturaDaSombra: 0` só tira a sombra: o móvel não vira tapete. */
export function alturaDoObjetoQueBarra(prop: Pick<Prop, 'mobilia' | 'alturaDaSombra'>): number {
  if (prop.alturaDaSombra !== undefined && prop.alturaDaSombra > 0) return prop.alturaDaSombra
  const doTipo = alturaDoMovelAlto(prop.mobilia) ?? alturaDoObjeto({ mobilia: prop.mobilia })
  return ehConstrucao(prop.mobilia) ? Math.max(ALTURA_DA_CONSTRUCAO, doTipo) : doTipo
}

export function alturaDoCarimboQueBarra(carimbo: Pick<Carimbo, 'tipo' | 'tamanho' | 'alturaDaSombra'>, grid: number): number {
  if (carimbo.alturaDaSombra !== undefined && carimbo.alturaDaSombra > 0) return carimbo.alturaDaSombra
  return alturaDoCarimbo({ tipo: carimbo.tipo, tamanho: carimbo.tamanho }, grid)
}

/** Até que altura esta ficha passa por cima do que barra; 0 = não passa por nada, como sempre foi. */
export function alturaQueElaPassa(ficha: Pick<Token, 'movimento'>): number {
  const altura = alturaDaFicha(ficha)
  return jeitoDe(ficha) === 'escalar' ? Math.max(ALTURA_QUE_SE_ESCALA, altura) : altura
}
