import type { TomDoRecurso } from '../../lib/sistemaDeRpg'
import { mesmaVida, type VidaDaFicha } from '../../lib/vidaDaFicha'
import type { Token } from '../../types/map'
import type { MolduraNaTela } from '../../types/mapa/visualDasFichas'
import type { PinturaDoCorpo } from './corpoDoVeiculo'

/** A segunda barra de uma ficha: os números e o tom (22/12/2026, item 34). */
export interface SegundaDaFicha {
  readonly vida: VidaDaFicha
  readonly tom: TomDoRecurso
}

/** O que a ficha veste além da foto, já resolvido por quem chama: o mestre lê da cena, o jogador do que o recorte trouxe. */
export interface AparenciaDasFichas {
  /** `null` = o aro liso de sempre. */
  readonly moldura: (token: Token) => MolduraNaTela | null
  readonly segundas: ReadonlyMap<string, SegundaDaFicha>
  /** Como a arte do veículo com corpo sai nesta tela (`corpoDoVeiculo.ts`); ausente = resolução 1 e a vista de cima. */
  readonly corpo?: Pick<PinturaDoCorpo, 'resolucao' | 'vistaDosMoveis' | 'imagem'>
}

export const SEM_APARENCIA: AparenciaDasFichas = { moldura: () => null, segundas: new Map() }

/** Comparada por valor: o mapa das segundas é refeito a cada desenho. */
export function mesmaSegunda(a: SegundaDaFicha | null, b: SegundaDaFicha | null): boolean {
  return a === b || (a !== null && b !== null && a.tom === b.tom && mesmaVida(a.vida, b.vida))
}
