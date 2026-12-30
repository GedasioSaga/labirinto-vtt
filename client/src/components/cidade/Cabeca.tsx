import type { ReactNode } from 'react'

export { casasEmTexto as contarCasas } from '../../regras/cidade/emTexto'

/** O título do cartão e, embaixo, uma frase do que está escolhido. */
export function Cabeca({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <header className="lb-cidade-topo">
      <h2>{titulo}</h2>
      <p>{children}</p>
    </header>
  )
}

/** O botão que apaga fica no fim do cartão, depois de um filete, longe dos outros. */
export function ApagarNoFim({ children, onClick }: { readonly children: string; readonly onClick: () => void }) {
  return (
    <div className="lb-cidade-fim">
      <button type="button" className="lb-btn lb-btn--block" onClick={onClick}>{children}</button>
    </div>
  )
}
