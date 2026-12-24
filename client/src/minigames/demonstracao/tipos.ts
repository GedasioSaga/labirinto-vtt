import type { ComponentType, LazyExoticComponent } from 'react'

/** O que a demonstração de um jogo recebe: ela monta a tela de verdade em `raiz` e joga sozinha. */
export interface PropsDoPalco {
  /** A caixa do "Ver como é": a tela do jogo entra nela, e não na página inteira. */
  raiz: Element
  /** Outra a cada "Ver de novo". */
  semente: number
  /** Chamar uma vez, quando já deu para ver como é. */
  aoAcabar: () => void
}

export interface DemonstracaoDoJogo {
  /** O que fazer, de 1 a 3 frases curtas. */
  frases: readonly string[]
  Palco: LazyExoticComponent<ComponentType<PropsDoPalco>>
}
