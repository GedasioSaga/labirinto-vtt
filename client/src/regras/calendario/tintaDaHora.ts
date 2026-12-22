/**
 * A TINTA DA HORA (22/12/2026, item 44): a cor do céu entre o dia (sem tinta), a tarde e a noite DA CENA, pelos pesos da hora.
 * Pura e sem importar `lib/periodo.ts`: é ele quem chama, com as tintas que a cena guarda.
 */
import type { Periodo } from '../../types/map'
import type { CeuDaHora } from './tipos'

interface Tinta {
  cor: string
  forca: number
}

/** Quanto a lua cheia, com o "Claro da lua" inteiro, tira da força da noite. */
export const CLARO_DA_LUA_NA_NOITE = 0.35

const canais = (cor: string): readonly number[] => [1, 3, 5].map((em) => Number.parseInt(cor.slice(em, em + 2), 16))

/**
 * A cor e a força que dão, no mapa, a mesma conta que pintar cada período no peso dele: as forças somam, e a cor é a média
 * delas pela força. `luz` = quanto da luz das tochas entra em cada período.
 */
export function misturarPelaHora(ceu: CeuDaHora, tintas: Readonly<Record<'tarde' | 'noite', Tinta>>, luz: Readonly<Record<Periodo, number>>): Tinta & { fatorDaLuz: number } {
  const { pesos } = ceu
  const tarde = pesos.tarde * tintas.tarde.forca
  const noite = pesos.noite * tintas.noite.forca * (1 - CLARO_DA_LUA_NA_NOITE * ceu.lua)
  const forca = tarde + noite
  const fatorDaLuz = pesos.dia * luz.dia + pesos.tarde * luz.tarde + pesos.noite * luz.noite
  if (forca <= 0) return { cor: '#ffffff', forca: 0, fatorDaLuz }
  const daTarde = canais(tintas.tarde.cor)
  const daNoite = canais(tintas.noite.cor)
  const cor = daTarde.map((canal, i) => Math.round((canal * tarde + daNoite[i] * noite) / forca).toString(16).padStart(2, '0'))
  // A soma de dois números da tela passa de 1 por um fio de ponto flutuante, e o jogador recusaria a tela inteira.
  return { cor: `#${cor.join('')}`, forca: Math.min(1, forca), fatorDaLuz: Math.min(1, fatorDaLuz) }
}
