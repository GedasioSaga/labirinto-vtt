import { useEffect } from 'react'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { AVISO_DA_PUXADA, desarmarAPuxada, DONO_DA_PUXADA } from './puxarNoMapa'
import './puxar.css'

/** O aviso no mapa enquanto o mestre escolhe o ponto para onde puxar a tela (22/12/2026, item 36). Esc cancela. */
export function AvisoDaPuxadaNoMapa() {
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_PUXADA)
  useEffect(() => {
    if (!armado) return
    const teclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      desarmarAPuxada()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [armado])
  if (!armado) return null
  return (
    <div className="lb-aviso-da-puxada" role="status">
      {AVISO_DA_PUXADA}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={desarmarAPuxada}>
        Cancelar <kbd>Esc</kbd>
      </button>
    </div>
  )
}
