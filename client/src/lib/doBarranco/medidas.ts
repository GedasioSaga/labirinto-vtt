import type { AlturaDoBarranco, RiscoDeBarranco } from '../../types/map'

/**
 * As medidas do barranco (as do protótipo), os modos da ferramenta e a chave
 * do quadrado alto. Saiu de `lib/barranco.ts` na Fase 3 do plano, sem mudar
 * comportamento.
 */

// ---------------------------------------------------------------------------
// Medidas (as do protótipo, num quadrado de 32 px; o app escala pela grade)

/** O quadrado do protótipo, em px: as medidas abaixo são nele. */
export const QUADRADO_DO_PROTOTIPO = 32
/** Espessura da parede a 100%, em px do protótipo. */
export const ESPESSURA_DO_PROTOTIPO: Readonly<Record<AlturaDoBarranco, number>> = { baixo: 10, medio: 16, alto: 24 }
export const ALTURAS_DO_BARRANCO: readonly AlturaDoBarranco[] = ['baixo', 'medio', 'alto']
/** No máximo 3 degraus acima do chão (decisão 5 de 28/10). */
export const NIVEL_MAXIMO = 3
/** A rampa abre 2 quadrados ao longo do barranco. */
export const RAMPA_EM_QUADRADOS = 2
/** Virar pela alça: a parede recolhe e cresce do outro lado neste tempo. */
export const VIRAR_MS = 220
/** Os três modos da ferramenta (teclas 1, 2 e 3 com a ferramenta aberta). */
export type ModoDoBarranco = 'risco' | 'area' | 'rampa'
/** O que o próximo traço da área faz (Alt troca Subir por Descer). */
export type AreaDoBarranco = 'subir' | 'descer'
/** Raio do pincel da área, em quadrados. */
export type PincelDaArea = 'fino' | 'medio' | 'largo'
export const RAIO_DO_PINCEL_DA_AREA: Readonly<Record<PincelDaArea, number>> = { fino: 0.55, medio: 1.3, largo: 2.3 }
/** Comprimento em que a ponta do risco afina até sumir, em px do protótipo. */
export const ROLO_DA_PONTA = 44
/** Risco mais curto que isto (px do protótipo) é um clique, não um risco. */
export const RISCO_MINIMO = 30
/**
 * Quanto da parede aparece pela direção para onde ela olha: o mapa é visto de
 * cima e um pouco do sul. A virada para o sul aparece inteira; a do norte e as
 * dos lados ficam com 36% da espessura.
 */
export const VISTA_MIN = 0.36

/** px de mundo por px do protótipo, pela grade do mapa. */
export function escalaDoBarranco(grid: number): number {
  return grid > 0 ? grid / QUADRADO_DO_PROTOTIPO : 2
}

/** A altura de um risco (ausente = Médio). */
export function alturaDoRisco(risco: Pick<RiscoDeBarranco, 'altura'>): AlturaDoBarranco {
  return risco.altura ?? 'medio'
}

export function chaveDoQuadrado(x: number, y: number, piso: number): string {
  return `${x},${y},${piso}`
}
