import type { MouseEvent } from 'react'
import '../grimorio/grimorio.css'
import './linkDoLivro.css'

export interface LinkDoLivroProps {
  /** "Ir para Grupo", "Abrir os Jeitos". */
  rotulo: string
  /** Um dos gestos de `irPara.ts`, ou o que resolve ali mesmo. */
  aoClicar: (evento: MouseEvent<HTMLButtonElement>) => void
}

/**
 * O "IR PARA" SOZINHO, embaixo da frase que só dava o endereço. É para a frase que não é uma `Nota` (essa já leva o link, no
 * `ir`): a dica do painel, o aviso `role="status"`, a lista vazia. Fica fora do parágrafo, e o leitor de tela não lê o nome do
 * botão junto da frase.
 */
export function LinkDoLivro({ rotulo, aoClicar }: LinkDoLivroProps) {
  return (
    <button type="button" className="gr-link lb-link-do-livro" onClick={aoClicar}>
      {rotulo}
    </button>
  )
}
