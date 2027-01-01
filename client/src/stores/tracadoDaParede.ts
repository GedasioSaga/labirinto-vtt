import { create } from 'zustand'

/**
 * COMO A PRÓXIMA PAREDE É TRAÇADA (31/12/2026) com a ferramenta Parede. Preferência da ferramenta, fora do mapa e do desfazer, no molde da
 * `ferramentaDoMuroDeFogo`.
 */

/** As formas fechadas (31/12/2026): a volta inteira vira paredes num passo só. O gesto é o `pixi/canvas/ponteiro/porForma.ts`. */
export type FormaFechadaDaParede = 'retangulo' | 'circulo' | 'poligono'

/** Reta (de sempre), Curva (a reta e, depois de soltar, a barriga), À mão (o traço livre vira parede suave) ou uma forma fechada. */
export type TracadoDaParede = 'reta' | 'curva' | 'mao' | FormaFechadaDaParede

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
export const TECLA_DO_TRACADO: Readonly<Record<TracadoDaParede, string>> = {
  reta: 'Shift+1',
  curva: 'Shift+2',
  mao: 'Shift+3',
  retangulo: 'Shift+4',
  circulo: 'Shift+5',
  poligono: 'Shift+6',
}

const DA_TECLA: Readonly<Record<string, TracadoDaParede>> = { Digit1: 'reta', Digit2: 'curva', Digit3: 'mao', Digit4: 'retangulo', Digit5: 'circulo', Digit6: 'poligono' }

/** O jeito desta tecla, ou `null`. Vale a tecla física: com o Shift, o número vira outro sinal em cada teclado. */
export function tracadoDaTecla(evento: { readonly code: string; readonly shiftKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean }): TracadoDaParede | null {
  if (!evento.shiftKey || evento.ctrlKey || evento.metaKey || evento.altKey) return null
  return DA_TECLA[evento.code] ?? null
}

/** A forma fechada que está na mão, ou `null` (reta, curva e à mão têm gesto próprio). */
export const formaFechada = (tracado: TracadoDaParede): FormaFechadaDaParede | null => (tracado === 'retangulo' || tracado === 'circulo' || tracado === 'poligono' ? tracado : null)
