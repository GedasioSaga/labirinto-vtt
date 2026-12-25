/**
 * A ALTURA DE CADA COISA, em casas (22/12/2026, item 3): é ela que estica a sombra. O campo da peça (`alturaDaSombra`)
 * vence; 0 = sem sombra. Pura. A tabela por tipo de móvel é do item 3; até lá, todo objeto tem uma casa.
 */
import type { Carimbo, Prop, Token, Wall } from '../../types/map'
import { alturaDaSombraDoTipo } from '../../lib/mobilia/moveisDeImagem'
import { carimboDeCima } from '../carimbosDeCima'
import { alturaDaFicha } from '../movimento/altura'

const ALTURA_COMUM = 1
const ALTURA_DA_PAREDE = 1.8

export function alturaDoObjeto(prop: Pick<Prop, 'mobilia' | 'alturaDaSombra'>): number {
  return prop.alturaDaSombra ?? alturaDaSombraDoTipo(prop.mobilia) ?? ALTURA_COMUM
}

/** O visto de cima tem a altura na tabela dele, para o tamanho natural: a árvore encolhida pelo mestre encolhe inteira. */
export function alturaDoCarimbo(carimbo: Pick<Carimbo, 'tipo' | 'tamanho' | 'alturaDaSombra'>, grid: number): number {
  if (carimbo.alturaDaSombra !== undefined) return carimbo.alturaDaSombra
  const deCima = carimboDeCima(carimbo.tipo)
  return deCima === undefined ? ALTURA_COMUM : (deCima.altura * carimbo.tamanho) / (deCima.casas * grid)
}

export function alturaDaParede(wall: Pick<Wall, 'thickness' | 'alturaDaSombra'>): number {
  return wall.alturaDaSombra ?? ALTURA_DA_PAREDE
}

/** O telhado pousa na parede mais alta da casa; sem parede nenhuma (a tenda, ou a casa que a jogadora só vê de fora), numa comum. */
export function alturaDoTelhado(paredes: readonly Pick<Wall, 'thickness' | 'alturaDaSombra'>[]): number {
  return paredes.length === 0 ? ALTURA_DA_PAREDE : Math.max(...paredes.map(alturaDaParede))
}

/** Quanto a ficha está acima do chão, em casas: a sombra dela se afasta do pé. A conta é a da regra do movimento. */
export function elevacaoDaFicha(token: Pick<Token, 'movimento'>): number {
  return alturaDaFicha(token)
}
