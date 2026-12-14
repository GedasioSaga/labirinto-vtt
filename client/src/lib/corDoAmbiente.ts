/**
 * A COR DA NÉVOA E DO GÁS (0.6.41): o mestre tinge a neblina, a fumaça e a
 * zona de perigo. Sem cor = a de sempre (a bruma do período, a fumaça escura,
 * a cor do perigo): mapa de antes abre igual. A cor só tinge; a opacidade
 * máxima e o que o jogador recebe não mudam.
 */

const COR_HEX = /^#[0-9a-f]{6}$/i

export interface CorProntaDoAmbiente {
  nome: string
  cor: string
}

/** As seis cores prontas do painel. */
export const CORES_DO_AMBIENTE: readonly CorProntaDoAmbiente[] = [
  { nome: 'Branca', cor: '#e6eaee' },
  { nome: 'Roxa', cor: '#8a4fc4' },
  { nome: 'Rosa', cor: '#c98fa8' },
  { nome: 'Verde', cor: '#6fa452' },
  { nome: 'Cinza-escura', cor: '#4a4650' },
  { nome: 'Âmbar', cor: '#d0913f' },
]

/** A cor do arquivo (ou da rede) em minúsculas; o que não é `#rrggbb` sai (vale a de sempre). */
export function lerCorDoAmbiente(valor: unknown): string | undefined {
  return typeof valor === 'string' && COR_HEX.test(valor) ? valor.toLowerCase() : undefined
}

/** `{ cor }` só quando há cor: o campo ausente não entra no mapa. */
export function comCorOuNada(valor: unknown): { cor?: string } {
  const cor = lerCorDoAmbiente(valor)
  return cor === undefined ? {} : { cor }
}

/** A cor como número (0xrrggbb), o formato do Pixi. */
export function numeroDaCor(cor: string): number {
  return Number.parseInt(cor.slice(1), 16)
}

/** Vermelho, verde e azul de 0 a 1, o formato do shader. */
export function fracoesDaCor(cor: string): [number, number, number] {
  const n = numeroDaCor(cor)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
