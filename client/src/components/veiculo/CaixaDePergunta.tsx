import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import '../PerguntaDoEnvio.css'

export interface CaixaDePerguntaProps {
  titulo: string
  texto: string
  /** O botão que faz. O outro é sempre "Cancelar". */
  fazer: string
  responder: (faz: boolean) => void
}

/**
 * A PERGUNTA ANTES DE FAZER, nas coisas do veículo, no molde da `PerguntaDoEnvio`: o foco entra no Cancelar, que não muda nada, como o Esc; o
 * fundo não responde e o Tab fica entre os dois.
 */
export function CaixaDePergunta({ titulo, texto, fazer, responder }: CaixaDePerguntaProps) {
  const tituloId = useId()
  const textoId = useId()
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const fazerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const antes = document.activeElement
    cancelarRef.current?.focus()
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Caixa modal: nenhuma tecla daqui vale como atalho do editor (o Delete que a abriu, por exemplo).
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      responder(false)
    } else if (event.key === 'Tab') {
      event.preventDefault()
      const outro = document.activeElement === cancelarRef.current ? fazerRef : cancelarRef
      outro.current?.focus()
    }
  }

  return createPortal(
    <div className="lb-dialog-backdrop">
      <div className="lb-panel lb-dialog lb-pergunta-do-envio" role="alertdialog" aria-modal="true" aria-labelledby={tituloId} aria-describedby={textoId} onKeyDown={onKeyDown}>
        <header className="lb-dialog__head">
          <h2 id={tituloId} className="lb-dialog__title">
            {titulo}
          </h2>
        </header>
        <p id={textoId} className="lb-pergunta-do-envio__texto">
          {texto}
        </p>
        <div className="lb-pergunta-do-envio__botoes">
          <button ref={cancelarRef} type="button" className="lb-btn lb-btn--ghost" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button ref={fazerRef} type="button" className="lb-btn lb-btn--primary" onClick={() => responder(true)}>
            {fazer}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
