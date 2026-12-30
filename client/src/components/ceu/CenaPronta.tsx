import { useState } from 'react'
import type { HoraDaBase } from '../../regras/ceu/cenaPronta'
import { useMapStore } from '../../stores/mapStore'
import './ceu.css'

const HORAS: readonly { readonly hora: HoraDaBase; readonly nome: string }[] = [{ hora: 'dia', nome: 'De dia' }, { hora: 'noite', nome: 'De noite' }]

/** A CENA PRONTA "BASE NO CÉU" (30/12/2026): dois botões na ferramenta Chão. Entra por cima da cena, e um Ctrl+Z tira tudo. */
export function CenaPronta() {
  const porBaseNoCeu = useMapStore((s) => s.porBaseNoCeu)
  const [recado, setRecado] = useState('')
  const por = (hora: HoraDaBase): void => {
    const avisos = porBaseNoCeu(hora)
    setRecado(avisos === null ? 'O terreno está preso pelo cadeado.' : ['Base no céu pronta.', ...avisos].join(' '))
  }
  return (
    <div className="lb-field">
      <span className="lb-label" id="lb-ceu-cena">Base no céu pronta</span>
      <div className="ceu-exemplo" role="group" aria-labelledby="lb-ceu-cena">
        {HORAS.map(({ hora, nome }) => (
          <button key={hora} type="button" className="lb-btn lb-btn--block" onClick={() => por(hora)}>
            {nome}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">Plataformas, pontes, prédios e cascatas. Entra por cima do que já existe, e Ctrl+Z tira tudo.</p>
      <p className="lb-field__hint" role="status">{recado}</p>
    </div>
  )
}
