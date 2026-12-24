import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { usePerguntaDoEnvio } from '../stores/perguntaDoEnvio'
import './PerguntaDoEnvio.css'

/**
 * "Ana está pescando": antes de mudar de cena quem está no meio de um jogo.
 * `alertdialog` como o "Alterações não salvas": o foco entra no Esperar (que
 * não muda nada, como o Esc), o clique no fundo não responde, e o Tab fica
 * entre os dois botões.
 */
export function PerguntaDoEnvio() {
  const pergunta = usePerguntaDoEnvio((state) => state.pergunta)
  return pergunta === null ? null : <Caixa quem={pergunta.quem} responder={usePerguntaDoEnvio.getState().responder} />
}

function Caixa({ quem, responder }: { quem: string; responder: (enviar: boolean) => void }) {
  const tituloId = useId()
  const textoId = useId()
  const esperarRef = useRef<HTMLButtonElement>(null)
  const enviarRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const antes = document.activeElement
    esperarRef.current?.focus()
    return () => {
      if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Caixa modal: nenhuma tecla daqui vale como atalho do editor.
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      responder(false)
    } else if (event.key === 'Tab') {
      event.preventDefault()
      const outro = document.activeElement === esperarRef.current ? enviarRef : esperarRef
      outro.current?.focus()
    }
  }

  return createPortal(
    <div className="lb-dialog-backdrop">
      <div className="lb-panel lb-dialog lb-pergunta-do-envio" role="alertdialog" aria-modal="true" aria-labelledby={tituloId} aria-describedby={textoId} onKeyDown={onKeyDown}>
        <header className="lb-dialog__head">
          <h2 id={tituloId} className="lb-dialog__title">
            {quem}
          </h2>
        </header>
        <p id={textoId} className="lb-pergunta-do-envio__texto">
          Se você enviar agora, a cena muda por baixo do jogo, que continua na tela. Se esperar, ninguém sai daqui: envie de novo quando o jogo acabar.
        </p>
        <div className="lb-pergunta-do-envio__botoes">
          <button ref={esperarRef} type="button" className="lb-btn lb-btn--ghost" onClick={() => responder(false)}>
            Esperar
          </button>
          <button ref={enviarRef} type="button" className="lb-btn lb-btn--primary" onClick={() => responder(true)}>
            Enviar mesmo assim
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
