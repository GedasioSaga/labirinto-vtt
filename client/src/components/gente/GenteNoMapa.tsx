/**
 * A GENTE SOBRE O MAPA DO MESTRE (rotina de NPC, R1.2 e R1.4): o aviso do "Falo com aquele ali" armado (Esc cancela) e
 * a LEGENDA de 3 linhas, recolhível, que só aparece com vida na cena aberta (área de gente ou ficha com vida).
 */
import { useEffect } from 'react'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { DONO_DO_FALO } from './faloComAqueleAli'
import * as R from './rotulosDaGente'
import './gente.css'

export function AvisoDoFalo() {
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DO_FALO)
  useEffect(() => {
    if (!armado) return
    const teclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      useEscolhaNoMapaStore.getState().desarmar()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [armado])
  if (!armado) return null
  return (
    <div className="lb-aviso-do-falo" role="status">
      {R.AVISO_DO_FALO}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={() => useEscolhaNoMapaStore.getState().desarmar()}>
        {R.CANCELAR} <kbd>Esc</kbd>
      </button>
    </div>
  )
}

/** A chave de lembrar a legenda aberta ou fechada (a escolha do mestre fica entre as sessões). */
const CHAVE_DA_LEGENDA = 'lb-legenda-da-gente-aberta'

function legendaAberta(): boolean {
  try {
    return localStorage.getItem(CHAVE_DA_LEGENDA) !== '0'
  } catch {
    return true
  }
}

export function LegendaDaGente() {
  const temVida = useMapStore((s) => (s.map.gente?.length ?? 0) > 0 || s.map.tokens.some((t) => t.vida !== undefined))
  if (!temVida) return null
  return (
    <details
      className="lb-legenda-da-gente"
      open={legendaAberta()}
      onToggle={(e) => {
        try {
          localStorage.setItem(CHAVE_DA_LEGENDA, e.currentTarget.open ? '1' : '0')
        } catch {
          // Sem localStorage (modo privado): a legenda só não lembra.
        }
      }}
    >
      <summary className="lb-label">{R.LEGENDA}</summary>
      <ul>
        {R.LINHAS_DA_LEGENDA.map((linha) => (
          <li key={linha.marca}>
            <span className={`lb-legenda-da-gente__marca lb-legenda-da-gente__marca--${linha.marca}`} aria-hidden="true" />
            {linha.texto}
          </li>
        ))}
      </ul>
    </details>
  )
}
