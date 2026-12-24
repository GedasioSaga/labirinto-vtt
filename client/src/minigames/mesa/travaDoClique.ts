import { useMemo, useRef } from 'react'

/**
 * UM CLIQUE DUPLO, UMA JOGADA (24/12/2026): a mesa responde em milésimos, a mão se arruma debaixo do ponteiro e o
 * segundo clique jogava outra carta. O segundo clique do par morre (`cliques` = o `detail` do evento) e, depois de cada
 * jogada, a tela fica surda por um instante, o que vale também para quem clicou duas vezes sem o navegador juntar o par.
 */
const SURDA_DEPOIS_DE_JOGAR_MS = 300

export interface TravaDoClique {
  /** Este clique vale? O teclado manda 0. */
  livre: (cliques: number) => boolean
  jogou: () => void
}

export function useTravaDoClique(): TravaDoClique {
  const ultima = useRef(-Infinity)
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
