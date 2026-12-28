import { useState } from 'react'
import type { FaixaDeDanoDBT, TecnicaDBT } from '../../../lib/dbt/modelo'
import { inteiroDoCampo } from './pecas'

/**
 * Só o mestre: Ki e faixa impressos (técnica de NPC pronto, regra da mesa) vencem a conta. Com número, o bloco nasce
 * aberto; depois, quem abre e fecha é a pessoa. Apagar o último número fechava o bloco embaixo do cursor (B25, 28/12/2026).
 */
export function ValoresAMaoDaTecnica({ tecnica, onTrocar }: { tecnica: TecnicaDBT; onTrocar: (mudanca: Partial<TecnicaDBT>) => void }) {
  const faixa = tecnica.danoManual
  const trocarFaixa = (parte: keyof FaixaDeDanoDBT, texto: string) => {
    const valor = inteiroDoCampo(texto)
    if (valor === null && texto.trim() !== '') return
    const base: FaixaDeDanoDBT = faixa ?? { minimo: 0, medio: 0, completo: 0 }
    const proxima = { ...base, [parte]: Math.max(0, valor ?? 0) }
    onTrocar({ danoManual: proxima.minimo === 0 && proxima.medio === 0 && proxima.completo === 0 ? null : proxima })
  }
  const [aberto, setAberto] = useState((tecnica.especial === null && tecnica.kiManual !== null) || faixa !== null)
  return (
    <details className="dbf-mao" open={aberto} onToggle={(evento) => setAberto(evento.currentTarget.open)}>
      <summary>Valores à mão (mestre)</summary>
      <p className="dbf-nota">Vazio = a conta do livro. Use para técnica de NPC pronto ou regra da mesa.</p>
      <div className="dbf-mao__grade">
        {tecnica.especial === null && (
          <label className="dbf-fld">
            <span>Ki</span>
            <input
              className="dbf-inp dbf-inp--num"
              inputMode="numeric"
              value={tecnica.kiManual ?? ''}
              placeholder="conta"
              onChange={(e) => {
                const valor = inteiroDoCampo(e.target.value)
                if (e.target.value.trim() === '') onTrocar({ kiManual: null })
                else if (valor !== null) onTrocar({ kiManual: Math.max(0, valor) })
              }}
            />
          </label>
        )}
        {(['minimo', 'medio', 'completo'] as const).map((parte) => (
          <label key={parte} className="dbf-fld">
            <span>{parte === 'minimo' ? 'Mínimo' : parte === 'medio' ? 'Médio' : 'Completo'}</span>
            <input className="dbf-inp dbf-inp--num" inputMode="numeric" value={faixa === null ? '' : faixa[parte]} placeholder="conta" onChange={(e) => trocarFaixa(parte, e.target.value)} />
          </label>
        ))}
      </div>
    </details>
  )
}
