import { useState } from 'react'
import { EscolhaDoInterior } from './EscolhaDoInterior'
import * as R from './rotulosDoInterior'

/**
 * O MIOLO DA FICHA "INTERIOR" DA SALA (Cidade viva, parte 4, I3): fechada, a dica e o botão "Mobiliar"; aberta, a
 * escolha do modelo. Quem desenha a ficha em volta é o `RoomControls.tsx` (uma linha), com `key` pela sala: outra sala
 * escolhida começa fechada.
 */
export function InteriorDaSala({ salaId }: { salaId: string }) {
  const [aberta, setAberta] = useState(false)
  if (aberta) return <EscolhaDoInterior salaId={salaId} onFechar={() => setAberta(false)} />
  return (
    <div className="lb-interior">
      <p className="lb-field__hint">{R.DICA_FECHADA}</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => setAberta(true)}>
        {R.MOBILIAR}
      </button>
    </div>
  )
}
