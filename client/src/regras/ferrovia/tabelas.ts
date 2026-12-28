/** As medidas da ferrovia, em casas: as mesmas na conta, no desenho e no painel (28/12/2026). Pura. */
import type { TipoDoTrilho } from '../../types/mapa/ferrovia'

/** A ordem vai no fio (`blocoDeTrilhos.ts`): tipo novo entra no fim. */
export const TIPOS_DE_TRILHO: readonly TipoDoTrilho[] = ['carga', 'metro', 'mina']

/** Entre os dois aços. */
export const BITOLA = { minima: 0.5, maxima: 2, passo: 0.1 } as const
/** A de cada tipo ao nascer. Carga: 1,4 é a do vagão gordo de 3 casas aprovado no protótipo. */
export const BITOLA_DE_FABRICA: Readonly<Record<TipoDoTrilho, number>> = { carga: 1.4, metro: 1.1, mina: 0.6 }

export const LARGURA_DO_ACO = 0.17
/** O quanto o leito e o dormente passam dos aços, somando os dois lados. */
const FOLGA_DO_LEITO = 1.5
const FOLGA_DO_DORMENTE = 0.72
export const LARGURA_DO_DORMENTE = 0.24
export const ENTRE_DORMENTES = 0.5

export const larguraDoLeito = (bitola: number): number => bitola + FOLGA_DO_LEITO
export const comprimentoDoDormente = (bitola: number): number => bitola + FOLGA_DO_DORMENTE

/** Tetos do arquivo: a cena abre mesmo com um arquivo torto ou enorme. */
export const TETO_DE_LINHAS = 300
export const TETO_DE_PONTOS = 2000
export const TETO_DE_PONTOS_NO_MAPA = 20_000

/** A bitola que a régua do painel consegue mostrar. */
export function bitolaValida(v: number): number {
  return Math.min(BITOLA.maxima, Math.max(BITOLA.minima, Math.round(v * 100) / 100))
}
