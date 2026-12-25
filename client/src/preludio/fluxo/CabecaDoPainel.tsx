/** O nome do que está escolhido na folha, e o jeito de voltar às caixas para pôr. */
export function CabecaDoPainel({ titulo, aoFechar }: { titulo: string; aoFechar: () => void }) {
  return (
    <header className="fx-painel__cabeca">
      <h3 className="pr-trilho__titulo">{titulo}</h3>
      <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Fechar o painel" title="Fechar (Esc)" onClick={aoFechar}>
        <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
          <path d="M6 6l8 8M14 6l-8 8" />
        </svg>
      </button>
    </header>
  )
}
