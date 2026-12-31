/** COPIAR E COLAR O ESTILO: leva a cara do pino, nunca o que está escrito nele nem o que ele faz. */
import type { Pin } from '../../types/map'
import type { EstiloDoPino } from '../../types/mapa/pinosDeIntencao'

export interface EstiloCopiado {
  estilo: Omit<EstiloDoPino, 'intencao' | 'fotoNaCabeca'>
  cor?: string
  escala?: number
}

export function copiarEstilo({ estilo, cor, escala }: Pick<Pin, 'estilo' | 'cor' | 'escala'>): EstiloCopiado | null {
  if (estilo === undefined) return null
  const { intencao: _intencao, fotoNaCabeca: _foto, ...cara } = estilo
  return { estilo: cara, cor, escala }
}

/** Os campos do pino que colar muda; `null` = pino de antes, que não tem estilo. */
export function colarEstilo(pin: Pick<Pin, 'estilo'>, copiado: EstiloCopiado): Pick<Pin, 'estilo' | 'cor' | 'escala'> | null {
  if (pin.estilo === undefined) return null
  const { intencao, fotoNaCabeca } = pin.estilo
  return { estilo: { intencao, ...copiado.estilo, ...(fotoNaCabeca === undefined ? {} : { fotoNaCabeca }) }, cor: copiado.cor, escala: copiado.escala }
}
