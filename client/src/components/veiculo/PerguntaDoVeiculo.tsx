import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { usePerguntaDoVeiculo, type VeiculoComGente } from '../../stores/mapa/genteDentroDoVeiculo'
import '../PerguntaDoEnvio.css'

/**
 * "3 pessoas estão dentro do veículo": antes de apagar o veículo (ou a entrada dele) com jogador no mapa de dentro. No molde da
 * `PerguntaDoEnvio`: o foco entra no Cancelar, que não muda nada, como o Esc; o fundo não responde e o Tab fica entre os dois.
 */
export function PerguntaDoVeiculo() {
  const pergunta = usePerguntaDoVeiculo((estado) => estado.pergunta)
  return pergunta === null ? null : <Caixa veiculos={pergunta.veiculos} responder={usePerguntaDoVeiculo.getState().responder} />
}

function Caixa({ veiculos, responder }: { veiculos: readonly VeiculoComGente[]; responder: (tirar: boolean) => void }) {
  const tituloId = useId()
  const textoId = useId()
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const tirarRef = useRef<HTMLButtonElement>(null)
  const quantos = veiculos.reduce((soma, veiculo) => soma + veiculo.quantos, 0)
  const nomes = veiculos.map((veiculo) => veiculo.nome).join(', ')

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
      const outro = document.activeElement === cancelarRef.current ? tirarRef : cancelarRef
      outro.current?.focus()
    }
  }

  return createPortal(
    <div className="lb-dialog-backdrop">
      <div className="lb-panel lb-dialog lb-pergunta-do-envio" role="alertdialog" aria-modal="true" aria-labelledby={tituloId} aria-describedby={textoId} onKeyDown={onKeyDown}>
        <header className="lb-dialog__head">
          <h2 id={tituloId} className="lb-dialog__title">
            {quantos === 1 ? '1 pessoa está dentro' : `${quantos} pessoas estão dentro`}: {nomes}
          </h2>
        </header>
        <p id={textoId} className="lb-pergunta-do-envio__texto">
          Sem a entrada, quem está no mapa de dentro fica sem saída. "Tirar todos aqui" põe cada jogador ao lado do veículo, nesta cena, e só depois apaga.
        </p>
        <div className="lb-pergunta-do-envio__botoes">
          <button ref={cancelarRef} type="button" className="lb-btn lb-btn--ghost" onClick={() => responder(false)}>
            Cancelar
          </button>
          <button ref={tirarRef} type="button" className="lb-btn lb-btn--primary" onClick={() => responder(true)}>
            Tirar todos aqui
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
