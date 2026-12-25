import { useState } from 'react'
import { restaurarDaLixeira } from './lixeiraDoPreludio'
import './trazerDaLixeira.css'

interface TrazerDaLixeiraProps {
  id: string
  nome: string
  aoVoltar?: () => void
}

/** TRAZER DE VOLTA, ali onde o verbete da Lixeira faz falta: numa pista do fluxo, numa lista de revelar. Se não der, o motivo fica escrito. */
export function TrazerDaLixeira({ id, nome, aoVoltar }: TrazerDaLixeiraProps) {
  const [recusa, setRecusa] = useState<string | null>(null)
  const trazer = () => {
    const feito = restaurarDaLixeira([id])
    if (feito.ids.length === 0) setRecusa(feito.texto)
    else aoVoltar?.()
  }
  return (
    <div className="pr-trazer">
      <button type="button" className="gr-bt gr-bt--p gr-bt--latao" aria-label={`Trazer ${nome} de volta da Lixeira`} onClick={trazer}>
        Trazer de volta
      </button>
      {recusa !== null && (
        <p className="pr-aviso" role="alert">
          {recusa}
        </p>
      )}
    </div>
  )
}
