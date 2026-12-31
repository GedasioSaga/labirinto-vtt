import { create } from 'zustand'

/**
 * COMO A PRÓXIMA PAREDE É TRAÇADA (31/12/2026) com a ferramenta Parede. Preferência da ferramenta, fora do mapa e do desfazer, no molde da
 * `ferramentaDoMuroDeFogo`.
 */

/** Reta (de sempre), Curva (a reta e, depois de soltar, a barriga) ou À mão (o traço livre vira parede suave). */
export type TracadoDaParede = 'reta' | 'curva' | 'mao'

/** Como a curva sai da ponta de outra parede: em quina, ou seguindo a direção dela. */
export type EmendaDaCurva = 'quina' | 'suave'

interface EstadoDoTracado {
  readonly tracado: TracadoDaParede
  readonly emenda: EmendaDaCurva
  readonly setTracado: (tracado: TracadoDaParede) => void
  readonly setEmenda: (emenda: EmendaDaCurva) => void
}

export const useTracadoDaParede = create<EstadoDoTracado>((set) => ({
  tracado: 'reta',
  emenda: 'quina',
  setTracado: (tracado) => set({ tracado }),
  setEmenda: (emenda) => set({ emenda }),
}))

/** A tecla de cada jeito, com a ferramenta Parede na mão, como a ficha a mostra. */
export const TECLA_DO_TRACADO: Readonly<Record<TracadoDaParede, string>> = { reta: 'Shift+1', curva: 'Shift+2', mao: 'Shift+3' }

/** O jeito desta tecla, ou `null`. Vale a tecla física: com o Shift, o número vira outro sinal em cada teclado. */
export function tracadoDaTecla(evento: { readonly code: string; readonly shiftKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): TracadoDaParede | null {
  if (!evento.shiftKey || evento.ctrlKey || evento.metaKey || evento.altKey) return null
  if (evento.code === 'Digit1') return 'reta'
  if (evento.code === 'Digit2') return 'curva'
  return evento.code === 'Digit3' ? 'mao' : null
}
