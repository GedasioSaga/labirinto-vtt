/** A ALTURA da ficha e do que barra o passo dela, em casas (22/12/2026, item 22). Pura. NEUTRA até a frente F1 encher. */
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import type { Carimbo, Prop, Token } from '../../types/map'

const ALTURA_DA_CONSTRUCAO = 3
const ALTURA_COMUM = 1

/** Casas acima do chão; 0 = no chão. A fonte única: a sombra (frente A1) também pergunta aqui. */
export function alturaDaFicha(_ficha: Pick<Token, 'movimento'>): number {
  return 0
}

/** O campo da peça, senão a construção passa de três casas e o resto tem uma. */
export function alturaDoObjetoQueBarra(prop: Pick<Prop, 'mobilia' | 'alturaDaSombra'>): number {
  return prop.alturaDaSombra ?? (ehConstrucao(prop.mobilia) ? ALTURA_DA_CONSTRUCAO : ALTURA_COMUM)
}

export function alturaDoCarimboQueBarra(carimbo: Pick<Carimbo, 'alturaDaSombra'>, _grid: number): number {
  return carimbo.alturaDaSombra ?? ALTURA_COMUM
}

/** Duas fichas com menos de 1 casa de diferença de altura disputam a mesma casa. */
export function disputamACasa(_a: Pick<Token, 'movimento'>, _b: Pick<Token, 'movimento'>): boolean {
  return true
}
