/**
 * A ALTURA DE CADA COISA, em casas (22/12/2026, item 3): é ela que estica a sombra. O campo da peça (`alturaDaSombra`)
 * vence; 0 = sem sombra. Pura. A tabela por tipo de móvel é da frente A1; até lá, tudo tem uma casa.
 */
import type { Carimbo, Prop, Token, Wall } from '../../types/map'
import { alturaDaFicha } from '../movimento/altura'

const ALTURA_COMUM = 1
const ALTURA_DA_PAREDE = 1.8

export function alturaDoObjeto(prop: Pick<Prop, 'mobilia' | 'alturaDaSombra'>): number {
  return prop.alturaDaSombra ?? ALTURA_COMUM
}

export function alturaDoCarimbo(carimbo: Pick<Carimbo, 'tipo' | 'tamanho' | 'alturaDaSombra'>, _grid: number): number {
  return carimbo.alturaDaSombra ?? ALTURA_COMUM
}

export function alturaDaParede(wall: Pick<Wall, 'thickness' | 'alturaDaSombra'>): number {
  return wall.alturaDaSombra ?? ALTURA_DA_PAREDE
}

/** Quanto a ficha está acima do chão, em casas: a sombra dela se afasta do pé. A conta é a da regra do movimento. */
export function elevacaoDaFicha(token: Pick<Token, 'movimento'>): number {
  return alturaDaFicha(token)
}
