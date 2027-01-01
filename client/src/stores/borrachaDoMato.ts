/** A BORRACHA DO MATO na mão (01/01/2027): qual passe e o tamanho. É da tela, não do mapa: nada disto é gravado. */
import { create } from 'zustand'
import type { PasseDoMato } from '../regras/bordas/semMato'

export type TamanhoDaBorracha = 'fina' | 'media' | 'larga'
/** Em casas. */
export const RAIO_DA_BORRACHA: Readonly<Record<TamanhoDaBorracha, number>> = { fina: 0.6, media: 1.2, larga: 2.5 }

interface BorrachaDoMato {
  /** `null` = guardada. */
  readonly passe: PasseDoMato | null
  readonly tamanho: TamanhoDaBorracha
}

export const useBorrachaDoMato = create<BorrachaDoMato>(() => ({ passe: null, tamanho: 'media' }))

/** `true` = ela estava na mão. */
export function guardarABorracha(): boolean {
  if (useBorrachaDoMato.getState().passe === null) return false
  useBorrachaDoMato.setState({ passe: null })
  return true
}
