import { useMemo, useRef, useState } from 'react'

/**
 * UM CLIQUE DUPLO, UMA JOGADA (24/12/2026): a mesa responde em milésimos, a mão se arruma debaixo do ponteiro e o
 * segundo clique jogava outra carta. O segundo clique do par morre (`cliques` = o `detail` do evento) e, depois de cada
 * jogada, a tela fica surda por um instante, o que vale também para quem clicou duas vezes sem o navegador juntar o par.
 * Vale para TODO botão que some ou anda depois do clique, e não só para a carta: a cor do Uno sai de cima do monte, e o
 * segundo clique comprava uma carta. O cartão que nasce debaixo do ponteiro já nasce surdo (`nasceSurda`).
 */
const SURDA_DEPOIS_DE_JOGAR_MS = 300

export interface TravaDoClique {
  /** Este clique vale? O teclado manda 0. */
  livre: (cliques: number) => boolean
  jogou: () => void
}

/** O botão que nasce por cima da mesa no fim (Fechar, Ver a mesa): o segundo clique do par que acabou a partida não o aperta. */
export const soUmClique =
  (fazer: () => void) =>
  (ev: { detail: number }): void => {
    if (ev.detail <= 1) fazer()
  }

export function useTravaDoClique(nasceSurda = false): TravaDoClique {
  const [desde] = useState(() => (nasceSurda ? performance.now() : -Infinity))
  const ultima = useRef(desde)
  return useMemo(
    () => ({
      livre: (cliques) => cliques <= 1 && performance.now() - ultima.current >= SURDA_DEPOIS_DE_JOGAR_MS,
      jogou: () => {
        ultima.current = performance.now()
      },
    }),
    [],
  )
}
