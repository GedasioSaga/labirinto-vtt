/**
 * AS CORES DA VISTA DO JOGADOR, num lugar só: o fio dela (`net/vistaDoPredioNoHost.ts`), o desenho da abertura
 * (`player/vista/desenhoDaAbertura.ts`), o retrato (`player/vista/VistaDoPredioNaTela.tsx`) e a miniatura do mestre
 * (`components/vista/ContornoDaAberturaNoMapa.tsx`) leem daqui, para a miniatura do mestre ser o que ela vê.
 */
import type { Token } from '../../types/map'

/** A sala do andar de baixo sem cor própria (ou com cor torta). */
export const COR_DA_SALA_DE_BAIXO = '#5b6170'
/** A ficha sem cor própria (ou com cor torta): no "Ao vivo" e ao lado do "Você está aqui". */
export const COR_DA_FICHA_SEM_COR = '#c0503a'
/** O chão do andar de baixo, sob as salas. */
export const FUNDO_DO_ANDAR_DE_BAIXO = '#0b1424'
/** A tinta azul por cima do andar de baixo (a luz de longe). */
export const TINTA_AZUL_DE_BAIXO = 'rgb(34 70 128 / 0.42)'
/** A luz em cima das paredes do andar de baixo. */
export const PAREDE_CLARA_DE_BAIXO = 'rgb(196 204 220 / 0.85)'

const COR_HEX = /^#[0-9a-fA-F]{6}$/

/** A cor própria, se for `#rrggbb`; senão, o `padrao`. */
export function corBoa(c: string | null | undefined, padrao: string): string {
  return typeof c === 'string' && COR_HEX.test(c) ? c : padrao
}

/** A letra (a primeira do nome, maiúscula; sem nome, '?') e a cor de uma ficha desenhada na vista. */
export function letraECorDaFicha(ficha: Pick<Token, 'name' | 'color'>): { letra: string; cor: string } {
  return { letra: (ficha.name.trim()[0] ?? '?').toUpperCase(), cor: corBoa(ficha.color, COR_DA_FICHA_SEM_COR) }
}
